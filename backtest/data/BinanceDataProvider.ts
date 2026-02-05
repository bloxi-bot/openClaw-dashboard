import { OHLC } from '../types/index.js';

interface BinanceKline {
  0: number;  // Open time
  1: string;  // Open
  2: string;  // High
  3: string;  // Low
  4: string;  // Close
  5: string;  // Volume
  6: number;  // Close time
}

/**
 * BinanceDataProvider - Fetches historical OHLC data from Binance public API
 */
export class BinanceDataProvider {
  private baseUrl = 'https://api.binance.com/api/v3';
  private candleCache: Map<string, OHLC[]>;

  constructor() {
    this.candleCache = new Map();
  }

  /**
   * Load historical candles for multiple assets
   */
  async preloadData(
    assets: string[],
    startDate: Date,
    endDate: Date,
    interval: string
  ): Promise<void> {
    console.log(`Loading historical data for ${assets.length} assets...`);

    for (const asset of assets) {
      const candles = await this.loadCandles(asset, startDate, endDate, interval);
      const cacheKey = this.getCacheKey(asset, interval);
      this.candleCache.set(cacheKey, candles);
      console.log(`  ${asset}: ${candles.length} candles loaded`);
    }

    console.log('Data loading complete\n');
  }

  /**
   * Load candles for a single asset
   */
  async loadCandles(
    asset: string,
    startDate: Date,
    endDate: Date,
    interval: string
  ): Promise<OHLC[]> {
    const symbol = `${asset}USDT`;
    const allCandles: OHLC[] = [];

    let currentStart = startDate.getTime();
    const endTime = endDate.getTime();

    // Binance allows max 1000 candles per request
    const limit = 1000;

    while (currentStart < endTime) {
      const url = `${this.baseUrl}/klines?symbol=${symbol}&interval=${interval}&limit=${limit}&startTime=${currentStart}&endTime=${endTime}`;

      try {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`Binance API error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json() as BinanceKline[];

        if (data.length === 0) break;

        // Convert Binance format to OHLC
        for (const kline of data) {
          allCandles.push({
            timestamp: new Date(kline[0]),
            open: parseFloat(kline[1]),
            high: parseFloat(kline[2]),
            low: parseFloat(kline[3]),
            close: parseFloat(kline[4]),
            volume: parseFloat(kline[5]),
          });
        }

        // Move to next batch
        currentStart = data[data.length - 1][6] + 1;

        // Rate limiting: 100ms delay between requests
        await this.sleep(100);
      } catch (error) {
        console.error(`Error fetching data for ${asset}:`, error);
        throw error;
      }
    }

    return allCandles;
  }

  /**
   * Get candles at specific timestamp for an asset
   */
  getCandleAt(asset: string, timestamp: Date, interval: string): OHLC | null {
    const cacheKey = this.getCacheKey(asset, interval);
    const candles = this.candleCache.get(cacheKey);
    if (!candles) return null;

    // Binary search for timestamp
    const targetTime = timestamp.getTime();
    let left = 0;
    let right = candles.length - 1;

    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      const candleTime = candles[mid].timestamp.getTime();

      if (candleTime === targetTime) {
        return candles[mid];
      } else if (candleTime < targetTime) {
        left = mid + 1;
      } else {
        right = mid - 1;
      }
    }

    // If exact match not found, return closest candle before timestamp
    return right >= 0 ? candles[right] : null;
  }

  /**
   * Get all candles for an asset in chronological order
   */
  getCandles(asset: string, interval: string): OHLC[] {
    const cacheKey = this.getCacheKey(asset, interval);
    return this.candleCache.get(cacheKey) || [];
  }

  /**
   * Get all unique timestamps across all assets
   */
  getAllTimestamps(interval: string): Date[] {
    const timestampSet = new Set<number>();

    for (const [key, candles] of this.candleCache.entries()) {
      if (key.endsWith(`_${interval}`)) {
        for (const candle of candles) {
          timestampSet.add(candle.timestamp.getTime());
        }
      }
    }

    const timestamps = Array.from(timestampSet).sort((a, b) => a - b);
    return timestamps.map(ts => new Date(ts));
  }

  /**
   * Get candles for multiple assets at a specific timestamp
   */
  getCandlesAt(assets: string[], timestamp: Date, interval: string): Map<string, OHLC> {
    const candleMap = new Map<string, OHLC>();

    for (const asset of assets) {
      const candle = this.getCandleAt(asset, timestamp, interval);
      if (candle) {
        candleMap.set(asset, candle);
      }
    }

    return candleMap;
  }

  /**
   * Get N most recent candles before a timestamp
   */
  getCandlesBefore(
    asset: string,
    timestamp: Date,
    count: number,
    interval: string
  ): OHLC[] {
    const cacheKey = this.getCacheKey(asset, interval);
    const candles = this.candleCache.get(cacheKey);
    if (!candles) return [];

    const targetTime = timestamp.getTime();
    let endIndex = candles.length - 1;

    // Find index of last candle before timestamp
    for (let i = candles.length - 1; i >= 0; i--) {
      if (candles[i].timestamp.getTime() <= targetTime) {
        endIndex = i;
        break;
      }
    }

    const startIndex = Math.max(0, endIndex - count + 1);
    return candles.slice(startIndex, endIndex + 1);
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.candleCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { assets: number; totalCandles: number } {
    let totalCandles = 0;
    for (const candles of this.candleCache.values()) {
      totalCandles += candles.length;
    }
    return {
      assets: this.candleCache.size,
      totalCandles,
    };
  }

  private getCacheKey(asset: string, interval: string): string {
    return `${asset}_${interval}`;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
