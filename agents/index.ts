// Global error handlers to prevent crashes on rate limits
process.on("unhandledRejection", (err) => {
  console.error("[ERROR] Unhandled rejection:", (err as Error).message);
});
process.on("uncaughtException", (err) => {
  console.error("[ERROR] Uncaught exception:", err.message);
});

/**
 * The Desk - Agent Orchestrator
 * Initializes and manages all agents
 */

import { BaseAgent, MessageBus } from './base.js';
import { RiskAgent } from './risk.js';
import { ExecutorAgent } from './executor.js';
import { UTBotRSI15mAgent } from './utbot-rsi-15m.js';
import { getLighterClient } from '../lib/lighter.js';
import { config } from 'dotenv';

// Load environment variables
config();

export interface DeskConfig {
  privateKey?: string;
  testnet?: boolean;
  vaultAddress?: string; // Main wallet address when using API wallet
  startingCapital?: number;
}

export class TheDesk {
  private agents: Map<string, BaseAgent> = new Map();
  private messageBus: MessageBus;
  private running = false;
  private lighterClient?: any; // MockLighterClient in backtest mode

  constructor(deskConfig?: DeskConfig) {
    this.messageBus = new MessageBus();
    
    // Initialize Lighter client (reads from LIGHTER_* env vars)
    try {
      getLighterClient();
    } catch (e) {
      console.log('[LIGHTER] Skipping Lighter init:', (e as Error).message);
    }
    
    // Create agents - UTBot-RSI-15m strategy with risk management and execution
    const startingCapital = deskConfig?.startingCapital || parseFloat(process.env.STARTING_CAPITAL || "1000");
    
    this.agents.set('utbot-rsi-15m', new UTBotRSI15mAgent());
    this.agents.set('risk', new RiskAgent(startingCapital));
    this.agents.set('executor', new ExecutorAgent());
    
    // Connect all agents to message bus
    for (const agent of this.agents.values()) {
      agent.connectBus(this.messageBus);
    }
  }

  async start(): Promise<void> {
    if (this.running) return;
    
    console.log('═══════════════════════════════════════');
    console.log('       THE DESK - AI Trading Desk       ');
    console.log('═══════════════════════════════════════');
    console.log('');
    
    this.running = true;
    
    // Start all agents in parallel
    const startPromises = Array.from(this.agents.values()).map(agent => 
      agent.start().catch(err => {
        console.error(`Failed to start ${agent.name}:`, err);
      })
    );
    
    await Promise.all(startPromises);
  }

  async stop(): Promise<void> {
    if (!this.running) return;
    
    console.log('Shutting down The Desk...');
    this.running = false;
    
    // Shutdown all agents
    const stopPromises = Array.from(this.agents.values()).map(agent =>
      agent.shutdown().catch(err => {
        console.error(`Error shutting down ${agent.name}:`, err);
      })
    );
    
    await Promise.all(stopPromises);
    console.log('The Desk stopped.');
  }

  getAgent<T extends BaseAgent>(name: string): T | undefined {
    return this.agents.get(name) as T | undefined;
  }

  getStatus(): {
    running: boolean;
    agents: Array<{ name: string; status: string }>;
  } {
    return {
      running: this.running,
      agents: Array.from(this.agents.entries()).map(([name]) => ({
        name,
        status: this.running ? 'running' : 'stopped',
      })),
    };
  }

  getRecentSignals() {
    return this.messageBus.getRecentSignals();
  }

  /**
   * Inject mock Lighter client for backtesting
   */
  setLighterClient(client: any): void {
    this.lighterClient = client;
  }

  /**
   * Get Lighter client (returns mock if set, otherwise real client)
   */
  getLighterClient(): any {
    return this.lighterClient || getLighterClient();
  }

  /**
   * Get message bus for external access
   */
  getMessageBus(): MessageBus {
    return this.messageBus;
  }

  /**
   * Get all agents
   */
  getAgents(): Map<string, BaseAgent> {
    return this.agents;
  }
}

// CLI entry point
async function main(): Promise<void> {
  const desk = new TheDesk();
  
  // Import and start API server
  const { DeskServer } = await import('../lib/server.js');
  const server = new DeskServer(desk, 3001);
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nReceived SIGINT, shutting down...');
    await server.stop();
    await desk.stop();
    process.exit(0);
  });
  
  process.on('SIGTERM', async () => {
    console.log('\nReceived SIGTERM, shutting down...');
    await server.stop();
    await desk.stop();
    process.exit(0);
  });
  
  // Start server first, then agents
  await server.start();
  await desk.start();
  
  // Broadcast status updates periodically
  setInterval(() => {
    server.broadcastStatus();
  }, 30000);
}

// Run if executed directly
main().catch(console.error);

export { UTBotRSI15mAgent, RiskAgent, ExecutorAgent };
