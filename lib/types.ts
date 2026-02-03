// Core types for The Desk

export interface TradeIdea {
  id: string;
  timestamp: Date;
  source: AgentType;
  asset: string;
  direction: 'long' | 'short';
  confidence: number; // 0-100
  reasoning: string;
  entry?: number;
  stopLoss?: number;
  takeProfit?: number;
  timeframe?: string;
}

export interface Position {
  asset: string;
  side: 'long' | 'short';
  size: number;
  entryPrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercent: number;
  stopLoss?: number;
  takeProfit?: number;
  openedAt: Date;
}

export interface MarketData {
  asset: string;
  price: number;
  change24h: number;
  volume24h: number;
  fundingRate?: number;
  openInterest?: number;
  timestamp: Date;
}

export interface NewsItem {
  id: string;
  source: string;
  title: string;
  content?: string;
  url?: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  relevance: number; // 0-100
  assets: string[];
  timestamp: Date;
}

export interface OnChainSignal {
  id: string;
  type: 'whale_move' | 'liquidity_shift' | 'accumulation' | 'distribution';
  asset: string;
  description: string;
  magnitude: 'low' | 'medium' | 'high';
  timestamp: Date;
}

export interface RiskAssessment {
  tradeId: string;
  approved: boolean;
  positionSize: number;
  adjustedStopLoss?: number;
  reason: string;
  portfolioHeat: number; // Current risk exposure %
  maxPositionSize: number;
}

export interface PortfolioState {
  equity: number;
  availableBalance: number;
  positions: Position[];
  totalPnl: number;
  totalPnlPercent: number;
  drawdown: number;
  drawdownPercent: number;
  highWaterMark: number;
}

export type AgentType = 'sentinel' | 'quant' | 'scout' | 'strategist' | 'risk' | 'executor';

export interface AgentMessage {
  from: AgentType;
  to: AgentType | 'all';
  type: 'signal' | 'trade_idea' | 'risk_check' | 'execute' | 'status';
  payload: unknown;
  timestamp: Date;
}

export interface AgentConfig {
  name: AgentType;
  enabled: boolean;
  interval?: number; // Polling interval in ms
  settings?: Record<string, unknown>;
}
