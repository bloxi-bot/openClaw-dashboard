/**
 * Sentinel Agent
 * Monitors news, crypto twitter, and announcements
 * Generates sentiment signals for the Strategist
 */

import { BaseAgent } from './base.js';
import { NewsItem } from '../lib/types.js';

interface SentimentSignal {
  asset: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  strength: number;
  sources: NewsItem[];
  summary: string;
}

// News source adapters
interface NewsSource {
  name: string;
  fetch(): Promise<NewsItem[]>;
}

export class SentinelAgent extends BaseAgent {
  private watchlist: string[];
  private newsCache: NewsItem[] = [];
  private sources: NewsSource[] = [];
  private readonly maxCacheSize = 500;

  private static readonly DEFAULT_WATCHLIST = ['BTC', 'ETH', 'SOL'];

  static parseWatchlist(): string[] {
    const envWatchlist = process.env.WATCHLIST;
    if (envWatchlist) {
      return envWatchlist.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
    }
    return SentinelAgent.DEFAULT_WATCHLIST;
  }

  constructor() {
    super('sentinel', {
      interval: 300000, // Check every 5 minutes
    });
    this.watchlist = SentinelAgent.parseWatchlist();
  }

  async init(): Promise<void> {
    this.log('Initializing news feeds');
    
    // Register message handlers
    this.on('signal', this.handleSignalRequest.bind(this));
    
    // Initialize news sources
    this.sources = [
      new CoinGeckoNewsSource(),
      new CryptoCompareSource(),
      // Add more sources as needed
    ];
    
    // Initial fetch
    await this.fetchAllNews();
    
    this.log(`Monitoring news for: ${this.watchlist.join(', ')}`);
  }

  async tick(): Promise<void> {
    // Fetch latest news
    await this.fetchAllNews();
    
    // Analyze sentiment for each watched asset
    for (const asset of this.watchlist) {
      const signal = this.analyzeAssetSentiment(asset);
      
      if (signal && Math.abs(signal.strength) > 50) {
        // Strong sentiment - notify strategist
        this.send('strategist', 'signal', {
          type: 'sentiment',
          signal,
        });
        
        this.log(`Sentiment: ${asset} ${signal.sentiment} (${signal.strength})`);
      }
    }
  }

  private async fetchAllNews(): Promise<void> {
    for (const source of this.sources) {
      try {
        const news = await source.fetch();
        this.addToCache(news);
      } catch (err) {
        this.log(`Failed to fetch from ${source.name}: ${err}`, 'warn');
      }
    }
  }

  private addToCache(items: NewsItem[]): void {
    // Add new items (deduplicated by id)
    const existingIds = new Set(this.newsCache.map(n => n.id));
    const newItems = items.filter(n => !existingIds.has(n.id));
    
    this.newsCache.push(...newItems);
    
    // Trim old items
    if (this.newsCache.length > this.maxCacheSize) {
      this.newsCache = this.newsCache
        .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
        .slice(0, this.maxCacheSize);
    }
  }

  private analyzeAssetSentiment(asset: string): SentimentSignal | null {
    // Get recent news mentioning this asset (last 24h)
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const relevantNews = this.newsCache.filter(n => 
      n.assets.includes(asset) && 
      n.timestamp.getTime() > cutoff
    );
    
    if (relevantNews.length === 0) return null;
    
    // Calculate weighted sentiment
    let bullishScore = 0;
    let bearishScore = 0;
    
    for (const news of relevantNews) {
      const weight = news.relevance / 100;
      if (news.sentiment === 'bullish') {
        bullishScore += weight;
      } else if (news.sentiment === 'bearish') {
        bearishScore += weight;
      }
    }
    
    const totalScore = bullishScore + bearishScore;
    if (totalScore === 0) return null;
    
    const netScore = ((bullishScore - bearishScore) / totalScore) * 100;
    
    let sentiment: 'bullish' | 'bearish' | 'neutral';
    if (netScore > 20) sentiment = 'bullish';
    else if (netScore < -20) sentiment = 'bearish';
    else sentiment = 'neutral';
    
    return {
      asset,
      sentiment,
      strength: Math.abs(netScore),
      sources: relevantNews.slice(0, 5), // Top 5 most recent
      summary: this.generateSummary(relevantNews),
    };
  }

  private generateSummary(news: NewsItem[]): string {
    if (news.length === 0) return 'No recent news';
    if (news.length === 1) return news[0].title;
    return `${news.length} news items: ${news[0].title}...`;
  }

  private async handleSignalRequest(): Promise<void> {
    const signals: SentimentSignal[] = [];
    
    for (const asset of this.watchlist) {
      const signal = this.analyzeAssetSentiment(asset);
      if (signal) signals.push(signal);
    }
    
    this.send('strategist', 'signal', {
      type: 'sentiment_response',
      signals,
    });
  }

  addToWatchlist(asset: string): void {
    if (!this.watchlist.includes(asset)) {
      this.watchlist.push(asset);
    }
  }
}

// --- News Source Implementations ---

class CoinGeckoNewsSource implements NewsSource {
  name = 'CoinGecko';
  
  async fetch(): Promise<NewsItem[]> {
    try {
      const response = await fetch('https://api.coingecko.com/api/v3/news');
      if (!response.ok) return [];
      
      const data = await response.json() as { data: Array<{ id: string; title: string; description: string; url: string; created_at: number }> };
      
      return (data.data || []).slice(0, 20).map(item => ({
        id: `cg-${item.id}`,
        source: 'CoinGecko',
        title: item.title,
        content: item.description,
        url: item.url,
        sentiment: this.analyzeSentiment(item.title + ' ' + item.description),
        relevance: 50, // Default medium relevance
        assets: this.extractAssets(item.title + ' ' + item.description),
        timestamp: new Date(item.created_at * 1000),
      }));
    } catch {
      return [];
    }
  }
  
  private analyzeSentiment(text: string): 'bullish' | 'bearish' | 'neutral' {
    const lower = text.toLowerCase();
    const bullish = ['surge', 'rally', 'bullish', 'breakout', 'all-time high', 'ath', 'pump', 'moon', 'adoption'];
    const bearish = ['crash', 'dump', 'bearish', 'plunge', 'hack', 'exploit', 'sec', 'lawsuit', 'ban'];
    
    const bullCount = bullish.filter(w => lower.includes(w)).length;
    const bearCount = bearish.filter(w => lower.includes(w)).length;
    
    if (bullCount > bearCount) return 'bullish';
    if (bearCount > bullCount) return 'bearish';
    return 'neutral';
  }
  
  private extractAssets(text: string): string[] {
    const assets: string[] = [];
    const patterns = [
      { pattern: /\bbitcoin\b|\bbtc\b/i, asset: 'BTC' },
      { pattern: /\bethereum\b|\beth\b/i, asset: 'ETH' },
      { pattern: /\bsolana\b|\bsol\b/i, asset: 'SOL' },
      { pattern: /\bdogecoin\b|\bdoge\b/i, asset: 'DOGE' },
      { pattern: /\bripple\b|\bxrp\b/i, asset: 'XRP' },
      { pattern: /\bcardano\b|\bada\b/i, asset: 'ADA' },
      { pattern: /\bavalanche\b|\bavax\b/i, asset: 'AVAX' },
      { pattern: /\bpolygon\b|\bmatic\b/i, asset: 'MATIC' },
      { pattern: /\barbitrum\b|\barb\b/i, asset: 'ARB' },
      { pattern: /\boptimism\b|\bop\b/i, asset: 'OP' },
    ];
    
    for (const { pattern, asset } of patterns) {
      if (pattern.test(text) && !assets.includes(asset)) {
        assets.push(asset);
      }
    }
    
    return assets;
  }
}

class CryptoCompareSource implements NewsSource {
  name = 'CryptoCompare';
  
  async fetch(): Promise<NewsItem[]> {
    try {
      const response = await fetch('https://min-api.cryptocompare.com/data/v2/news/?lang=EN');
      if (!response.ok) return [];
      
      const data = await response.json() as { Data: Array<{ id: string; title: string; body: string; url: string; published_on: number }> };
      
      return (data.Data || []).slice(0, 20).map(item => ({
        id: `cc-${item.id}`,
        source: 'CryptoCompare',
        title: item.title,
        content: item.body?.slice(0, 500),
        url: item.url,
        sentiment: this.analyzeSentiment(item.title + ' ' + (item.body || '')),
        relevance: 50,
        assets: this.extractAssets(item.title + ' ' + (item.body || '')),
        timestamp: new Date(item.published_on * 1000),
      }));
    } catch {
      return [];
    }
  }
  
  private analyzeSentiment(text: string): 'bullish' | 'bearish' | 'neutral' {
    // Same logic as CoinGecko - could extract to shared util
    const lower = text.toLowerCase();
    const bullish = ['surge', 'rally', 'bullish', 'breakout', 'all-time high', 'ath', 'pump', 'moon', 'adoption'];
    const bearish = ['crash', 'dump', 'bearish', 'plunge', 'hack', 'exploit', 'sec', 'lawsuit', 'ban'];
    
    const bullCount = bullish.filter(w => lower.includes(w)).length;
    const bearCount = bearish.filter(w => lower.includes(w)).length;
    
    if (bullCount > bearCount) return 'bullish';
    if (bearCount > bullCount) return 'bearish';
    return 'neutral';
  }
  
  private extractAssets(text: string): string[] {
    const assets: string[] = [];
    const patterns = [
      { pattern: /\bbitcoin\b|\bbtc\b/i, asset: 'BTC' },
      { pattern: /\bethereum\b|\beth\b/i, asset: 'ETH' },
      { pattern: /\bsolana\b|\bsol\b/i, asset: 'SOL' },
    ];
    
    for (const { pattern, asset } of patterns) {
      if (pattern.test(text) && !assets.includes(asset)) {
        assets.push(asset);
      }
    }
    
    return assets;
  }
}
