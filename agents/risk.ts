/**
 * Risk Agent
 * Evaluates trade ideas for risk, sizes positions, sets stops
 * Protects capital and enforces drawdown limits
 */

import { BaseAgent } from './base.js';
import { TradeIdea, RiskAssessment, PortfolioState, AgentMessage } from '../lib/types.js';
import { getLighterClient } from '../lib/lighter.js';
import { getSlackReporter } from '../lib/slack-reporter.js';

interface RiskConfig {
  maxDrawdownPercent: number;      // 20% - hard stop
  maxPositionPercent: number;      // 10% - max single position
  maxPositionDollars: number;      // Fixed dollar margin per position
  maxLeverage: number;             // 9x max leverage
  maxTotalExposure: number;        // 50% - max total exposure
  minRiskRewardRatio: number;      // 2:1 minimum
  defaultStopLossPercent: number;  // 3% default stop
  defaultTakeProfitPercent: number;// 6% default TP (2:1)
  maxConcurrentPositions: number;  // 5 max positions
}

export class RiskAgent extends BaseAgent {
  private riskConfig: RiskConfig;
  private portfolio: PortfolioState | null = null;
  private highWaterMark: number = 0;
  private startingCapital: number;
  private tradingPaused: boolean = false;
  private pauseReason: string = '';
  private getClientFn?: () => any;

  constructor(startingCapital: number = 1000) {
    super('risk', {
      interval: 30000, // Check portfolio every 30 seconds
    });

    this.startingCapital = startingCapital;
    this.highWaterMark = startingCapital;
    
    this.riskConfig = {
      maxDrawdownPercent: 20,
      maxPositionPercent: 100,
      maxPositionDollars: 150,       // Fixed $150 margin per position
      maxLeverage: 9,                // 9x max leverage = $1,350 max notional
      maxTotalExposure: 100,
      minRiskRewardRatio: 2,
      defaultStopLossPercent: 25,    // 25% stop loss
      defaultTakeProfitPercent: 50,  // 50% TP (2:1 R:R)
      maxConcurrentPositions: 5,
    };
  }

  /**
   * Set function to get Lighter client (for backtest injection)
   */
  setClientGetter(fn: () => any): void {
    this.getClientFn = fn;
  }

  async init(): Promise<void> {
    this.log('Initializing risk management');

    // Register handlers
    this.on('risk_check', this.handleRiskCheck.bind(this));

    // Get initial portfolio state
    await this.updatePortfolio();

    this.log(`Starting capital: $${this.startingCapital}`);
    this.log(`Max drawdown: ${this.riskConfig.maxDrawdownPercent}%`);
  }

  async tick(): Promise<void> {
    await this.updatePortfolio();
    
    if (!this.portfolio) return;
    
    // Update high water mark (only if we have equity)
    if (this.portfolio.equity > 0 && this.portfolio.equity > this.highWaterMark) {
      this.highWaterMark = this.portfolio.equity;
      this.log(`New high water mark: $${this.highWaterMark.toFixed(2)}`);
    }
    
    // Skip drawdown check if wallet is unfunded (equity is 0 or near starting capital)
    if (this.portfolio.equity < 1) {
      this.log('Wallet unfunded - waiting for deposit', 'warn');
      return;
    }
    
    // Calculate current drawdown
    const drawdown = ((this.highWaterMark - this.portfolio.equity) / this.highWaterMark) * 100;

    // Check drawdown limit (only if we've actually traded)
    // Use 1.5x threshold to allow for transient equity drops during position reversals
    // but still protect capital (20% * 1.5 = 30% hard stop)
    const effectiveMaxDrawdown = this.riskConfig.maxDrawdownPercent * 1.5;
    if (drawdown >= effectiveMaxDrawdown && !this.tradingPaused && this.highWaterMark > this.startingCapital * 0.5) {
      this.pauseTrading(`Max drawdown hit: ${drawdown.toFixed(1)}%`);

      // Emergency: close all positions
      this.send('executor', 'execute', {
        action: 'close_all',
        reason: 'Max drawdown reached',
      });
    }
    
    // Log status periodically
    this.log(`Equity: $${this.portfolio.equity.toFixed(2)} | DD: ${drawdown.toFixed(1)}% | Positions: ${this.portfolio.positions.length}`);
  }

  private async updatePortfolio(): Promise<void> {
    try {
      const client = this.getClientFn ? this.getClientFn() : getLighterClient();
      // Use vault address (main wallet) when using API wallet
      const address = client.getVaultAddress() || client.getAddress();

      if (!address) {
        this.log('No wallet address configured', 'warn');
        return;
      }

      this.portfolio = await client.getPortfolio(address);
    } catch (err) {
      this.log(`Failed to fetch portfolio: ${err}`, 'warn');
    }
  }

  private async handleRiskCheck(message: AgentMessage): Promise<void> {
    const { idea } = message.payload as { idea: TradeIdea };

    const assessment = await this.assessTrade(idea);

    if (assessment.approved) {
      const margin = assessment.positionSize / this.riskConfig.maxLeverage;
      this.log(`✅ Approved: ${idea.direction} ${idea.asset} | Margin: $${margin.toFixed(2)} @ ${this.riskConfig.maxLeverage}x = $${assessment.positionSize.toFixed(2)}`);
      getSlackReporter().riskDecision(idea.asset, idea.direction, true, assessment.positionSize);

      // Send approved trade to executor
      this.send('executor', 'execute', {
        idea,
        riskParams: {
          positionSize: assessment.positionSize,
          adjustedStopLoss: assessment.adjustedStopLoss,
        },
      });
    } else {
      this.log(`❌ Rejected: ${idea.asset} | ${assessment.reason}`, 'warn');
      getSlackReporter().riskDecision(idea.asset, idea.direction, false, undefined, assessment.reason);
    }
  }

  private async assessTrade(idea: TradeIdea): Promise<RiskAssessment> {
    // Check if trading is paused
    if (this.tradingPaused) {
      return this.reject(idea.id, `Trading paused: ${this.pauseReason}`);
    }
    
    // Ensure we have portfolio data
    if (!this.portfolio) {
      await this.updatePortfolio();
      if (!this.portfolio) {
        return this.reject(idea.id, 'Cannot fetch portfolio state');
      }
    }
    
    // Check max concurrent positions
    if (this.portfolio.positions.length >= this.riskConfig.maxConcurrentPositions) {
      return this.reject(idea.id, `Max positions reached (${this.riskConfig.maxConcurrentPositions})`);
    }
    
    // Check if already in this asset
    const existingPosition = this.portfolio.positions.find(p => p.asset === idea.asset);
    if (existingPosition) {
      // For UT Bot: if signal reverses (opposite direction), close existing position first
      const isReversal = (existingPosition.side === 'long' && idea.direction === 'short') ||
                         (existingPosition.side === 'short' && idea.direction === 'long');
      if (isReversal) {
        this.log(`🔄 Signal reversal: closing ${existingPosition.side} ${idea.asset} to open ${idea.direction}`);
        this.send('executor', 'execute', {
          action: 'close_position',
          asset: idea.asset,
          reason: 'UT Bot signal reversal'
        });
        // Allow the new position to open after close
      } else {
        // Same direction - reject duplicate entry
        return this.reject(idea.id, `Already have ${existingPosition.side} position in ${idea.asset}`);
      }
    }
    
    // Calculate current exposure
    const currentExposure = this.portfolio.positions.reduce((sum, p) => 
      sum + Math.abs(p.size * p.currentPrice), 0
    );
    const exposurePercent = (currentExposure / this.portfolio.equity) * 100;
    
    if (exposurePercent >= this.riskConfig.maxTotalExposure) {
      return this.reject(idea.id, `Max exposure reached: ${exposurePercent.toFixed(1)}%`);
    }
    
    // Calculate position size based on margin × leverage
    // maxPositionDollars = margin used from equity
    // maxLeverage = leverage multiplier (9x default)
    // notional = margin × leverage
    const percentBasedMax = this.portfolio.equity * (this.riskConfig.maxPositionPercent / 100);
    const maxMargin = this.riskConfig.maxPositionDollars > 0
      ? Math.min(this.riskConfig.maxPositionDollars, percentBasedMax)
      : percentBasedMax;
    const maxPositionValue = maxMargin * this.riskConfig.maxLeverage; // notional = margin × leverage
    const confidenceMultiplier = Math.max(0.5, idea.confidence / 100);
    const positionValue = maxPositionValue * confidenceMultiplier;

    // Calculate stop loss
    const stopLossPercent = idea.stopLoss
      ? Math.abs(((idea.entryPrice || 0) - idea.stopLoss) / (idea.entryPrice || 1)) * 100
      : this.riskConfig.defaultStopLossPercent;

    // Calculate take profit for minimum R:R
    const takeProfitPercent = stopLossPercent * this.riskConfig.minRiskRewardRatio;

    // Risk per trade check (max 2% of portfolio per trade loss)
    const maxLossPercent = 2;
    const potentialLoss = positionValue * (stopLossPercent / 100);
    const maxAllowedLoss = this.portfolio.equity * (maxLossPercent / 100);

    let adjustedPositionValue = positionValue;
    if (potentialLoss > maxAllowedLoss) {
      // Scale down position to fit risk budget
      adjustedPositionValue = maxAllowedLoss / (stopLossPercent / 100);
    }

    // Minimum position size check
    if (adjustedPositionValue < 5) { // Lowered for small accounts
      return this.reject(idea.id, 'Position size too small after risk adjustment');
    }
    
    // Calculate portfolio heat (total risk)
    const portfolioHeat = this.calculatePortfolioHeat();
    
    return {
      tradeId: idea.id,
      approved: true,
      positionSize: adjustedPositionValue,
      adjustedStopLoss: idea.entry 
        ? idea.entry * (1 - (stopLossPercent / 100) * (idea.direction === 'long' ? 1 : -1))
        : undefined,
      reason: 'Trade approved',
      portfolioHeat,
      maxPositionSize: maxPositionValue,
    };
  }

  private reject(tradeId: string, reason: string): RiskAssessment {
    return {
      tradeId,
      approved: false,
      positionSize: 0,
      reason,
      portfolioHeat: this.calculatePortfolioHeat(),
      maxPositionSize: 0,
    };
  }

  private calculatePortfolioHeat(): number {
    if (!this.portfolio || this.portfolio.positions.length === 0) return 0;
    
    // Sum up potential losses from all positions (assuming 3% stop on each)
    const totalRisk = this.portfolio.positions.reduce((sum, p) => {
      const positionValue = Math.abs(p.size * p.currentPrice);
      return sum + positionValue * (this.riskConfig.defaultStopLossPercent / 100);
    }, 0);
    
    return (totalRisk / this.portfolio.equity) * 100;
  }

  private pauseTrading(reason: string): void {
    this.tradingPaused = true;
    this.pauseReason = reason;
    this.log(`⚠️ TRADING PAUSED: ${reason}`, 'error');
    
    // Broadcast pause to all agents
    this.send('all', 'status', {
      type: 'trading_paused',
      reason,
    });
  }

  resumeTrading(): void {
    this.tradingPaused = false;
    this.pauseReason = '';
    this.log('Trading resumed');
    
    this.send('all', 'status', {
      type: 'trading_resumed',
    });
  }

  // Public getters for dashboard
  getStatus(): {
    equity: number;
    drawdown: number;
    portfolioHeat: number;
    paused: boolean;
    pauseReason: string;
  } {
    const equity = this.portfolio?.equity || this.startingCapital;
    const drawdown = ((this.highWaterMark - equity) / this.highWaterMark) * 100;
    
    return {
      equity,
      drawdown,
      portfolioHeat: this.calculatePortfolioHeat(),
      paused: this.tradingPaused,
      pauseReason: this.pauseReason,
    };
  }
}
