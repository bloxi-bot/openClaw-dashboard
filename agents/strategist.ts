/**
 * Strategist Agent
 * Synthesizes signals from Sentinel, Quant, and Scout
 * Generates trade ideas and sends to Risk for approval
 */

import { BaseAgent } from './base.js';
import { TradeIdea, AgentMessage } from '../lib/types.js';
import { randomUUID } from 'crypto';
import { getSlackReporter } from '../lib/slack-reporter.js';

interface MarketSignal {
  asset: string;
  signal: 'bullish' | 'bearish' | 'neutral';
  strength: number;
  factors: string[];
}

interface SentimentSignal {
  asset: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  strength: number;
  summary: string;
}

interface OnChainSignal {
  asset: string;
  type: string;
  magnitude: 'low' | 'medium' | 'high';
  description: string;
}

interface FundingSignal {
  type: 'funding_arbitrage';
  asset: string;
  direction: 'long' | 'short';
  fundingRate: number;
  annualizedYield: number;
  confidence: number;
  reason: string;
}

interface SignalBuffer {
  market: Map<string, MarketSignal>;
  sentiment: Map<string, SentimentSignal>;
  onchain: Map<string, OnChainSignal[]>;
  lastUpdate: Map<string, number>;
}

export class StrategistAgent extends BaseAgent {
  private signals: SignalBuffer = {
    market: new Map(),
    sentiment: new Map(),
    onchain: new Map(),
    lastUpdate: new Map(),
  };
  
  private pendingIdeas: Map<string, TradeIdea> = new Map();
  private lastTradeTime: number = 0;
  private readonly tradeCooldown = 30 * 60 * 1000; // 30 min cooldown between trades
  private readonly allowedAssets = ['SOL', 'ETH', 'BTC']; // All 3 majors
  private readonly signalTTL = 15 * 60 * 1000; // 15 min signal validity — let trades breathe
  private readonly minConfidence = 60; // Require >60% confidence — no low-conviction trades

  constructor() {
    super('strategist', {
      interval: 30000, // Evaluate every 30 seconds
    });
  }

  async init(): Promise<void> {
    this.log('Initializing strategy engine');
    
    // Register message handlers for incoming signals
    this.on('signal', this.handleSignal.bind(this));
    
    // Handle risk decisions
    this.on('risk_check', this.handleRiskDecision.bind(this));
    
    this.log('Waiting for signals from Sentinel, Quant, and Scout');
  }

  async tick(): Promise<void> {
    // Cooldown check — don't overtrade
    if (Date.now() - this.lastTradeTime < this.tradeCooldown) {
      return; // Still in cooldown
    }

    // Clean up stale signals
    this.pruneStaleSignals();
    
    // Get unique assets with recent signals, filtered to allowed list
    const assets = this.getActiveAssets().filter(a => this.allowedAssets.includes(a));
    
    for (const asset of assets) {
      const idea = this.evaluateAsset(asset);
      
      if (idea && idea.confidence >= this.minConfidence) {
        this.log(`Trade idea: ${idea.direction.toUpperCase()} ${idea.asset} @ ${idea.confidence}% confidence`);
        
        // Post to Slack
        getSlackReporter().tradeIdea(idea);
        
        // Store pending and send to Risk for approval
        this.pendingIdeas.set(idea.id, idea);
        this.send('risk', 'risk_check', { idea });
      }
    }
  }

  private handleSignal(message: AgentMessage): void {
    const payload = message.payload as { type: string; signal?: unknown; signals?: unknown[] };
    
    switch (payload.type) {
      case 'market_analysis':
        this.updateMarketSignal(payload.signal as MarketSignal);
        break;
        
      case 'market_analysis_response':
        for (const sig of (payload.signals as MarketSignal[]) || []) {
          this.updateMarketSignal(sig);
        }
        break;
        
      case 'sentiment':
        this.updateSentimentSignal(payload.signal as SentimentSignal);
        break;
        
      case 'sentiment_response':
        for (const sig of (payload.signals as SentimentSignal[]) || []) {
          this.updateSentimentSignal(sig);
        }
        break;
        
      case 'onchain':
        this.updateOnChainSignal(payload.signal as OnChainSignal);
        break;
        
      case 'funding_arbitrage':
        this.handleFundingSignal(payload as FundingSignal);
        break;
    }
  }

  /**
   * FUNDING RATE ARBITRAGE
   * High-priority signal when funding is extreme
   * Immediately generates trade idea if confidence is high enough
   */
  private handleFundingSignal(signal: FundingSignal): void {
    this.log(`💰 Funding signal: ${signal.asset} ${signal.direction} @ ${signal.confidence.toFixed(0)}% conf`);
    
    // Filter to allowed assets only
    if (!this.allowedAssets.includes(signal.asset)) {
      this.log(`Skipping funding signal for ${signal.asset} — not in allowed assets`);
      return;
    }

    // Cooldown check
    if (Date.now() - this.lastTradeTime < this.tradeCooldown) {
      this.log(`Skipping funding signal — in cooldown`);
      return;
    }
    
    if (signal.confidence >= this.minConfidence) {
      const idea: TradeIdea = {
        id: randomUUID(),
        timestamp: new Date(),
        source: 'strategist',
        asset: signal.asset,
        direction: signal.direction,
        confidence: signal.confidence,
        reasoning: `FUNDING ARB: ${signal.reason} | Est. APY: ${signal.annualizedYield.toFixed(1)}%`,
        timeframe: '8h', // Hold for at least one funding payment
      };
      
      this.log(`🚀 Funding trade idea: ${idea.direction.toUpperCase()} ${idea.asset} @ ${idea.confidence.toFixed(0)}%`);
      
      // Store and send to Risk
      this.pendingIdeas.set(idea.id, idea);
      this.send('risk', 'risk_check', { idea });
    }
  }

  private updateMarketSignal(signal: MarketSignal): void {
    this.signals.market.set(signal.asset, signal);
    this.signals.lastUpdate.set(`market:${signal.asset}`, Date.now());
  }

  private updateSentimentSignal(signal: SentimentSignal): void {
    this.signals.sentiment.set(signal.asset, signal);
    this.signals.lastUpdate.set(`sentiment:${signal.asset}`, Date.now());
  }

  private updateOnChainSignal(signal: OnChainSignal): void {
    const existing = this.signals.onchain.get(signal.asset) || [];
    existing.push(signal);
    // Keep last 10 signals per asset
    if (existing.length > 10) existing.shift();
    this.signals.onchain.set(signal.asset, existing);
    this.signals.lastUpdate.set(`onchain:${signal.asset}`, Date.now());
  }

  private pruneStaleSignals(): void {
    const now = Date.now();
    
    for (const [key, time] of this.signals.lastUpdate.entries()) {
      if (now - time > this.signalTTL) {
        const [type, asset] = key.split(':');
        
        switch (type) {
          case 'market':
            this.signals.market.delete(asset);
            break;
          case 'sentiment':
            this.signals.sentiment.delete(asset);
            break;
          case 'onchain':
            this.signals.onchain.delete(asset);
            break;
        }
        
        this.signals.lastUpdate.delete(key);
      }
    }
  }

  private getActiveAssets(): string[] {
    const assets = new Set<string>();
    
    for (const asset of this.signals.market.keys()) assets.add(asset);
    for (const asset of this.signals.sentiment.keys()) assets.add(asset);
    for (const asset of this.signals.onchain.keys()) assets.add(asset);
    
    return Array.from(assets);
  }

  private evaluateAsset(asset: string): TradeIdea | null {
    const market = this.signals.market.get(asset);
    const sentiment = this.signals.sentiment.get(asset);
    const onchain = this.signals.onchain.get(asset) || [];
    
    // Need at least market data to make a decision
    if (!market) {
      this.log(`No market data for ${asset} yet`);
      return null;
    }
    
    // Calculate composite score
    let bullScore = 0;
    let bearScore = 0;
    const reasons: string[] = [];
    
    // Market signal (weight: 40%)
    if (market.signal === 'bullish') {
      bullScore += market.strength * 0.4;
      reasons.push(`Market: bullish (${market.strength}%)`);
    } else if (market.signal === 'bearish') {
      bearScore += market.strength * 0.4;
      reasons.push(`Market: bearish (${market.strength}%)`);
    }
    
    // Sentiment signal (weight: 30%)
    if (sentiment) {
      if (sentiment.sentiment === 'bullish') {
        bullScore += sentiment.strength * 0.3;
        reasons.push(`Sentiment: bullish - ${sentiment.summary}`);
      } else if (sentiment.sentiment === 'bearish') {
        bearScore += sentiment.strength * 0.3;
        reasons.push(`Sentiment: bearish - ${sentiment.summary}`);
      }
    }
    
    // On-chain signals (weight: 30%)
    const recentOnChain = onchain.filter(s => 
      Date.now() - (this.signals.lastUpdate.get(`onchain:${asset}`) || 0) < this.signalTTL
    );
    
    for (const signal of recentOnChain) {
      const weight = signal.magnitude === 'high' ? 15 : signal.magnitude === 'medium' ? 10 : 5;
      
      if (signal.type === 'accumulation' || signal.type === 'whale_move') {
        bullScore += weight;
        reasons.push(`On-chain: ${signal.description}`);
      } else if (signal.type === 'distribution') {
        bearScore += weight;
        reasons.push(`On-chain: ${signal.description}`);
      }
    }
    
    // Determine direction and confidence
    const netScore = bullScore - bearScore;
    const totalSignal = bullScore + bearScore;
    
    if (totalSignal < 15) return null; // Require meaningful signal strength
    
    const confidence = Math.min(Math.abs(netScore), 100);
    if (confidence < this.minConfidence) return null;
    
    const direction = netScore > 0 ? 'long' : 'short';
    
    return {
      id: randomUUID(),
      timestamp: new Date(),
      source: 'strategist',
      asset,
      direction,
      confidence,
      reasoning: reasons.join('; '),
      timeframe: '4h-24h', // Default swing trade timeframe
    };
  }

  private handleRiskDecision(message: AgentMessage): void {
    const payload = message.payload as { tradeId: string; approved: boolean; reason: string };
    const idea = this.pendingIdeas.get(payload.tradeId);
    
    if (!idea) return;
    
    if (payload.approved) {
      this.log(`Trade approved: ${idea.direction} ${idea.asset}`);
      this.lastTradeTime = Date.now(); // Start cooldown
      // Forward to executor
      this.send('executor', 'execute', { idea, riskParams: payload });
    } else {
      this.log(`Trade rejected: ${idea.asset} - ${payload.reason}`);
    }
    
    this.pendingIdeas.delete(payload.tradeId);
  }
}
