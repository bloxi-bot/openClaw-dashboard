export interface OHLC {
  timestamp: Date;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Position {
  asset: string;
  size: number;        // Positive for long, negative for short
  entryPrice: number;
  currentPrice: number;
  unrealizedPnl: number;
  realizedPnl: number;
  openTime: Date;
}

export interface Order {
  id: string;
  asset: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  size: number;
  price?: number;      // For limit orders
  stopLoss?: number;
  takeProfit?: number;
  status: 'pending' | 'filled' | 'cancelled';
  createdAt: Date;
  filledAt?: Date;
  fillPrice?: number;
}

export interface Trade {
  id: string;
  asset: string;
  side: 'buy' | 'sell';
  size: number;
  price: number;
  commission: number;
  pnl?: number;        // For closing trades
  timestamp: Date;
  orderId: string;
}

export interface BacktestConfig {
  startDate: Date;
  endDate: Date;
  assets: string[];
  interval: string;    // e.g., '15m'
  startingCapital: number;
  commission: number;  // e.g., 0.0006 (0.06%)
  slippageBps: number; // e.g., 5 (0.05%)
  warmupBars?: number; // Skip first N bars for indicator warmup
}

export interface BacktestMetrics {
  // Returns
  finalEquity: number;
  totalReturn: number;        // %
  totalPnl: number;           // $
  cagr: number;               // Annualized return %

  // Risk
  maxDrawdown: number;        // % from peak
  maxDrawdownAmount: number;  // $ from peak

  // Trade Statistics
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;            // %
  avgWin: number;             // $
  avgLoss: number;            // $
  profitFactor: number;       // Sum wins / sum losses
  expectancy: number;         // Avg $ per trade

  // Time
  avgHoldTime: string;        // e.g., "4h 23m"
  maxHoldTime: string;

  // By Asset
  performanceByAsset: Record<string, {
    trades: number;
    winRate: number;
    pnl: number;
  }>;
}

export interface EquityPoint {
  timestamp: Date;
  equity: number;
  cash: number;
  positionValue: number;
}

export interface BacktestResult {
  config: BacktestConfig;
  metrics: BacktestMetrics;
  trades: Trade[];
  equityCurve: EquityPoint[];
}
