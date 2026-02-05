import { BacktestClock } from './BacktestClock.js';
import { MockLighterClient } from './MockLighterClient.js';
import { BinanceDataProvider } from '../data/BinanceDataProvider.js';
import { PerformanceAnalyzer } from '../metrics/PerformanceAnalyzer.js';
import { BacktestConfig, BacktestResult, OHLC } from '../types/index.js';
import { TheDesk } from '../../agents/index.js';
import { UTBotRSI15mAgent } from '../../agents/utbot-rsi-15m.js';
import { ExecutorAgent } from '../../agents/executor.js';

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

/**
 * BacktestEngine - Main orchestrator for backtesting
 * Loads data, runs agents, collects results
 */
export class BacktestEngine {
  private config: BacktestConfig;
  private clock: BacktestClock;
  private mockClient: MockLighterClient;
  private dataProvider: BinanceDataProvider;
  private analyzer: PerformanceAnalyzer;
  private desk: TheDesk;

  constructor(config: BacktestConfig) {
    this.config = config;
    this.clock = new BacktestClock(config.startDate);
    this.mockClient = new MockLighterClient(this.clock, config.startingCapital, {
      commission: config.commission,
      slippageBps: config.slippageBps,
    });
    this.dataProvider = new BinanceDataProvider();
    this.analyzer = new PerformanceAnalyzer();
    this.desk = new TheDesk({ startingCapital: config.startingCapital });
  }

  /**
   * Run the backtest
   */
  async run(): Promise<BacktestResult> {
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║     BACKTEST ENGINE - Starting         ║');
    console.log('╚════════════════════════════════════════╝\n');

    // Set backtest mode
    process.env.BACKTEST_MODE = 'true';

    // 1. Load historical data
    console.log('Step 1: Loading historical data...');
    await this.dataProvider.preloadData(
      this.config.assets,
      this.config.startDate,
      this.config.endDate,
      this.config.interval
    );

    const stats = this.dataProvider.getCacheStats();
    console.log(`Loaded ${stats.totalCandles} candles for ${stats.assets} assets\n`);

    // 2. Initialize agents with mock client
    console.log('Step 2: Initializing agents...');
    this.desk.setLighterClient(this.mockClient);

    // Inject client getter into executor and risk agent
    const executor = this.desk.getAgent<ExecutorAgent>('executor');
    if (executor) {
      executor.setClientGetter(() => this.mockClient);
    }

    const risk = this.desk.getAgent<any>('risk');
    if (risk && risk.setClientGetter) {
      risk.setClientGetter(() => this.mockClient);
    }

    // Inject candle provider into strategy agent
    const strategy = this.desk.getAgent<UTBotRSI15mAgent>('utbot-rsi-15m');
    if (strategy) {
      strategy.setCandleProvider(async (asset: string, count: number) => {
        const candles = this.dataProvider.getCandlesBefore(
          asset,
          this.clock.now(),
          count,
          this.config.interval
        );
        return candles.map(c => ({
          time: c.timestamp.getTime(),
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }));
      });
    }

    // Initialize all agents
    for (const agent of this.desk.getAgents().values()) {
      await agent.init();
    }
    console.log('Agents initialized\n');

    // 3. Main simulation loop
    console.log('Step 3: Running simulation...');
    const timestamps = this.dataProvider.getAllTimestamps(this.config.interval);

    // Skip warmup bars if configured
    const startIndex = this.config.warmupBars || 0;
    const simulationTimestamps = timestamps.slice(startIndex);

    console.log(`Processing ${simulationTimestamps.length} candles (skipped ${startIndex} warmup bars)...\n`);

    let progressCounter = 0;
    const progressInterval = Math.floor(simulationTimestamps.length / 20);

    // Track agent tick intervals
    const agentIntervals = new Map<string, number>();
    const lastAgentTick = new Map<string, number>();

    for (const agent of this.desk.getAgents().values()) {
      const interval = (agent as any).config?.interval || 60000;
      agentIntervals.set(agent.name, interval);
      lastAgentTick.set(agent.name, 0);
    }

    for (const timestamp of simulationTimestamps) {
      // Update clock
      this.clock.advanceTo(timestamp);

      // Get market data for all assets
      const candles = this.dataProvider.getCandlesAt(
        this.config.assets,
        timestamp,
        this.config.interval
      );

      // Update mock client with new market data
      this.mockClient.updateMarketData(timestamp, candles);

      // Tick agents if their interval has elapsed
      const currentTime = timestamp.getTime();
      for (const agent of this.desk.getAgents().values()) {
        const interval = agentIntervals.get(agent.name) || 60000;
        const lastTick = lastAgentTick.get(agent.name) || 0;

        if (currentTime - lastTick >= interval) {
          try {
            await agent.tick();
            lastAgentTick.set(agent.name, currentTime);
          } catch (error) {
            console.error(`Error in ${agent.name}.tick():`, error);
          }
        }
      }

      // Process message queue to enable inter-agent communication
      const queueLength = this.desk.getMessageBus().getQueueLength();
      if (queueLength > 0) {
        await this.desk.getMessageBus().processQueue();
      }

      // Progress indicator
      progressCounter++;
      if (progressCounter % progressInterval === 0) {
        const progress = ((progressCounter / simulationTimestamps.length) * 100).toFixed(0);
        const portfolio = this.mockClient.getPortfolio();
        console.log(
          `  Progress: ${progress}% | Date: ${timestamp.toISOString().split('T')[0]} | Equity: $${portfolio.equity.toFixed(2)} | P&L: ${portfolio.totalPnlPercent.toFixed(2)}%`
        );
      }
    }

    console.log('\nSimulation complete!\n');

    // Close any remaining open positions for accurate metrics
    const openPositions = this.mockClient.getPositions();
    if (openPositions.length > 0) {
      console.log(`Closing ${openPositions.length} open position(s) at end of backtest...`);
      for (const position of openPositions) {
        this.mockClient.closePosition(position.asset);
      }
      // Record final equity after closing positions
      const finalCandles = this.dataProvider.getCandlesAt(
        this.config.assets,
        this.config.endDate,
        this.config.interval
      );
      this.mockClient.updateMarketData(this.config.endDate, finalCandles);
    }

    // 4. Calculate metrics
    console.log('Step 4: Calculating performance metrics...');
    const trades = this.mockClient.getTradeHistory();
    const equityCurve = this.mockClient.getEquityCurve();

    const metrics = this.analyzer.calculate(
      trades,
      equityCurve,
      this.config.startingCapital,
      this.config.startDate,
      this.config.endDate
    );

    console.log('Metrics calculated\n');

    // Clean up
    process.env.BACKTEST_MODE = 'false';

    return {
      config: this.config,
      metrics,
      trades,
      equityCurve,
    };
  }

  /**
   * Get current mock client (for testing)
   */
  getMockClient(): MockLighterClient {
    return this.mockClient;
  }

  /**
   * Get data provider (for testing)
   */
  getDataProvider(): BinanceDataProvider {
    return this.dataProvider;
  }
}
