/**
 * Executor Agent
 * Executes approved trades on Lighter
 * Manages orders, stop losses, and take profits
 */

import { BaseAgent } from './base.js';
import { TradeIdea, Position, AgentMessage } from '../lib/types.js';
import { getLighterClient, LighterClient } from '../lib/lighter.js';
import { getSlackReporter } from '../lib/slack-reporter.js';

interface ActiveTrade {
  idea: TradeIdea;
  orderId?: string;
  status: 'pending' | 'open' | 'closed' | 'failed';
  entryPrice?: number;
  size?: number;
  stopLossOrderId?: string;
  takeProfitOrderId?: string;
  openedAt?: Date;
  closedAt?: Date;
  pnl?: number;
}

interface ExecutePayload {
  idea?: TradeIdea;
  action?: 'close_all' | 'close_position';
  asset?: string;
  reason?: string;
  riskParams?: {
    positionSize: number;
    adjustedStopLoss?: number;
  };
}

export class ExecutorAgent extends BaseAgent {
  private client: LighterClient;
  private activeTrades: Map<string, ActiveTrade> = new Map();
  private tradeHistory: ActiveTrade[] = [];
  private readonly maxHistorySize = 100;
  private getClientFn?: () => any;

  constructor() {
    super('executor', {
      interval: 15000, // Check orders every 15 seconds
    });

    try {
      this.client = getLighterClient();
    } catch (e) {
      console.log('[EXECUTOR] Lighter client not available:', (e as Error).message);
      this.client = null as any;
    }
  }

  /**
   * Set function to get Lighter client (for backtest injection)
   */
  setClientGetter(fn: () => any): void {
    this.getClientFn = fn;
  }

  private readonly historyFile = new URL('../../data/trade-history.json', import.meta.url).pathname;

  private loadTradeHistory(): void {
    try {
      import('fs').then(fs => {
        if (fs.existsSync(this.historyFile)) {
          const raw = JSON.parse(fs.readFileSync(this.historyFile, 'utf-8'));
          this.tradeHistory = raw.map((t: any) => ({
            ...t,
            openedAt: t.openedAt ? new Date(t.openedAt) : undefined,
            closedAt: t.closedAt ? new Date(t.closedAt) : undefined,
            idea: { ...t.idea, timestamp: new Date(t.idea.timestamp) },
          }));
          this.log(`Loaded ${this.tradeHistory.length} trades from history`);
        }
      });
    } catch (e) {
      this.log(`Could not load trade history: ${e}`, 'warn');
    }
  }

  private saveTradeHistory(): void {
    import('fs').then(fs => {
      import('path').then(path => {
        try {
          fs.mkdirSync(path.dirname(this.historyFile), { recursive: true });
          fs.writeFileSync(this.historyFile, JSON.stringify(this.tradeHistory, null, 2));
        } catch (e) {
          this.log(`Could not save trade history: ${e}`, 'warn');
        }
      });
    });
  }

  async init(): Promise<void> {
    // Use injected client if available
    if (this.getClientFn) {
      this.client = this.getClientFn();
    }
    this.log('Initializing trade executor');

    // Load persisted trade history
    this.loadTradeHistory();
    
    // Register handlers
    this.on('execute', this.handleExecute.bind(this));
    
    // Verify connection
    if (!this.client || !this.client.canSign()) {
      this.log('⚠️ No wallet configured - running in simulation mode', 'warn');
    } else {
      this.log(`Wallet: ${this.client.getAddress()}`);
    }
  }

  async tick(): Promise<void> {
    // Check status of active trades
    for (const [id, trade] of this.activeTrades.entries()) {
      if (trade.status === 'pending') {
        await this.checkOrderStatus(id, trade);
      } else if (trade.status === 'open') {
        await this.monitorPosition(id, trade);
      }
    }
  }

  private async handleExecute(message: AgentMessage): Promise<void> {
    const payload = message.payload as ExecutePayload;
    
    if (payload.action === 'close_all') {
      await this.closeAllPositions(payload.reason || 'Manual close');
      return;
    }
    
    if (payload.action === 'close_position' && payload.asset) {
      await this.closePosition(payload.asset, payload.reason || 'Manual close');
      return;
    }
    
    if (payload.idea && payload.riskParams) {
      await this.executeTrade(payload.idea, payload.riskParams);
    }
  }

  private async executeTrade(
    idea: TradeIdea, 
    riskParams: { positionSize: number; adjustedStopLoss?: number }
  ): Promise<void> {
    const trade: ActiveTrade = {
      idea,
      status: 'pending',
    };
    
    this.activeTrades.set(idea.id, trade);
    

    // Check for existing position - only one position per asset at a time
    const address = this.client.getVaultAddress() || this.client.getAddress();
    if (address) {
      try {
        const portfolio = await this.client.getPortfolio(address);
        const existingPosition = portfolio.positions.find(p => p.asset === idea.asset);
        if (existingPosition && Math.abs(existingPosition.size) > 0) {
          this.log(`Skipping trade: Already have ${existingPosition.size > 0 ? "LONG" : "SHORT"} ${idea.asset} position`, "warn");
          this.activeTrades.delete(idea.id);
          return;
        }
      } catch (err) {
        this.log(`Warning: Could not check existing positions: ${err}`, "warn");
      }
    }

    try {
      // Get current price for size calculation
      const marketData = await this.client.getMarketData(idea.asset);
      const currentPrice = marketData.price;
      
      if (currentPrice <= 0) {
        throw new Error(`Invalid price for ${idea.asset}`);
      }
      
      // Calculate size in asset units
      const size = riskParams.positionSize / currentPrice;
      const isBuy = idea.direction === 'long';
      
      this.log(`Executing: ${idea.direction.toUpperCase()} ${idea.asset} | $${riskParams.positionSize.toFixed(2)} (${size.toFixed(4)} units)`);
      
      if (!this.client.canSign()) {
        // Simulation mode
        this.log('[SIMULATION] Order would be placed', 'warn');
        trade.status = 'open';
        trade.entryPrice = currentPrice;
        trade.size = size;
        trade.openedAt = new Date();
        
        // Simulate stop loss
        if (riskParams.adjustedStopLoss) {
          this.log(`[SIMULATION] Stop loss at ${riskParams.adjustedStopLoss.toFixed(2)}`);
        }
        
        this.broadcastTradeUpdate(trade);
        return;
      }
      
      // Use market order for immediate execution
      const result = await this.client.placeMarketOrder({
        asset: idea.asset,
        isBuy,
        size,
        slippage: 0.02, // 2% slippage tolerance
      });
      
      trade.orderId = result.orderId;
      trade.status = result.status === 'filled' ? 'open' : 'failed';
      
      if (trade.status === 'open') {
        trade.entryPrice = currentPrice; // Will be updated with actual fill
        trade.size = size;
        trade.openedAt = new Date();
        
        // Place stop loss order
        if (riskParams.adjustedStopLoss) {
          await this.placeStopLoss(trade, riskParams.adjustedStopLoss);
        }
        
        // Place take profit order
        const takeProfitPrice = this.calculateTakeProfit(
          currentPrice, 
          riskParams.adjustedStopLoss || currentPrice * (isBuy ? 0.97 : 1.03),
          isBuy
        );
        await this.placeTakeProfit(trade, takeProfitPrice);
        
        this.log(`Order filled: ${result.orderId}`);
        getSlackReporter().execution(idea.asset, idea.direction, size, currentPrice, true, result.orderId);
      } else {
        this.log(`Order failed: ${result.status}`, 'error');
        getSlackReporter().execution(idea.asset, idea.direction, size, currentPrice, false, undefined, result.status);
      }
      
      this.broadcastTradeUpdate(trade);
      
    } catch (err) {
      trade.status = 'failed';
      this.log(`Execution failed: ${err}`, 'error');
      getSlackReporter().execution(idea.asset, idea.direction, 0, 0, false, undefined, String(err));
      this.broadcastTradeUpdate(trade);
    }
  }

  private async placeStopLoss(trade: ActiveTrade, stopPrice: number): Promise<void> {
    if (!trade.entryPrice || !trade.size) return;
    
    const isBuy = trade.idea.direction === 'long';
    
    try {
      const result = await this.client.placeLimitOrder({
        asset: trade.idea.asset,
        isBuy: !isBuy, // Opposite direction to close
        size: trade.size,
        price: stopPrice,
        reduceOnly: true,
      });
      
      trade.stopLossOrderId = result.orderId;
      this.log(`Stop loss set at ${stopPrice.toFixed(2)}`);
    } catch (err) {
      this.log(`Failed to set stop loss: ${err}`, 'warn');
    }
  }

  private async placeTakeProfit(trade: ActiveTrade, tpPrice: number): Promise<void> {
    if (!trade.entryPrice || !trade.size) return;
    
    const isBuy = trade.idea.direction === 'long';
    
    try {
      const result = await this.client.placeLimitOrder({
        asset: trade.idea.asset,
        isBuy: !isBuy,
        size: trade.size,
        price: tpPrice,
        reduceOnly: true,
      });
      
      trade.takeProfitOrderId = result.orderId;
      this.log(`Take profit set at ${tpPrice.toFixed(2)}`);
    } catch (err) {
      this.log(`Failed to set take profit: ${err}`, 'warn');
    }
  }

  private calculateTakeProfit(entry: number, stopLoss: number, isLong: boolean): number {
    const riskDistance = Math.abs(entry - stopLoss);
    const rewardDistance = riskDistance * 2; // 2:1 R:R
    
    return isLong 
      ? entry + rewardDistance
      : entry - rewardDistance;
  }

  private async checkOrderStatus(id: string, trade: ActiveTrade): Promise<void> {
    // In production, would poll Hyperliquid for order status
    // For now, assume orders fill quickly
  }

  private async monitorPosition(id: string, trade: ActiveTrade): Promise<void> {
    if (!trade.entryPrice || !trade.size) return;
    
    try {
      const marketData = await this.client.getMarketData(trade.idea.asset);
      const currentPrice = marketData.price;
      const isLong = trade.idea.direction === 'long';
      
      // Calculate unrealized P&L
      const pnlPercent = isLong
        ? ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100
        : ((trade.entryPrice - currentPrice) / trade.entryPrice) * 100;
      
      const pnl = trade.size * trade.entryPrice * (pnlPercent / 100);
      trade.pnl = pnl;
      
      // Check if position was closed (by SL or TP)
      const address = this.client.getVaultAddress() || this.client.getAddress();
      if (address) {
        const portfolio = await this.client.getPortfolio(address);
        const hasPosition = portfolio.positions.some(p => p.asset === trade.idea.asset);
        
        if (!hasPosition && trade.status === 'open') {
          trade.status = 'closed';
          trade.closedAt = new Date();
          this.moveToHistory(id, trade);
          this.log(`Position closed: ${trade.idea.asset} | P&L: $${pnl.toFixed(2)} (${pnlPercent.toFixed(2)}%)`);
          getSlackReporter().positionClosed(trade.idea.asset, trade.idea.direction, pnl, pnlPercent, 'SL/TP hit');
        }
      }
    } catch (err) {
      // Ignore monitoring errors
    }
  }

  private async closeAllPositions(reason: string): Promise<void> {
    this.log(`Closing all positions: ${reason}`, 'warn');
    
    if (!this.client.canSign()) {
      this.log('[SIMULATION] Would close all positions', 'warn');
      
      // Mark all trades as closed
      for (const [id, trade] of this.activeTrades.entries()) {
        if (trade.status === 'open') {
          trade.status = 'closed';
          trade.closedAt = new Date();
          this.moveToHistory(id, trade);
        }
      }
      return;
    }
    
    try {
      await this.client.cancelAllOrders();

      // Close each position (use vault address for main wallet when using API wallet)
      const address = this.client.getVaultAddress() || this.client.getAddress();
      const portfolio = await this.client.getPortfolio(address);
      
      for (const position of portfolio.positions) {
        await this.client.placeMarketOrder({
          asset: position.asset,
          isBuy: position.side === 'short', // Opposite to close
          size: position.size,
          reduceOnly: true,
        });
      }
      
      // Mark all trades as closed
      for (const [id, trade] of this.activeTrades.entries()) {
        if (trade.status === 'open') {
          trade.status = 'closed';
          trade.closedAt = new Date();
          this.moveToHistory(id, trade);
        }
      }
      
      this.log('All positions closed');
    } catch (err) {
      this.log(`Failed to close positions: ${err}`, 'error');
    }
  }

  private async closePosition(asset: string, reason: string): Promise<void> {
    this.log(`Closing ${asset}: ${reason}`);

    // Find the trade in our tracking (if we have it)
    let tradeEntry: [string, ActiveTrade] | undefined;
    for (const entry of this.activeTrades.entries()) {
      if (entry[1].idea.asset === asset && entry[1].status === 'open') {
        tradeEntry = entry;
        break;
      }
    }

    if (!this.client.canSign()) {
      this.log('[SIMULATION] Would close position', 'warn');
      if (tradeEntry) {
        const [id, trade] = tradeEntry;
        trade.status = 'closed';
        trade.closedAt = new Date();
        this.moveToHistory(id, trade);
      }
      return;
    }

    try {
      // Cancel existing orders if we have them tracked
      if (tradeEntry) {
        const [, trade] = tradeEntry;
        if (trade.stopLossOrderId) {
          await this.client.cancelOrder(trade.stopLossOrderId);
        }
        if (trade.takeProfitOrderId) {
          await this.client.cancelOrder(trade.takeProfitOrderId);
        }
      }

      // Close position via client directly (works even if not in our tracking)
      const result = await this.client.closePosition(asset);

      if (result) {
        this.log(`Position closed: ${asset} (order: ${result.orderId})`);

        // Update internal tracking if we had it
        if (tradeEntry) {
          const [id, trade] = tradeEntry;
          trade.status = 'closed';
          trade.closedAt = new Date();
          this.moveToHistory(id, trade);
        }
      } else {
        this.log(`No position to close for ${asset}`, 'warn');
      }
    } catch (err) {
      this.log(`Failed to close ${asset}: ${err}`, 'error');
    }
  }

  private moveToHistory(id: string, trade: ActiveTrade): void {
    this.activeTrades.delete(id);
    this.tradeHistory.unshift(trade);
    
    if (this.tradeHistory.length > this.maxHistorySize) {
      this.tradeHistory.pop();
    }
    
    this.saveTradeHistory();
    this.broadcastTradeUpdate(trade);
  }

  private broadcastTradeUpdate(trade: ActiveTrade): void {
    this.send('all', 'status', {
      type: 'trade_update',
      trade: {
        id: trade.idea.id,
        asset: trade.idea.asset,
        direction: trade.idea.direction,
        status: trade.status,
        entryPrice: trade.entryPrice,
        size: trade.size,
        pnl: trade.pnl,
      },
    });
  }

  // Public getters for dashboard
  getActiveTrades(): ActiveTrade[] {
    return Array.from(this.activeTrades.values());
  }

  getTradeHistory(): ActiveTrade[] {
    return this.tradeHistory;
  }
}
