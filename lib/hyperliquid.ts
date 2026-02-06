/**
 * Hyperliquid API client wrapper
 * Uses the official hyperliquid SDK for reliable signing
 */

import { Hyperliquid } from 'hyperliquid';
import { ethers } from 'ethers';
import { PortfolioState, Position, MarketData } from './types.js';

export interface HyperliquidConfig {
  privateKey?: string;
  testnet?: boolean;
  vaultAddress?: string; // Main wallet address when using API wallet
}

export class HyperliquidClient {
  private sdk: Hyperliquid | null = null;
  private wallet: ethers.Wallet | null = null;
  private address: string = '';
  private vaultAddress: string = ''; // Main wallet when using API wallet
  private isTestnet: boolean;
  private initialized: boolean = false;
  private assetCache: Map<string, { price: number; szDecimals: number }> = new Map();

  // Circuit breaker state
  private consecutiveFailures: number = 0;
  private circuitOpen: boolean = false;
  private circuitOpenedAt: number = 0;
  private readonly maxFailures = 10;
  private readonly circuitResetMs = 120000; // 2 minute cooldown
  
  // Order mutex to prevent nonce collisions
  private orderLock: boolean = false;
  private lastOrderTime: number = 0;
  private readonly minOrderIntervalMs = 500; // Min 500ms between orders

  /**
   * Retry wrapper with exponential backoff
   */
  private async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries = 3,
    baseDelayMs = 1000
  ): Promise<T> {
    // Check circuit breaker
    if (this.circuitOpen) {
      if (Date.now() - this.circuitOpenedAt > this.circuitResetMs) {
        this.circuitOpen = false;
        this.consecutiveFailures = 0;
        console.log('[Hyperliquid] Circuit breaker reset, resuming operations');
      } else {
        throw new Error('Circuit breaker open - API temporarily unavailable');
      }
    }

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await operation();
        this.consecutiveFailures = 0; // Reset on success
        return result;
      } catch (err) {
        lastError = err as Error;
        this.consecutiveFailures++;

        // Open circuit breaker if too many failures
        if (this.consecutiveFailures >= this.maxFailures) {
          this.circuitOpen = true;
          this.circuitOpenedAt = Date.now();
          console.error(`[Hyperliquid] Circuit breaker OPEN after ${this.consecutiveFailures} failures`);
          throw new Error('Circuit breaker opened - too many consecutive failures');
        }

        if (attempt < maxRetries) {
          const delay = baseDelayMs * Math.pow(2, attempt);
          console.warn(`[Hyperliquid] Retry ${attempt + 1}/${maxRetries} after ${delay}ms: ${lastError.message}`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError;
  }

  /**
   * Round size to valid decimals for the asset
   */
  private roundSize(asset: string, size: number): number {
    const cached = this.assetCache.get(asset);
    const decimals = cached?.szDecimals ?? 4; // Default to 4 if not cached
    const multiplier = Math.pow(10, decimals);
    return Math.floor(size * multiplier) / multiplier;
  }

  /**
   * Round price to valid tick size (5 significant figures for most assets)
   */
  private roundPrice(price: number): number {
    // Hyperliquid uses 5 significant figures for prices
    const magnitude = Math.floor(Math.log10(price));
    const multiplier = Math.pow(10, 4 - magnitude);
    return Math.round(price * multiplier) / multiplier;
  }

  /**
   * Acquire order lock and ensure minimum delay between orders
   * This prevents nonce collisions from rapid-fire orders
   */
  private async acquireOrderLock(): Promise<void> {
    // Wait for any pending order to complete
    while (this.orderLock) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    this.orderLock = true;
    
    // Ensure minimum interval between orders
    const timeSinceLastOrder = Date.now() - this.lastOrderTime;
    if (timeSinceLastOrder < this.minOrderIntervalMs) {
      await new Promise(resolve => setTimeout(resolve, this.minOrderIntervalMs - timeSinceLastOrder));
    }
  }

  private releaseOrderLock(): void {
    this.lastOrderTime = Date.now();
    this.orderLock = false;
  }

  constructor(config: HyperliquidConfig = {}) {
    this.isTestnet = config.testnet ?? true;

    if (config.privateKey) {
      this.wallet = new ethers.Wallet(config.privateKey);
      this.address = this.wallet.address;

      // Vault address is the main wallet when using API wallet
      // Falls back to signing wallet address if not specified
      this.vaultAddress = config.vaultAddress || this.address;

      this.sdk = new Hyperliquid({
        privateKey: config.privateKey,
        testnet: this.isTestnet,
        enableWs: false,
      });
    }
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized || !this.sdk) return;
    
    await this.sdk.connect();
    
    // Load meta to populate symbol conversion
    await this.sdk.info.perpetuals.getMeta();
    
    // Setup leverage for main trading assets (required before placing orders)
    // Hyperliquid requires explicit leverage config before trading
    const tradingAssets = ['BTC-PERP', 'ETH-PERP', 'SOL-PERP'];
    for (const asset of tradingAssets) {
      try {
        // Set to max leverage (cross mode) - this enables trading on the asset
        // Using high leverage doesn't increase risk since Risk agent controls position size
        await this.sdk.exchange.updateLeverage(asset, 'cross', 20);
        console.log(`[Hyperliquid] Leverage set for ${asset}`);
      } catch (err) {
        // Ignore errors - leverage might already be set or asset not available
        console.log(`[Hyperliquid] Leverage setup skipped for ${asset}: ${(err as Error).message}`);
      }
    }
    
    this.initialized = true;
  }

  getAddress(): string {
    return this.address;
  }

  getVaultAddress(): string {
    return this.vaultAddress;
  }

  isTestnetMode(): boolean {
    return this.isTestnet;
  }

  canSign(): boolean {
    return this.wallet !== null;
  }

  async getMarketData(asset: string): Promise<MarketData> {
    await this.ensureInitialized();

    if (!this.sdk) {
      throw new Error('SDK not initialized');
    }

    try {
      const metaAndCtxs = await this.withRetry(() =>
        this.sdk!.info.perpetuals.getMetaAndAssetCtxs()
      );
      
      // Normalize asset name - testnet uses "BTC-PERP" format
      const searchName = asset.includes('-PERP') ? asset : `${asset}-PERP`;
      
      // Find asset in meta
      const idx = metaAndCtxs[0].universe.findIndex(u => u.name === searchName);
      if (idx === -1) {
        console.error(`Asset ${searchName} not found in Hyperliquid`);
        return {
          asset,
          price: 0,
          change24h: 0,
          volume24h: 0,
          timestamp: new Date(),
        };
      }
      
      const ctx = metaAndCtxs[1][idx];
      const meta = metaAndCtxs[0].universe[idx];
      
      // Cache for order placement
      this.assetCache.set(asset, {
        price: parseFloat(ctx.markPx),
        szDecimals: meta.szDecimals,
      });
      
      const price = parseFloat(ctx.markPx);
      const prevPrice = parseFloat(ctx.prevDayPx);
      const change24h = prevPrice > 0 ? ((price - prevPrice) / prevPrice) * 100 : 0;
      
      return {
        asset,
        price,
        change24h,
        volume24h: parseFloat(ctx.dayNtlVlm),
        fundingRate: parseFloat(ctx.funding),
        openInterest: parseFloat(ctx.openInterest),
        timestamp: new Date(),
      };
    } catch (err) {
      console.error('Failed to get market data:', err);
      return {
        asset,
        price: 0,
        change24h: 0,
        volume24h: 0,
        timestamp: new Date(),
      };
    }
  }

  async getMarkets(): Promise<string[]> {
    await this.ensureInitialized();
    
    if (!this.sdk) return [];
    
    const meta = await this.sdk.info.perpetuals.getMeta();
    return meta.universe.map((m) => m.name);
  }

  async getPortfolio(address: string): Promise<PortfolioState> {
    await this.ensureInitialized();

    if (!this.sdk) {
      throw new Error('SDK not initialized');
    }

    const state = await this.withRetry(() =>
      this.sdk!.info.perpetuals.getClearinghouseState(address)
    );
    
    const equity = parseFloat(state.marginSummary?.accountValue || '0');
    const marginUsed = parseFloat(state.marginSummary?.totalMarginUsed || '0');
    
    const positions: Position[] = (state.assetPositions || []).map(ap => {
      const pos = ap.position;
      const size = parseFloat(pos.szi);
      const entryPrice = parseFloat(pos.entryPx);
      const pnl = parseFloat(pos.unrealizedPnl);
      const positionValue = parseFloat(pos.positionValue);
      const side: 'long' | 'short' = size >= 0 ? 'long' : 'short';
      
      return {
        asset: pos.coin,
        side,
        size: Math.abs(size),
        entryPrice,
        currentPrice: positionValue / Math.abs(size) || entryPrice,
        pnl,
        pnlPercent: entryPrice > 0 ? (pnl / (Math.abs(size) * entryPrice)) * 100 : 0,
        openedAt: new Date(),
      };
    }).filter(p => p.size > 0);
    
    const totalPnl = positions.reduce((sum, p) => sum + p.pnl, 0);
    
    return {
      equity,
      availableBalance: equity - marginUsed,
      positions,
      totalPnl,
      totalPnlPercent: equity > 0 ? (totalPnl / equity) * 100 : 0,
      drawdown: 0,
      drawdownPercent: 0,
      highWaterMark: equity,
    };
  }

  async getPositions(address: string): Promise<Position[]> {
    const portfolio = await this.getPortfolio(address);
    return portfolio.positions;
  }

  /**
   * Place a market order (IOC limit order at slippage price)
   */
  async placeMarketOrder(params: {
    asset: string;
    isBuy: boolean;
    size: number;
    reduceOnly?: boolean;
    slippage?: number;
  }): Promise<{ orderId: string; status: string }> {
    await this.ensureInitialized();
    
    if (!this.sdk || !this.wallet) {
      throw new Error('Wallet required for trading');
    }

    // Acquire lock to prevent nonce collisions
    await this.acquireOrderLock();
    
    try {
      // Get current price for slippage calculation
      const marketData = await this.getMarketData(params.asset);
      const slippage = params.slippage ?? 0.05;
      const slippagePrice = params.isBuy 
        ? marketData.price * (1 + slippage)
        : marketData.price * (1 - slippage);

      // SDK uses ASSET-PERP format
      const coin = `${params.asset}-PERP`;
      
      // Round size and price to valid precision
      const roundedSize = this.roundSize(params.asset, params.size);
      const roundedPrice = this.roundPrice(slippagePrice);
      
      const orderParams: any = {
      coin,
      is_buy: params.isBuy,
      sz: roundedSize,
      limit_px: roundedPrice,
      order_type: { limit: { tif: 'Ioc' } },
      reduce_only: params.reduceOnly || false,
    };

    // Add vault address if trading on behalf of main wallet
    if (this.vaultAddress && this.vaultAddress !== this.address) {
      orderParams.vaultAddress = this.vaultAddress;
    }

      const result = await this.withRetry(() =>
        this.sdk!.exchange.placeOrder(orderParams)
      );

      return this.parseOrderResponse(result);
    } finally {
      this.releaseOrderLock();
    }
  }

  /**
   * Place a limit order
   */
  async placeLimitOrder(params: {
    asset: string;
    isBuy: boolean;
    size: number;
    price: number;
    reduceOnly?: boolean;
    postOnly?: boolean;
  }): Promise<{ orderId: string; status: string }> {
    await this.ensureInitialized();
    
    if (!this.sdk || !this.wallet) {
      throw new Error('Wallet required for trading');
    }

    // Acquire lock to prevent nonce collisions
    await this.acquireOrderLock();
    
    try {
      // SDK uses ASSET-PERP format
      const coin = `${params.asset}-PERP`;
      
      // Round size and price to valid precision
      const roundedSize = this.roundSize(params.asset, params.size);
      const roundedPrice = this.roundPrice(params.price);
      
      const orderParams: any = {
      coin,
      is_buy: params.isBuy,
      sz: roundedSize,
      limit_px: roundedPrice,
      order_type: { limit: { tif: params.postOnly ? 'Alo' : 'Gtc' } },
      reduce_only: params.reduceOnly || false,
    };

    // Add vault address if trading on behalf of main wallet
    if (this.vaultAddress && this.vaultAddress !== this.address) {
      orderParams.vaultAddress = this.vaultAddress;
    }

      const result = await this.withRetry(() =>
        this.sdk!.exchange.placeOrder(orderParams)
      );

      return this.parseOrderResponse(result);
    } finally {
      this.releaseOrderLock();
    }
  }

  async cancelOrder(asset: string, orderId: number): Promise<void> {
    await this.ensureInitialized();
    
    if (!this.sdk || !this.wallet) {
      throw new Error('Wallet required for trading');
    }

    const coin = `${asset}-PERP`;
    
    await this.sdk.exchange.cancelOrder({
      coin,
      o: orderId,
    });
  }

  async cancelAllOrders(asset?: string): Promise<void> {
    await this.ensureInitialized();
    
    if (!this.sdk || !this.wallet) {
      throw new Error('Wallet required for trading');
    }

    // Get all open orders (use vault address to query main wallet's orders)
    const openOrders = await this.sdk.info.getUserOpenOrders(this.vaultAddress || this.address);
    
    // Filter by asset if specified
    const ordersToCancel = asset 
      ? openOrders.filter(o => o.coin === `${asset}-PERP`)
      : openOrders;
    
    // Cancel each order
    for (const order of ordersToCancel) {
      await this.sdk.exchange.cancelOrder({
        coin: order.coin,
        o: order.oid,
      });
    }
  }

  private parseOrderResponse(response: any): { orderId: string; status: string } {
    const status = response.response?.data?.statuses?.[0];
    const oid = status?.resting?.oid || status?.filled?.oid;
    const error = status?.error;
    
    if (error) {
      console.error(`[Lighter] Order error: ${error}`);
      return { orderId: '', status: `failed` };
    }
    
    // Determine actual order status
    let orderStatus = 'ok';
    if (status?.filled) {
      orderStatus = 'ok'; // Filled immediately
    } else if (status?.resting) {
      orderStatus = 'ok'; // Resting in book (limit order placed successfully)
    } else if (response.status === 'ok') {
      orderStatus = 'ok';
    }
    
    return {
      orderId: oid?.toString() || '',
      status: orderStatus,
    };
  }

  // Cache for market data to reduce API calls
  private metaAndCtxsCache: [any, any] | null = null;
  private cacheTimestamp: number = 0;
  private readonly cacheTtlMs = 10000; // 10 second cache

  async getAllMarketData(assets: string[]): Promise<Map<string, MarketData>> {
    await this.ensureInitialized();
    
    if (!this.sdk) {
      throw new Error('SDK not initialized');
    }

    // Use cached data if fresh
    const now = Date.now();
    if (!this.metaAndCtxsCache || now - this.cacheTimestamp > this.cacheTtlMs) {
      this.metaAndCtxsCache = await this.withRetry(() =>
        this.sdk!.info.perpetuals.getMetaAndAssetCtxs()
      );
      this.cacheTimestamp = now;
    }
    
    const metaAndCtxs = this.metaAndCtxsCache;
    const results = new Map<string, MarketData>();
    
    for (const asset of assets) {
      const searchName = asset.includes('-PERP') ? asset : `${asset}-PERP`;
      const idx = metaAndCtxs[0].universe.findIndex((u: any) => u.name === searchName);
      
      if (idx === -1) {
        continue;
      }
      
      const ctx = metaAndCtxs[1][idx];
      const currentPrice = parseFloat(ctx.markPx);
      const prevDayPrice = parseFloat(ctx.prevDayPx);
      const change24h = prevDayPrice > 0 ? ((currentPrice - prevDayPrice) / prevDayPrice) * 100 : 0;
      
      results.set(asset, {
        asset,
        price: currentPrice,
        change24h,
        volume24h: parseFloat(ctx.dayNtlVlm || '0'),
        fundingRate: parseFloat(ctx.funding || '0'),
        openInterest: parseFloat(ctx.openInterest || '0'),
        timestamp: new Date(),
      });
    }
    
    return results;
  }
}

// Singleton instance
let client: HyperliquidClient | null = null;

export function getHyperliquidClient(config?: HyperliquidConfig): HyperliquidClient {
  if (!client || config) {
    client = new HyperliquidClient(config);
  }
  return client;
}

