import { BacktestClock } from './BacktestClock.js';
import { OHLC, Position, Order, Trade, EquityPoint } from '../types/index.js';

interface MockLighterConfig {
  commission: number;     // e.g., 0.0006 (0.06%)
  slippageBps: number;   // e.g., 5 (0.05%)
}

/**
 * MockLighterClient - Simulates Lighter.xyz exchange behavior for backtesting
 * Implements same interface as real LighterClient but with simulated order fills
 */
export class MockLighterClient {
  private clock: BacktestClock;
  private config: MockLighterConfig;

  // Portfolio state
  private cash: number;
  private startingCapital: number;
  private positions: Map<string, Position>;
  private orders: Map<string, Order>;
  private tradeHistory: Trade[];
  private equityCurve: EquityPoint[];

  // Market data
  private marketData: Map<string, OHLC>;

  // Tracking
  private nextOrderId: number;
  private nextTradeId: number;
  private highWaterMark: number;

  constructor(clock: BacktestClock, startingCapital: number, config: MockLighterConfig) {
    this.clock = clock;
    this.config = config;
    this.cash = startingCapital;
    this.startingCapital = startingCapital;
    this.positions = new Map();
    this.orders = new Map();
    this.tradeHistory = [];
    this.equityCurve = [];
    this.marketData = new Map();
    this.nextOrderId = 1;
    this.nextTradeId = 1;
    this.highWaterMark = startingCapital;
  }

  /**
   * Update market data with new candle
   * Check pending orders for fills
   */
  updateMarketData(timestamp: Date, candles: Map<string, OHLC>): void {
    this.marketData = new Map(candles);

    // Check pending orders for fills
    for (const [orderId, order] of this.orders.entries()) {
      if (order.status === 'pending') {
        this.checkOrderFill(order);
      }
    }

    // Update position prices and unrealized P&L
    this.updatePositionPrices();

    // Record equity point
    const equity = this.getEquity();
    this.equityCurve.push({
      timestamp: new Date(timestamp),
      equity,
      cash: this.cash,
      positionValue: equity - this.cash,
    });

    // Update high water mark
    if (equity > this.highWaterMark) {
      this.highWaterMark = equity;
    }
  }

  /**
   * Check if limit order should be filled based on current candle
   */
  private checkOrderFill(order: Order): void {
    const candle = this.marketData.get(order.asset);
    if (!candle) return;

    let shouldFill = false;
    let fillPrice = 0;

    if (order.type === 'limit' && order.price) {
      if (order.side === 'buy' && candle.low <= order.price) {
        shouldFill = true;
        fillPrice = order.price;
      } else if (order.side === 'sell' && candle.high >= order.price) {
        shouldFill = true;
        fillPrice = order.price;
      }
    }

    if (shouldFill) {
      this.fillOrder(order, fillPrice);
    }
  }

  /**
   * Fill an order and update portfolio state
   */
  private fillOrder(order: Order, fillPrice: number): void {
    const commission = fillPrice * order.size * this.config.commission;

    // Update order status
    order.status = 'filled';
    order.filledAt = this.clock.now();
    order.fillPrice = fillPrice;

    // Create trade record
    const trade: Trade = {
      id: `T${this.nextTradeId++}`,
      asset: order.asset,
      side: order.side,
      size: order.size,
      price: fillPrice,
      commission,
      timestamp: this.clock.now(),
      orderId: order.id,
    };

    // Update position
    const position = this.positions.get(order.asset);

    if (!position) {
      // Open new position
      if (order.side === 'buy') {
        this.positions.set(order.asset, {
          asset: order.asset,
          size: order.size,
          entryPrice: fillPrice,
          currentPrice: fillPrice,
          unrealizedPnl: 0,
          realizedPnl: 0,
          openTime: this.clock.now(),
        });
        this.cash -= fillPrice * order.size + commission;
      } else {
        // Short position
        this.positions.set(order.asset, {
          asset: order.asset,
          size: -order.size,
          entryPrice: fillPrice,
          currentPrice: fillPrice,
          unrealizedPnl: 0,
          realizedPnl: 0,
          openTime: this.clock.now(),
        });
        this.cash += fillPrice * order.size - commission;
      }
    } else {
      // Modify existing position
      if (order.side === 'buy') {
        if (position.size < 0) {
          // Covering short
          const closingSize = Math.min(order.size, Math.abs(position.size));
          const pnl = (position.entryPrice - fillPrice) * closingSize;
          position.realizedPnl += pnl - commission;
          trade.pnl = pnl - commission;

          this.cash -= fillPrice * order.size + commission;

          position.size += order.size;
          if (Math.abs(position.size) < 0.0001) {
            // Position closed
            this.positions.delete(order.asset);
          }
        } else {
          // Adding to long
          const totalCost = position.entryPrice * position.size + fillPrice * order.size;
          position.size += order.size;
          position.entryPrice = totalCost / position.size;
          this.cash -= fillPrice * order.size + commission;
        }
      } else {
        // Sell order
        if (position.size > 0) {
          // Closing long
          const closingSize = Math.min(order.size, position.size);
          const pnl = (fillPrice - position.entryPrice) * closingSize;
          position.realizedPnl += pnl - commission;
          trade.pnl = pnl - commission;

          this.cash += fillPrice * order.size - commission;

          position.size -= order.size;
          if (Math.abs(position.size) < 0.0001) {
            // Position closed
            this.positions.delete(order.asset);
          }
        } else {
          // Adding to short
          const totalCost = position.entryPrice * Math.abs(position.size) + fillPrice * order.size;
          position.size -= order.size;
          position.entryPrice = totalCost / Math.abs(position.size);
          this.cash += fillPrice * order.size - commission;
        }
      }
    }

    this.tradeHistory.push(trade);
  }

  /**
   * Update current prices and unrealized P&L for all positions
   */
  private updatePositionPrices(): void {
    for (const position of this.positions.values()) {
      const candle = this.marketData.get(position.asset);
      if (candle) {
        position.currentPrice = candle.close;
        if (position.size > 0) {
          // Long position
          position.unrealizedPnl = (candle.close - position.entryPrice) * position.size;
        } else {
          // Short position
          position.unrealizedPnl = (position.entryPrice - candle.close) * Math.abs(position.size);
        }
      }
    }
  }

  /**
   * Calculate current equity (cash + position values)
   */
  private getEquity(): number {
    let positionValue = 0;
    for (const position of this.positions.values()) {
      if (position.size > 0) {
        positionValue += position.currentPrice * position.size;
      } else {
        // Short position: cash increased when opened, decreases if price goes up
        positionValue += position.unrealizedPnl;
      }
    }
    return this.cash + positionValue;
  }

  /**
   * Get current market price for an asset
   */
  getMarketData(asset: string): { price: number } | null {
    const candle = this.marketData.get(asset);
    if (!candle) return null;
    return { price: candle.close };
  }

  /**
   * Get portfolio state (mimics Lighter API)
   */
  getPortfolio(_address?: string) {
    const equity = this.getEquity();
    const totalPnl = equity - this.startingCapital;
    const drawdown = this.highWaterMark - equity;
    const drawdownPercent = this.highWaterMark > 0 ? (drawdown / this.highWaterMark) * 100 : 0;

    // Convert internal positions to match PortfolioState format
    const positions = Array.from(this.positions.values()).map(p => ({
      asset: p.asset,
      side: (p.size > 0 ? 'long' : 'short') as 'long' | 'short',
      size: Math.abs(p.size),
      entryPrice: p.entryPrice,
      currentPrice: p.currentPrice,
      pnl: p.unrealizedPnl + p.realizedPnl,
      pnlPercent: p.entryPrice > 0 ? ((p.unrealizedPnl + p.realizedPnl) / (p.entryPrice * Math.abs(p.size))) * 100 : 0,
      openedAt: p.openTime,
    }));

    return {
      equity,
      availableBalance: this.cash,
      positions,
      totalPnl,
      totalPnlPercent: (totalPnl / this.startingCapital) * 100,
      drawdown,
      drawdownPercent,
      highWaterMark: this.highWaterMark,
    };
  }

  /**
   * Place a limit order
   */
  placeLimitOrder(params: {
    asset: string;
    isBuy: boolean;
    size: number;
    price: number;
    postOnly?: boolean;
    reduceOnly?: boolean;
  }): { status: string; orderId: string } {
    const order: Order = {
      id: `O${this.nextOrderId++}`,
      asset: params.asset,
      side: params.isBuy ? 'buy' : 'sell',
      type: 'limit',
      size: params.size,
      price: params.price,
      status: 'pending',
      createdAt: this.clock.now(),
    };

    this.orders.set(order.id, order);

    // Check if order fills immediately
    this.checkOrderFill(order);

    return {
      status: order.status === 'filled' ? 'ok' : 'pending',
      orderId: order.id,
    };
  }

  /**
   * Place a market order (fills immediately with slippage)
   */
  placeMarketOrder(params: {
    asset: string;
    side: 'buy' | 'sell';
    size: number;
  }): Order {
    const candle = this.marketData.get(params.asset);
    if (!candle) {
      throw new Error(`No market data for ${params.asset}`);
    }

    // Apply slippage
    const slippageMultiplier = this.config.slippageBps / 10000;
    const fillPrice = params.side === 'buy'
      ? candle.open * (1 + slippageMultiplier)
      : candle.open * (1 - slippageMultiplier);

    const order: Order = {
      id: `O${this.nextOrderId++}`,
      asset: params.asset,
      side: params.side,
      type: 'market',
      size: params.size,
      status: 'pending',
      createdAt: this.clock.now(),
    };

    this.orders.set(order.id, order);
    this.fillOrder(order, fillPrice);

    return order;
  }

  /**
   * Close position with market order
   * Returns same shape as real LighterClient for compatibility
   */
  closePosition(asset: string): { orderId: string; status: string } | null {
    const position = this.positions.get(asset);
    if (!position) return null;

    const side = position.size > 0 ? 'sell' : 'buy';
    const size = Math.abs(position.size);

    const order = this.placeMarketOrder({ asset, side, size });
    return { orderId: order.id, status: order.status };
  }

  /**
   * Cancel pending order
   */
  cancelOrder(orderId: string): boolean {
    const order = this.orders.get(orderId);
    if (!order || order.status !== 'pending') return false;

    order.status = 'cancelled';
    return true;
  }

  /**
   * Check if client can sign transactions (always true in backtest)
   */
  canSign(): boolean {
    return true;
  }

  /**
   * Get wallet address (mock address for backtest)
   */
  getAddress(): string {
    return '0xBACKTEST0000000000000000000000000000000';
  }

  /**
   * Get vault address (returns null for backtest, will use getAddress instead)
   */
  getVaultAddress(): null {
    return null;
  }

  /**
   * Cancel all pending orders
   */
  cancelAllOrders(): void {
    for (const order of this.orders.values()) {
      if (order.status === 'pending') {
        order.status = 'cancelled';
      }
    }
  }

  /**
   * Get balance (for risk checks) - returns cash available
   */
  getBalance(): number {
    return this.cash;
  }

  /**
   * Get trade history
   */
  getTradeHistory(): Trade[] {
    return [...this.tradeHistory];
  }

  /**
   * Get equity curve
   */
  getEquityCurve(): EquityPoint[] {
    return [...this.equityCurve];
  }

  /**
   * Get all orders
   */
  getOrders(): Order[] {
    return Array.from(this.orders.values());
  }

  /**
   * Get specific order by ID
   */
  getOrder(orderId: string): Order | undefined {
    return this.orders.get(orderId);
  }

  /**
   * Get all positions
   */
  getPositions(): Position[] {
    return Array.from(this.positions.values());
  }

  /**
   * Get position for specific asset
   */
  getPosition(asset: string): Position | undefined {
    return this.positions.get(asset);
  }
}
