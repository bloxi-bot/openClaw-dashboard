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
import { SentinelAgent } from './sentinel.js';
import { QuantAgent } from './quant.js';
import { ScoutAgent } from './scout.js';
import { StrategistAgent } from './strategist.js';
import { RiskAgent } from './risk.js';
import { ExecutorAgent } from './executor.js';
import { getHyperliquidClient } from '../lib/hyperliquid.js';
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

  constructor(deskConfig?: DeskConfig) {
    this.messageBus = new MessageBus();
    
    // Initialize Hyperliquid client
    const privateKey = deskConfig?.privateKey || process.env.HYPERLIQUID_PRIVATE_KEY;
    const testnet = deskConfig?.testnet ?? (process.env.HYPERLIQUID_TESTNET === 'true');
    const vaultAddress = deskConfig?.vaultAddress || process.env.HYPERLIQUID_VAULT_ADDRESS;

    getHyperliquidClient({ privateKey, testnet, vaultAddress });
    
    // Create agents
    const startingCapital = deskConfig?.startingCapital || 
      parseFloat(process.env.STARTING_CAPITAL || '1000');
    
    this.agents.set('sentinel', new SentinelAgent());
    this.agents.set('quant', new QuantAgent());
    this.agents.set('scout', new ScoutAgent());
    this.agents.set('strategist', new StrategistAgent());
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
  }, 5000);
}

// Run if executed directly
main().catch(console.error);

export { SentinelAgent, QuantAgent, ScoutAgent, StrategistAgent, RiskAgent, ExecutorAgent };
