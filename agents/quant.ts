/**
 * Quant Agent
 * Monitors market data, technicals, funding rates, open interest
 * Generates market analysis signals for the Strategist
 */

import { BaseAgent } from './base.js';
import { MarketData, AgentMessage } from '../lib/types.js';
import { getHyperliquidClient } from '../lib/hyperliquid.js';

interface MarketSignal {
  asset: string;
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: number; // 0-100
  factors: string[];
  data: MarketData;
}

export class QuantAgent extends BaseAgent {
  private watchlist: string[] = ['BTC', 'ETH', 'SOL'];
  private marketHistory: Map<string, MarketData[]> = new Map();
  private readonly historyLength = 100; // Keep last 100 data points

  constructor() {
    super('quant', {
      interval: 15000, // Check every 15 seconds (faster for testing)
    });
  }

  async init(): Promise<void> {
    this.log('Initializing market data feeds');
    
    // Register message handlers
    this.on('signal', this.handleSignalRequest.bind(this));
    
    // Initial market fetch
    await this.fetchAllMarkets();
    
    this.log(`Watching: ${this.watchlist.join(', ')}`);
  }

  async tick(): Promise<void> {
    // Fetch latest market data
    await this.fetchAllMarkets();
    
    // Analyze each asset
    for (const asset of this.watchlist) {
      const signal = this.analyzeAsset(asset);
      
      if (signal) {
        // Always send signal to strategist (even if weak)
        this.send('strategist', 'signal', {
          type: 'market_analysis',
          signal,
        });
        
        // Only log strong signals
        if (signal.strength > 20) {
          this.log(`Signal: ${asset} ${signal.signal} (${signal.strength}%)`);
        }
      } else {
        // Log why no signal (for debugging)
        const history = this.marketHistory.get(asset);
        this.log(`${asset}: ${history?.length || 0} data points (need 2+)`);
      }
    }
  }

  private async fetchAllMarkets(): Promise<void> {
    const client = getHyperliquidClient();
    
    for (const asset of this.watchlist) {
      try {
        const data = await client.getMarketData(asset);
        this.addToHistory(asset, data);
      } catch (err) {
        this.log(`Failed to fetch ${asset}: ${err}`, 'warn');
      }
    }
  }

  private addToHistory(asset: string, data: MarketData): void {
    const history = this.marketHistory.get(asset) || [];
    history.push(data);
    
    // Trim to max length
    if (history.length > this.historyLength) {
      history.shift();
    }
    
    this.marketHistory.set(asset, history);
  }

  private analyzeAsset(asset: string): MarketSignal | null {
    const history = this.marketHistory.get(asset);
    if (!history || history.length < 2) return null; // Lowered for faster testing
    
    const latest = history[history.length - 1];
    const factors: string[] = [];
    let score = 50; // Start neutral
    
    // Factor 1: 24h change momentum
    if (latest.change24h > 5) {
      score += 15;
      factors.push(`Strong 24h gain: ${latest.change24h.toFixed(1)}%`);
    } else if (latest.change24h < -5) {
      score -= 15;
      factors.push(`Strong 24h loss: ${latest.change24h.toFixed(1)}%`);
    }
    
    // Factor 2: Funding rate (if available)
    if (latest.fundingRate !== undefined) {
      if (latest.fundingRate > 0.01) {
        score -= 10; // High funding = crowded long
        factors.push(`High funding rate: ${(latest.fundingRate * 100).toFixed(3)}%`);
      } else if (latest.fundingRate < -0.01) {
        score += 10; // Negative funding = crowded short
        factors.push(`Negative funding: ${(latest.fundingRate * 100).toFixed(3)}%`);
      }
    }
    
    // Factor 3: Volume spike
    const avgVolume = this.calculateAverageVolume(history.slice(-24));
    if (latest.volume24h > avgVolume * 1.5) {
      factors.push(`Volume spike: ${((latest.volume24h / avgVolume - 1) * 100).toFixed(0)}% above avg`);
      // Volume confirms direction
      score += latest.change24h > 0 ? 5 : -5;
    }
    
    // Factor 4: Simple trend (price vs recent average)
    const recentPrices = history.slice(-20).map(d => d.price);
    const avgPrice = recentPrices.reduce((a, b) => a + b, 0) / recentPrices.length;
    if (latest.price > avgPrice * 1.02) {
      score += 10;
      factors.push('Price above 20-period average');
    } else if (latest.price < avgPrice * 0.98) {
      score -= 10;
      factors.push('Price below 20-period average');
    }
    
    // Determine signal
    let signal: 'bullish' | 'bearish' | 'neutral';
    if (score >= 60) signal = 'bullish';
    else if (score <= 40) signal = 'bearish';
    else signal = 'neutral';
    
    return {
      asset,
      signal,
      strength: Math.abs(score - 50) * 2, // 0-100 scale
      factors,
      data: latest,
    };
  }

  private calculateAverageVolume(history: MarketData[]): number {
    if (history.length === 0) return 0;
    return history.reduce((sum, d) => sum + d.volume24h, 0) / history.length;
  }

  private async handleSignalRequest(message: AgentMessage): Promise<void> {
    // Strategist requesting current analysis
    const signals: MarketSignal[] = [];
    
    for (const asset of this.watchlist) {
      const signal = this.analyzeAsset(asset);
      if (signal) signals.push(signal);
    }
    
    this.send(message.from, 'signal', {
      type: 'market_analysis_response',
      signals,
    });
  }

  // Public method to add assets to watchlist
  addToWatchlist(asset: string): void {
    if (!this.watchlist.includes(asset)) {
      this.watchlist.push(asset);
      this.log(`Added ${asset} to watchlist`);
    }
  }

  removeFromWatchlist(asset: string): void {
    this.watchlist = this.watchlist.filter(a => a !== asset);
    this.log(`Removed ${asset} from watchlist`);
  }
}
