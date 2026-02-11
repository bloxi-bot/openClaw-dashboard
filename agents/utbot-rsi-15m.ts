/**
 * UTBot-RSI-15m Strategy
 * 
 * 15-minute candle strategy using:
 * - UT Bot (ATR trailing stop) for entry signals
 * - RSI for oversold/overbought confirmation
 * 
 * Rules:
 * - LONG: UT Bot BUY + RSI < 35 (oversold)
 * - SHORT: UT Bot SELL + RSI > 65 (overbought)
 * - EXIT: UT Bot reverses
 */

import { BaseAgent } from './base.js';
import { TradeIdea } from '../lib/types.js';
import { randomUUID } from 'crypto';

interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface UTBotState {
  signal: 'buy' | 'sell' | 'none';
  stopPrice: number;
}

export class UTBotRSI15mAgent extends BaseAgent {
  private candles: Map<string, Candle[]> = new Map();
  private readonly assets = ['BTC', 'ETH', 'SOL'];
  private readonly candleLimit = 50; // Keep last 50 candles

  // UT Bot settings (TradingView defaults: Key=1, ATR=10)
  private readonly atrPeriod = 10;
  private readonly keyValue = 1;

  // RSI settings
  private readonly rsiPeriod = 14;
  private readonly rsiOversold = 35;
  private readonly rsiOverbought = 65;

  // State tracking
  private utBotState: Map<string, UTBotState> = new Map();
  private lastSignal: Map<string, string> = new Map();
  private entryTime: Map<string, number> = new Map(); // asset -> candle timestamp at entry
  private readonly minHoldCandles = 3; // 3 candles = 45 min on 15m

  // Backtest support
  private candleProvider?: (asset: string, count: number) => Promise<Candle[]>;

  constructor() {
    super('utbot-rsi-15m', {
      interval: 60000, // Check every minute (for 15min candles)
    });
  }

  /**
   * Set custom candle provider (for backtesting)
   */
  setCandleProvider(provider: (asset: string, count: number) => Promise<Candle[]>): void {
    this.candleProvider = provider;
  }

  async init(): Promise<void> {
    this.log('🚀 UTBot-RSI-15m Strategy starting');
    this.log(`Assets: ${this.assets.join(', ')}`);
    this.log(`Timeframe: 15 minutes`);
    this.log(`UT Bot: ATR(${this.atrPeriod}), Key(${this.keyValue})`);
    this.log(`RSI: Period(${this.rsiPeriod}), OS(${this.rsiOversold}), OB(${this.rsiOverbought})`);
    
    for (const asset of this.assets) {
      this.candles.set(asset, []);
      this.utBotState.set(asset, { signal: 'none', stopPrice: 0 });
      this.lastSignal.set(asset, 'none');
    }
  }

  async tick(): Promise<void> {
    for (const asset of this.assets) {
      try {
        await this.processAsset(asset);
      } catch (error) {
        this.log(`Error processing ${asset}: ${error}`);
      }
    }
  }

  private async processAsset(asset: string): Promise<void> {
    // Fetch latest 15min candle data
    const newCandles = await this.fetch15minCandles(asset);
    if (!newCandles || newCandles.length === 0) return;
    
    // Update candle history
    const history = this.candles.get(asset) || [];
    for (const candle of newCandles) {
      const exists = history.some(c => c.time === candle.time);
      if (!exists) {
        history.push(candle);
      }
    }
    
    // Keep only last N candles
    while (history.length > this.candleLimit) {
      history.shift();
    }
    this.candles.set(asset, history);
    
    // Need enough data for RSI(14) and ATR(5) to stabilize
    const minBars = Math.max(this.rsiPeriod, this.atrPeriod) + 10;
    if (history.length < minBars) {
      return;
    }
    
    // Calculate indicators
    const closes = history.map(c => c.close);
    const highs = history.map(c => c.high);
    const lows = history.map(c => c.low);
    
    const atr = this.calculateATR(highs, lows, closes, this.atrPeriod);
    const rsi = this.calculateRSI(closes, this.rsiPeriod);
    const utSignal = this.calculateUTBot(asset, closes, atr);
    
    const currentPrice = closes[closes.length - 1];
    const currentRSI = rsi[rsi.length - 1];
    const prevState = this.utBotState.get(asset)!;
    const lastSig = this.lastSignal.get(asset)!;
    
    // Log on signal change
    if (utSignal.signal !== prevState.signal && utSignal.signal !== 'none') {
      this.log(`[${asset}] UT Bot: ${utSignal.signal.toUpperCase()} @ $${currentPrice.toFixed(2)}, RSI: ${currentRSI.toFixed(1)}, Stop: $${utSignal.stopPrice.toFixed(2)}, ATR: $${atr[atr.length-1]?.toFixed(2) || '?'}`);
    }
    
    // Check minimum hold time before allowing signal reversal
    const currentCandleTime = history[history.length - 1].time;
    const entryT = this.entryTime.get(asset);
    const candleDurationMs = 15 * 60 * 1000; // 15 min
    const minHoldMs = this.minHoldCandles * candleDurationMs;
    const isReversal = (lastSig === 'buy' && utSignal.signal === 'sell') ||
                       (lastSig === 'sell' && utSignal.signal === 'buy');
    
    if (isReversal && entryT && (currentCandleTime - entryT) < minHoldMs) {
      this.log(`[${asset}] ⏳ HOLD: min hold not met (${((currentCandleTime - entryT) / candleDurationMs).toFixed(1)}/${this.minHoldCandles} candles)`);
      this.utBotState.set(asset, utSignal);
      return;
    }

    // Check for trade conditions - UT Bot + RSI filter
    let idea: TradeIdea | null = null;

    if (utSignal.signal === 'buy' && lastSig !== 'buy') {
      // LONG only when RSI < 35 (oversold)
      if (currentRSI < this.rsiOversold) {
        this.log(`[${asset}] 🎯 ENTRY: BUY signal (RSI: ${currentRSI.toFixed(1)} < ${this.rsiOversold})`);
        idea = this.createTradeIdea(asset, 'long', currentPrice, currentRSI, utSignal.stopPrice);
      } else {
        this.log(`[${asset}] ⏭️ SKIP BUY: RSI ${currentRSI.toFixed(1)} >= ${this.rsiOversold} (not oversold)`);
      }
    } else if (utSignal.signal === 'sell' && lastSig !== 'sell') {
      // SHORT only when RSI > 65 (overbought)
      if (currentRSI > this.rsiOverbought) {
        this.log(`[${asset}] 🎯 ENTRY: SELL signal (RSI: ${currentRSI.toFixed(1)} > ${this.rsiOverbought})`);
        idea = this.createTradeIdea(asset, 'short', currentPrice, currentRSI, utSignal.stopPrice);
      } else {
        this.log(`[${asset}] ⏭️ SKIP SELL: RSI ${currentRSI.toFixed(1)} <= ${this.rsiOverbought} (not overbought)`);
      }
    }
    
    if (idea) {
      this.log(`📊 Trade idea: ${idea.direction.toUpperCase()} ${asset}`);
      // Send to risk for approval
      this.send('risk', 'risk_check', { idea });
      this.entryTime.set(asset, currentCandleTime);
      this.lastSignal.set(asset, utSignal.signal);
    }
    
    this.utBotState.set(asset, utSignal);
  }

  private async fetch15minCandles(asset: string): Promise<Candle[]> {
    // Use custom provider if available (backtest mode)
    if (this.candleProvider) {
      return this.candleProvider(asset, 20);
    }

    try {
      // Use Binance public API for candle data
      const symbol = `${asset}USDT`;
      const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=15m&limit=20`;

      const response = await fetch(url);
      if (!response.ok) return [];

      const data = await response.json();

      return data.map((k: any[]) => ({
        time: k[0],
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
      }));
    } catch {
      return [];
    }
  }

  private calculateATR(highs: number[], lows: number[], closes: number[], period: number): number[] {
    const tr: number[] = [];

    for (let i = 1; i < closes.length; i++) {
      const hl = highs[i] - lows[i];
      const hc = Math.abs(highs[i] - closes[i - 1]);
      const lc = Math.abs(lows[i] - closes[i - 1]);
      tr.push(Math.max(hl, hc, lc));
    }

    const atr: number[] = [];

    // Wilder's smoothing (RMA) - same as TradingView
    // First ATR is SMA of first `period` TR values
    if (tr.length < period) return [];

    let sum = 0;
    for (let i = 0; i < period; i++) {
      sum += tr[i];
    }
    atr.push(sum / period);

    // Subsequent ATR uses Wilder's smoothing: ATR = (prevATR * (period-1) + TR) / period
    for (let i = period; i < tr.length; i++) {
      const newAtr = (atr[atr.length - 1] * (period - 1) + tr[i]) / period;
      atr.push(newAtr);
    }

    return atr;
  }

  private calculateRSI(closes: number[], period: number): number[] {
    const rsi: number[] = [];
    const gains: number[] = [];
    const losses: number[] = [];
    
    for (let i = 1; i < closes.length; i++) {
      const change = closes[i] - closes[i - 1];
      gains.push(change > 0 ? change : 0);
      losses.push(change < 0 ? -change : 0);
    }
    
    let avgGain = gains.slice(0, period).reduce((a, b) => a + b, 0) / period;
    let avgLoss = losses.slice(0, period).reduce((a, b) => a + b, 0) / period;
    
    for (let i = period; i < gains.length; i++) {
      if (i === period) {
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        rsi.push(100 - (100 / (1 + rs)));
      }
      
      avgGain = (avgGain * (period - 1) + gains[i]) / period;
      avgLoss = (avgLoss * (period - 1) + losses[i]) / period;
      
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      rsi.push(100 - (100 / (1 + rs)));
    }
    
    return rsi;
  }

  private calculateUTBot(asset: string, closes: number[], atr: number[]): UTBotState {
    if (atr.length < 2 || closes.length < 2) return { signal: 'none', stopPrice: 0 };

    const currentClose = closes[closes.length - 1];
    const prevClose = closes[closes.length - 2];
    const currentATR = atr[atr.length - 1];
    const nLoss = currentATR * this.keyValue;

    // Get previous state for THIS asset
    const prevState = this.utBotState.get(asset) || { signal: 'none', stopPrice: 0 };
    const prevStop = prevState.stopPrice || currentClose - nLoss;

    // Calculate new trailing stop (matches TradingView Pine Script exactly)
    let xATRTrailingStop: number;

    if (currentClose > prevStop && prevClose > prevStop) {
      // Price trending up - trail stop upward
      xATRTrailingStop = Math.max(prevStop, currentClose - nLoss);
    } else if (currentClose < prevStop && prevClose < prevStop) {
      // Price trending down - trail stop downward
      xATRTrailingStop = Math.min(prevStop, currentClose + nLoss);
    } else if (currentClose > prevStop) {
      // Crossed above - reset stop below price
      xATRTrailingStop = currentClose - nLoss;
    } else {
      // Crossed below - reset stop above price
      xATRTrailingStop = currentClose + nLoss;
    }

    // Detect CROSSOVER (matches TradingView's ta.crossover behavior)
    // Buy: price crosses from below stop to above stop
    // Sell: price crosses from above stop to below stop
    let signal: 'buy' | 'sell' | 'none' = prevState.signal;

    const wasBelow = prevClose <= prevStop;
    const wasAbove = prevClose >= prevStop;
    const isAbove = currentClose > xATRTrailingStop;
    const isBelow = currentClose < xATRTrailingStop;

    if (wasBelow && isAbove) {
      signal = 'buy';  // Crossed UP through the stop
    } else if (wasAbove && isBelow) {
      signal = 'sell'; // Crossed DOWN through the stop
    }
    // Otherwise keep previous signal (no crossover)

    return { signal, stopPrice: xATRTrailingStop };
  }

  private createTradeIdea(
    asset: string,
    direction: 'long' | 'short',
    price: number,
    rsi: number,
    stopPrice: number
  ): TradeIdea {
    return {
      id: randomUUID(),
      timestamp: new Date(),
      source: 'utbot-rsi-15m',
      asset,
      direction,
      confidence: this.calculateConfidence(rsi, direction),
      reasoning: `UTBot-RSI-15m: UT Bot ${direction === 'long' ? 'BUY' : 'SELL'} signal with RSI at ${rsi.toFixed(1)}`,
      timeframe: '15m',
      stopLoss: stopPrice,
      entryPrice: price,
    };
  }

  private calculateConfidence(rsi: number, direction: 'long' | 'short'): number {
    // Higher confidence when RSI is more extreme
    if (direction === 'long') {
      if (rsi < 20) return 80;
      if (rsi < 30) return 65;
      return 50;
    } else {
      if (rsi > 80) return 80;
      if (rsi > 70) return 65;
      return 50;
    }
  }
}
