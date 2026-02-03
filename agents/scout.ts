/**
 * DeFi Scout Agent
 * Monitors on-chain data: whale movements, liquidity, accumulation/distribution
 * Uses free APIs: Arkham-style tracking via public explorers
 */

import { BaseAgent } from './base.js';
import { OnChainSignal } from '../lib/types.js';

interface WalletActivity {
  address: string;
  label?: string;
  asset: string;
  amount: number;
  type: 'inflow' | 'outflow';
  timestamp: Date;
}

interface LiquidityEvent {
  protocol: string;
  asset: string;
  change: number;
  changePercent: number;
  timestamp: Date;
}

export class ScoutAgent extends BaseAgent {
  private watchlist: string[] = ['BTC', 'ETH', 'SOL'];
  private whaleThreshold: Record<string, number> = {
    BTC: 100,      // 100 BTC = whale move
    ETH: 1000,     // 1000 ETH = whale move
    SOL: 10000,    // 10000 SOL = whale move
  };
  private recentSignals: OnChainSignal[] = [];
  private readonly maxSignals = 50;

  constructor() {
    super('scout', {
      interval: 120000, // Check every 2 minutes (rate limit friendly)
    });
  }

  async init(): Promise<void> {
    this.log('Initializing on-chain intelligence');
    
    // Register handlers
    this.on('signal', this.handleSignalRequest.bind(this));
    
    this.log(`Tracking whales for: ${this.watchlist.join(', ')}`);
  }

  async tick(): Promise<void> {
    for (const asset of this.watchlist) {
      // Check whale movements
      const whaleSignals = await this.checkWhaleMovements(asset);
      for (const signal of whaleSignals) {
        this.addSignal(signal);
        this.send('strategist', 'signal', { type: 'onchain', signal });
      }
      
      // Check exchange flows
      const flowSignals = await this.checkExchangeFlows(asset);
      for (const signal of flowSignals) {
        this.addSignal(signal);
        this.send('strategist', 'signal', { type: 'onchain', signal });
      }
    }
  }

  private async checkWhaleMovements(asset: string): Promise<OnChainSignal[]> {
    const signals: OnChainSignal[] = [];
    
    try {
      // Use blockchain.info for BTC whale tracking (free API)
      if (asset === 'BTC') {
        const btcSignals = await this.checkBTCWhales();
        signals.push(...btcSignals);
      }
      
      // Use Etherscan for ETH (free tier)
      if (asset === 'ETH') {
        const ethSignals = await this.checkETHWhales();
        signals.push(...ethSignals);
      }
      
      // Use Solscan for SOL
      if (asset === 'SOL') {
        const solSignals = await this.checkSOLWhales();
        signals.push(...solSignals);
      }
    } catch (err) {
      this.log(`Whale check failed for ${asset}: ${err}`, 'warn');
    }
    
    return signals;
  }

  private async checkBTCWhales(): Promise<OnChainSignal[]> {
    const signals: OnChainSignal[] = [];
    
    try {
      // Check recent large BTC transactions via blockchain.info
      const response = await fetch('https://blockchain.info/unconfirmed-transactions?format=json');
      if (!response.ok) return signals;
      
      const data = await response.json() as { 
        txs: Array<{
          hash: string;
          out: Array<{ value: number; addr?: string }>;
        }> 
      };
      
      const threshold = this.whaleThreshold.BTC * 100000000; // Convert to satoshis
      
      for (const tx of data.txs || []) {
        const totalValue = tx.out.reduce((sum, o) => sum + o.value, 0);
        
        if (totalValue >= threshold) {
          const btcAmount = totalValue / 100000000;
          signals.push({
            id: `btc-whale-${tx.hash.slice(0, 8)}`,
            type: 'whale_move',
            asset: 'BTC',
            description: `Large BTC transfer: ${btcAmount.toFixed(2)} BTC ($${(btcAmount * 95000).toFixed(0)})`,
            magnitude: btcAmount > 500 ? 'high' : btcAmount > 200 ? 'medium' : 'low',
            timestamp: new Date(),
          });
        }
      }
    } catch {
      // Silently fail - API might be rate limited
    }
    
    return signals.slice(0, 3); // Max 3 signals per check
  }

  private async checkETHWhales(): Promise<OnChainSignal[]> {
    const signals: OnChainSignal[] = [];
    
    try {
      // Check Etherscan for large transactions (would need API key for production)
      // For now, use a public endpoint that doesn't require auth
      const response = await fetch('https://api.etherscan.io/api?module=account&action=txlist&address=0x00000000219ab540356cbb839cbe05303d7705fa&startblock=0&endblock=99999999&page=1&offset=10&sort=desc');
      
      if (!response.ok) return signals;
      
      const data = await response.json() as {
        result: Array<{
          hash: string;
          value: string;
          from: string;
          to: string;
        }>;
      };
      
      const threshold = this.whaleThreshold.ETH * 1e18;
      
      for (const tx of data.result || []) {
        const value = parseFloat(tx.value);
        if (value >= threshold) {
          const ethAmount = value / 1e18;
          signals.push({
            id: `eth-whale-${tx.hash.slice(0, 8)}`,
            type: 'whale_move',
            asset: 'ETH',
            description: `Large ETH transfer: ${ethAmount.toFixed(2)} ETH`,
            magnitude: ethAmount > 5000 ? 'high' : ethAmount > 2000 ? 'medium' : 'low',
            timestamp: new Date(),
          });
        }
      }
    } catch {
      // Silently fail
    }
    
    return signals.slice(0, 3);
  }

  private async checkSOLWhales(): Promise<OnChainSignal[]> {
    // Solana whale tracking would go here
    // Using Solscan or Helius API
    return [];
  }

  private async checkExchangeFlows(asset: string): Promise<OnChainSignal[]> {
    const signals: OnChainSignal[] = [];
    
    try {
      // Check CryptoQuant-style exchange flow data
      // Using free alternative: Glassnode-style metrics from CoinGlass
      const response = await fetch(`https://open-api.coinglass.com/public/v2/indicator/exchange_netflow?symbol=${asset}&interval=h1`);
      
      if (!response.ok) return signals;
      
      const data = await response.json() as {
        data: Array<{
          t: number; // timestamp
          v: number; // netflow value
        }>;
      };
      
      // Check recent netflows
      const recentFlows = (data.data || []).slice(-6); // Last 6 hours
      const totalNetflow = recentFlows.reduce((sum, f) => sum + f.v, 0);
      
      if (Math.abs(totalNetflow) > 0) {
        const isOutflow = totalNetflow < 0;
        const magnitude = Math.abs(totalNetflow);
        
        // Large outflows = bullish (coins leaving exchanges)
        // Large inflows = bearish (coins to exchanges, potential sell)
        signals.push({
          id: `flow-${asset}-${Date.now()}`,
          type: isOutflow ? 'accumulation' : 'distribution',
          asset,
          description: isOutflow 
            ? `Exchange outflow: ${magnitude.toFixed(2)} ${asset} leaving exchanges (bullish)`
            : `Exchange inflow: ${magnitude.toFixed(2)} ${asset} entering exchanges (bearish)`,
          magnitude: magnitude > 10000 ? 'high' : magnitude > 5000 ? 'medium' : 'low',
          timestamp: new Date(),
        });
      }
    } catch {
      // API might not be available
    }
    
    return signals;
  }

  private addSignal(signal: OnChainSignal): void {
    // Deduplicate by id
    if (this.recentSignals.some(s => s.id === signal.id)) return;
    
    this.recentSignals.unshift(signal);
    
    if (this.recentSignals.length > this.maxSignals) {
      this.recentSignals.pop();
    }
    
    this.log(`Signal: ${signal.type} ${signal.asset} - ${signal.description}`);
  }

  private async handleSignalRequest(): Promise<void> {
    // Return recent signals
    this.send('strategist', 'signal', {
      type: 'onchain_response',
      signals: this.recentSignals.slice(0, 10),
    });
  }

  addToWatchlist(asset: string, whaleThreshold?: number): void {
    if (!this.watchlist.includes(asset)) {
      this.watchlist.push(asset);
      if (whaleThreshold) {
        this.whaleThreshold[asset] = whaleThreshold;
      }
    }
  }

  // Public getter for dashboard
  getRecentSignals(): OnChainSignal[] {
    return this.recentSignals;
  }
}
