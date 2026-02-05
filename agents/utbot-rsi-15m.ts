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

  // UT Bot settings
  private readonly atrPeriod = 5;
  private readonly keyValue = 1;

  // RSI settings
  private readonly rsiPeriod = 14;
  private readonly rsiOversold = 35;
  private readonly rsiOverbought = 65;

  // State tracking
  private utBotState: Map<string, UTBotState> = new Map();
  private lastSignal: Map<string, string> = new Map();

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
    
    // Need enough data
    if (history.length < this.rsiPeriod + 5) {
      return;
    }
    
    // Calculate indicators
    const closes = history.map(c => c.close);
    const highs = history.map(c => c.high);
    const lows = history.map(c => c.low);
    
    const atr = this.calculateATR(highs, lows, closes, this.atrPeriod);
    const rsi = this.calculateRSI(closes, this.rsiPeriod);
    const utSignal = this.calculateUTBot(closes, atr);
    
    const currentPrice = closes[closes.length - 1];
    const currentRSI = rsi[rsi.length - 1];
    const prevState = this.utBotState.get(asset)!;
    const lastSig = this.lastSignal.get(asset)!;
    
    // Check for signal change
    if (utSignal.signal !== prevState.signal && utSignal.signal !== 'none') {
      this.log(`[${asset}] UT Bot: ${utSignal.signal.toUpperCase()} @ $${currentPrice.toFixed(2)}, RSI: ${currentRSI.toFixed(1)}`);
      
      // Generate trade idea if conditions met
      let idea: TradeIdea | null = null;
      
      if (utSignal.signal === 'buy' && currentRSI < this.rsiOversold && lastSig !== 'buy') {
        idea = this.createTradeIdea(asset, 'long', currentPrice, currentRSI, utSignal.stopPrice);
      } else if (utSignal.signal === 'sell' && currentRSI > this.rsiOverbought && lastSig !== 'sell') {
        idea = this.createTradeIdea(asset, 'short', currentPrice, currentRSI, utSignal.stopPrice);
      }
      
      if (idea) {
        this.log(`📊 Trade idea: ${idea.direction.toUpperCase()} ${asset}`);

        // Note: addSignal method doesn't exist in BaseAgent, skipping
        // this.addSignal({
        //   source: 'UTBot-RSI-15m',
        //   asset,
        //   type: 'trade_signal',
        //   message: `${idea.direction.toUpperCase()} - RSI: ${currentRSI.toFixed(1)}`,
        // });

        // Send to risk for approval
        this.send('risk', 'risk_check', { idea });
        this.lastSignal.set(asset, utSignal.signal);
      }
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
    let sum = 0;
    
    for (let i = 0; i < tr.length; i++) {
      if (i < period) {
        sum += tr[i];
        atr.push(sum / (i + 1));
      } else {
        const newAtr = (atr[i - 1] * (period - 1) + tr[i]) / period;
        atr.push(newAtr);
      }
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

  private calculateUTBot(closes: number[], atr: number[]): UTBotState {
    if (atr.length < 2) return { signal: 'none', stopPrice: 0 };
    
    const currentClose = closes[closes.length - 1];
    const prevClose = closes[closes.length - 2];
    const currentATR = atr[atr.length - 1];
    
    const atrStop = currentATR * this.keyValue;
    
    // Simple UT Bot logic
    const prevState = this.utBotState.get('BTC') || { signal: 'none', stopPrice: 0 };
    let stopPrice = prevState.stopPrice;
    let signal: 'buy' | 'sell' | 'none' = prevState.signal;
    
    if (signal === 'buy' || signal === 'none') {
      const newStop = currentClose - atrStop;
      stopPrice = Math.max(stopPrice, newStop);
      
      if (currentClose < stopPrice) {
        signal = 'sell';
        stopPrice = currentClose + atrStop;
      } else {
        signal = 'buy';
      }
    } else {
      const newStop = currentClose + atrStop;
      stopPrice = Math.min(stopPrice, newStop);
      
      if (currentClose > stopPrice) {
        signal = 'buy';
        stopPrice = currentClose - atrStop;
      } else {
        signal = 'sell';
      }
    }
    
    return { signal, stopPrice };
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
