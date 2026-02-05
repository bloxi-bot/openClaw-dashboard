import { AgentType, AgentMessage, AgentConfig } from '../lib/types.js';

type MessageHandler = (message: AgentMessage) => void | Promise<void>;

/**
 * Base class for all Desk agents.
 * Provides common functionality: messaging, lifecycle, logging.
 */
export abstract class BaseAgent {
  readonly name: AgentType;
  protected config: AgentConfig;
  protected running = false;
  private messageHandlers: Map<string, MessageHandler[]> = new Map();
  private messageBus: MessageBus | null = null;

  constructor(name: AgentType, config?: Partial<AgentConfig>) {
    this.name = name;
    this.config = {
      name,
      enabled: true,
      ...config,
    };
  }

  /**
   * Initialize the agent (override in subclass)
   */
  abstract init(): Promise<void>;

  /**
   * Main agent loop (override in subclass)
   */
  abstract tick(): Promise<void>;

  /**
   * Cleanup on shutdown (override if needed)
   */
  async shutdown(): Promise<void> {
    this.running = false;
    this.log('Shutting down');
  }

  /**
   * Start the agent's main loop
   */
  async start(): Promise<void> {
    if (this.running) return;
    
    this.running = true;
    this.log('Starting');
    
    await this.init();
    
    const interval = this.config.interval || 60000; // Default 1 min
    
    while (this.running) {
      try {
        await this.tick();
      } catch (err) {
        this.log(`Error in tick: ${err}`, 'error');
      }
      await this.sleep(interval);
    }
  }

  /**
   * Connect to message bus for inter-agent communication
   */
  connectBus(bus: MessageBus): void {
    this.messageBus = bus;
    bus.subscribe(this.name, this.handleMessage.bind(this));
  }

  /**
   * Send message to another agent or broadcast
   */
  protected send(to: AgentType | 'all', type: AgentMessage['type'], payload: unknown): void {
    if (!this.messageBus) {
      this.log('No message bus connected', 'warn');
      return;
    }

    const message: AgentMessage = {
      from: this.name,
      to,
      type,
      payload,
      timestamp: new Date(),
    };

    this.messageBus.publish(message);
  }

  /**
   * Register handler for incoming messages
   */
  protected on(type: AgentMessage['type'], handler: MessageHandler): void {
    const handlers = this.messageHandlers.get(type) || [];
    handlers.push(handler);
    this.messageHandlers.set(type, handlers);
  }

  private async handleMessage(message: AgentMessage): Promise<void> {
    const handlers = this.messageHandlers.get(message.type) || [];
    for (const handler of handlers) {
      try {
        await handler(message);
      } catch (err) {
        this.log(`Error handling message: ${err}`, 'error');
      }
    }
  }

  protected log(msg: string, level: 'info' | 'warn' | 'error' = 'info'): void {
    const prefix = `[${this.name.toUpperCase()}]`;
    const timestamp = new Date().toISOString();
    console[level](`${timestamp} ${prefix} ${msg}`);
  }

  protected sleep(ms: number): Promise<void> {
    if (process.env.BACKTEST_MODE === 'true') {
      return Promise.resolve(); // No-op in backtest
    }
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Message bus for inter-agent communication
 */
export class MessageBus {
  private subscribers: Map<AgentType | 'all', ((msg: AgentMessage) => void)[]> = new Map();
  private recentSignals: Array<{ source: string; asset: string; type: string; message: string; timestamp: Date }> = [];
  private readonly maxSignals = 50;
  private messageQueue: AgentMessage[] = [];
  private processing = false;

  subscribe(agent: AgentType, handler: (msg: AgentMessage) => void): void {
    // Subscribe to direct messages
    const direct = this.subscribers.get(agent) || [];
    direct.push(handler);
    this.subscribers.set(agent, direct);

    // Also subscribe to broadcasts
    const all = this.subscribers.get('all') || [];
    all.push(handler);
    this.subscribers.set('all', all);
  }

  publish(message: AgentMessage): void {
    // Store signals for dashboard
    if (message.type === 'signal') {
      const payload = message.payload as { type?: string; signal?: { asset?: string; signal?: string; strength?: number; sentiment?: string; description?: string } };
      const signal = payload.signal;
      if (signal) {
        this.recentSignals.unshift({
          source: message.from,
          asset: signal.asset || 'Unknown',
          type: payload.type || 'signal',
          message: signal.description || signal.sentiment || signal.signal || `${signal.signal} (${signal.strength}%)`,
          timestamp: new Date(),
        });
        if (this.recentSignals.length > this.maxSignals) {
          this.recentSignals.pop();
        }
      }
    }

    const isBacktest = process.env.BACKTEST_MODE === 'true';

    // In backtest mode, queue messages for batch processing
    if (isBacktest) {
      this.messageQueue.push(message);
    } else {
      // In live mode, deliver immediately
      const handlers = this.subscribers.get(message.to) || [];
      for (const handler of handlers) {
        handler(message);
      }
    }
  }

  /**
   * Process all queued messages (for backtest mode)
   * Continues processing until no new messages are generated
   */
  async processQueue(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    let iterations = 0;
    const maxIterations = 10; // Prevent infinite loops

    while (this.messageQueue.length > 0 && iterations < maxIterations) {
      const batch = [...this.messageQueue];
      this.messageQueue = [];

      for (const message of batch) {
        const handlers = this.subscribers.get(message.to) || [];

        for (const handler of handlers) {
          try {
            await handler(message);
          } catch (error) {
            console.error(`Error processing message from ${message.from} to ${message.to}:`, error);
          }
        }
      }

      iterations++;
    }

    if (iterations >= maxIterations) {
      console.warn('[MessageBus] Max iterations reached, some messages may not have been processed');
    }

    this.processing = false;
  }

  /**
   * Get number of queued messages
   */
  getQueueLength(): number {
    return this.messageQueue.length;
  }

  /**
   * Clear message queue
   */
  clearQueue(): void {
    this.messageQueue = [];
  }

  getRecentSignals() {
    return this.recentSignals;
  }
}
