/**
 * Lighter (zkLighter) API client wrapper
 * Same interface as hyperliquid.ts for easy migration
 */

import { 
  Configuration, 
  AccountApi, 
  OrderApi, 
  TransactionApi,
  SignerClient,
  AccountByEnum,
} from 'zklighter-sdk';
import { ethers } from 'ethers';
import { PortfolioState, Position, MarketData } from './types.js';

export interface LighterConfig {
  privateKey?: string;
  apiKeyPrivateKey?: string;
  apiKeyIndex?: number;
  accountIndex?: number;
  testnet?: boolean;
}

interface MarketInfo {
  marketId: number;
  symbol: string;
  lastPrice: number;
  sizeDecimals: number;
  priceDecimals: number;
  minBaseAmount: number;
}

export class LighterClient {
  private config: Configuration;
  private accountApi: AccountApi;
  private orderApi: OrderApi;
  private txApi: TransactionApi;
  private signerClient: SignerClient | null = null;
  private wallet: ethers.Wallet | null = null;
  private address: string = '';
  private accountIndex: number = 0;
  private apiKeyIndex: number = 0;
  private isTestnet: boolean;
  private initialized: boolean = false;
  private marketCache: Map<string, MarketInfo> = new Map();

  // Circuit breaker state
  private consecutiveFailures: number = 0;
  private circuitOpen: boolean = false;
  private circuitOpenedAt: number = 0;
  private readonly maxFailures = 10;
  private readonly circuitResetMs = 120000;

  private readonly BASE_URL: string;

  constructor(cfg: LighterConfig = {}) {
    this.isTestnet = cfg.testnet ?? false;
    this.BASE_URL = this.isTestnet 
      ? 'https://testnet.zklighter.elliot.ai'
      : 'https://mainnet.zklighter.elliot.ai';

    this.config = new Configuration({ basePath: this.BASE_URL });
    this.accountApi = new AccountApi(this.config);
    this.orderApi = new OrderApi(this.config);
    this.txApi = new TransactionApi(this.config);

    if (cfg.privateKey) {
      this.wallet = new ethers.Wallet(cfg.privateKey);
      this.address = this.wallet.address;
    }

    if (cfg.apiKeyPrivateKey) {
      this.apiKeyIndex = cfg.apiKeyIndex ?? 0;
      this.accountIndex = cfg.accountIndex ?? 0;
      this.signerClient = new SignerClient(
        this.BASE_URL,
        cfg.apiKeyPrivateKey,
        this.apiKeyIndex,
        this.accountIndex
      );
    }
  }

  private async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries = 3,
    baseDelayMs = 1000
  ): Promise<T> {
    if (this.circuitOpen) {
      if (Date.now() - this.circuitOpenedAt > this.circuitResetMs) {
        this.circuitOpen = false;
        this.consecutiveFailures = 0;
      } else {
        throw new Error('Circuit breaker open');
      }
    }

    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const result = await operation();
        this.consecutiveFailures = 0;
        return result;
      } catch (err) {
        lastError = err as Error;
        this.consecutiveFailures++;
        if (this.consecutiveFailures >= this.maxFailures) {
          this.circuitOpen = true;
          this.circuitOpenedAt = Date.now();
          throw new Error('Circuit breaker opened');
        }
        if (attempt < maxRetries) {
          await new Promise(r => setTimeout(r, baseDelayMs * Math.pow(2, attempt)));
        }
      }
    }
    throw lastError;
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) return;

    // Load markets with decimals info
    const { data } = await this.orderApi.orderBooks();
    for (const market of data.order_books || []) {
      // Get detailed specs
      try {
        const { data: details } = await this.orderApi.orderBookDetails(market.market_id);
        const spec = details.order_book_details?.[0];
        this.marketCache.set(market.symbol, {
          marketId: market.market_id,
          symbol: market.symbol,
          lastPrice: spec?.last_trade_price || 0,
          sizeDecimals: spec?.size_decimals || 3,
          priceDecimals: spec?.price_decimals || 2,
          minBaseAmount: parseFloat(spec?.min_base_amount || '0.001'),
        });
      } catch {
        this.marketCache.set(market.symbol, {
          marketId: market.market_id,
          symbol: market.symbol,
          lastPrice: 0,
          sizeDecimals: 3,
          priceDecimals: 2,
          minBaseAmount: 0.001,
        });
      }
    }
    this.initialized = true;
  }

  getAddress(): string { return this.address; }
  getVaultAddress(): string | undefined { return undefined; }
  isTestnetMode(): boolean { return this.isTestnet; }
  canSign(): boolean { return this.signerClient !== null; }

  private toIntegerAmount(decimal: number, decimals: number): number {
    return Math.floor(decimal * Math.pow(10, decimals));
  }

  private toDecimalAmount(integer: number, decimals: number): number {
    return integer / Math.pow(10, decimals);
  }

  async getMarketData(asset: string): Promise<MarketData> {
    await this.ensureInitialized();
    const symbol = asset.replace('-PERP', '');
    const cached = this.marketCache.get(symbol);
    
    if (!cached) {
      return { asset, price: 0, change24h: 0, volume24h: 0, timestamp: new Date() };
    }

    try {
      const { data } = await this.withRetry(() => this.orderApi.orderBookDetails(cached.marketId));
      const details = data.order_book_details?.[0];
      cached.lastPrice = details?.last_trade_price || cached.lastPrice;

      return {
        asset,
        price: details?.last_trade_price || 0,
        change24h: details?.daily_price_change || 0,
        volume24h: details?.daily_quote_token_volume || 0,
        openInterest: details?.open_interest || 0,
        timestamp: new Date(),
      };
    } catch {
      return { asset, price: cached.lastPrice, change24h: 0, volume24h: 0, timestamp: new Date() };
    }
  }

  async getAllMarketData(assets: string[]): Promise<Map<string, MarketData>> {
    const results = new Map<string, MarketData>();
    await Promise.all(assets.map(async (asset) => {
      results.set(asset, await this.getMarketData(asset));
    }));
    return results;
  }

  async getPortfolio(address?: string): Promise<PortfolioState> {
    await this.ensureInitialized();
    try {
      const { data } = await this.withRetry(() =>
        this.accountApi.account(AccountByEnum.Index, this.accountIndex.toString())
      );
      const acct = data.accounts?.[0];
      if (!acct) return this.emptyPortfolio();

      const equity = parseFloat(acct.collateral || '0');
      const positions: Position[] = (acct.positions || [])
        .filter((pos: any) => parseFloat(pos.position) !== 0)
        .map((pos: any) => {
          const size = Math.abs(parseFloat(pos.position));
          const side: 'long' | 'short' = pos.sign >= 0 ? 'long' : 'short';
          const entryPrice = parseFloat(pos.avg_entry_price || '0');
          const pnl = parseFloat(pos.unrealized_pnl || '0');
          return {
            asset: pos.symbol,
            side,
            size,
            entryPrice,
            currentPrice: entryPrice,
            pnl,
            pnlPercent: entryPrice > 0 && size > 0 ? (pnl / (size * entryPrice)) * 100 : 0,
            openedAt: new Date(),
          };
        });

      return {
        equity,
        availableBalance: parseFloat(acct.available_balance || '0'),
        positions,
        totalPnl: positions.reduce((s, p) => s + p.pnl, 0),
        totalPnlPercent: 0,
        drawdown: 0,
        drawdownPercent: 0,
        highWaterMark: equity,
      };
    } catch {
      return this.emptyPortfolio();
    }
  }

  private emptyPortfolio(): PortfolioState {
    return { equity: 0, availableBalance: 0, positions: [], totalPnl: 0, totalPnlPercent: 0, drawdown: 0, drawdownPercent: 0, highWaterMark: 0 };
  }

  async getPositions(): Promise<Position[]> {
    return (await this.getPortfolio()).positions;
  }

  private async getNonce(): Promise<number> {
    const { data } = await this.txApi.nextNonce(this.accountIndex, this.apiKeyIndex);
    return data.nonce;
  }

  async placeMarketOrder(params: {
    asset: string;
    isBuy: boolean;
    size: number;
    reduceOnly?: boolean;
    slippage?: number;
  }): Promise<{ orderId: string; status: string }> {
    await this.ensureInitialized();
    if (!this.signerClient) throw new Error('Signer required');

    const symbol = params.asset.replace('-PERP', '');
    const market = this.marketCache.get(symbol);
    if (!market) throw new Error(`Market ${symbol} not found`);

    const marketData = await this.getMarketData(params.asset);
    const slippage = params.slippage ?? 0.02;
    const priceWithSlippage = params.isBuy 
      ? marketData.price * (1 + slippage) 
      : marketData.price * (1 - slippage);

    const sizeInt = this.toIntegerAmount(params.size, market.sizeDecimals);
    const priceInt = this.toIntegerAmount(priceWithSlippage, market.priceDecimals);
    const nonce = await this.getNonce();

    try {
      const [order, resp, err] = await this.signerClient.create_market_order(
        market.marketId,
        Date.now(),
        sizeInt,
        priceInt,
        !params.isBuy,
        params.reduceOnly || false,
        nonce,
        this.apiKeyIndex
      );

      if (err) {
        console.error('[Lighter] Order error:', err);
        return { orderId: '', status: 'failed' };
      }
      return { orderId: resp?.tx_hash || '', status: 'filled' };
    } catch (err) {
      console.error('[Lighter] Market order failed:', err);
      return { orderId: '', status: 'failed' };
    }
  }

  async placeLimitOrder(params: {
    asset: string;
    isBuy: boolean;
    size: number;
    price: number;
    reduceOnly?: boolean;
    postOnly?: boolean;
  }): Promise<{ orderId: string; status: string }> {
    await this.ensureInitialized();
    if (!this.signerClient) throw new Error('Signer required');

    const symbol = params.asset.replace('-PERP', '');
    const market = this.marketCache.get(symbol);
    if (!market) throw new Error(`Market ${symbol} not found`);

    const sizeInt = this.toIntegerAmount(params.size, market.sizeDecimals);
    const priceInt = this.toIntegerAmount(params.price, market.priceDecimals);
    const nonce = await this.getNonce();
    const tif = params.postOnly ? SignerClient.ORDER_TIME_IN_FORCE_POST_ONLY : SignerClient.ORDER_TIME_IN_FORCE_GOOD_TILL_TIME;

    try {
      const [order, resp, err] = await this.signerClient.create_order(
        market.marketId, Date.now(), sizeInt, priceInt,
        !params.isBuy, SignerClient.ORDER_TYPE_LIMIT, tif,
        params.reduceOnly || false, SignerClient.NIL_TRIGGER_PRICE,
        SignerClient.DEFAULT_28_DAY_ORDER_EXPIRY, nonce, this.apiKeyIndex
      );

      if (err) {
        console.error('[Lighter] Order error:', err);
        return { orderId: '', status: 'failed' };
      }
      return { orderId: resp?.tx_hash || '', status: 'open' };
    } catch (err) {
      console.error('[Lighter] Limit order failed:', err);
      return { orderId: '', status: 'failed' };
    }
  }

  async cancelOrder(orderId: string): Promise<boolean> {
    console.warn('[Lighter] cancelOrder not implemented - use cancelAllOrders');
    return false;
  }

  async cancelAllOrders(): Promise<boolean> {
    if (!this.signerClient) return false;
    try {
      const nonce = await this.getNonce();
      const [, resp, err] = await this.signerClient.cancel_all_orders(
        SignerClient.CANCEL_ALL_TIF_IMMEDIATE, Date.now(), nonce, this.apiKeyIndex
      );
      return !err && !!resp;
    } catch { return false; }
  }

  async closePosition(asset: string): Promise<{ orderId: string; status: string }> {
    const positions = await this.getPositions();
    const pos = positions.find(p => p.asset === asset || p.asset === asset.replace('-PERP', ''));
    if (!pos) return { orderId: '', status: 'no_position' };

    return this.placeMarketOrder({
      asset,
      isBuy: pos.side === 'short',
      size: pos.size,
      reduceOnly: true,
    });
  }

  async close(): Promise<void> {
    if (this.signerClient) await this.signerClient.close();
  }
}

let lighterClient: LighterClient | null = null;

export function getLighterClient(): LighterClient {
  if (!lighterClient) {
    lighterClient = new LighterClient({
      privateKey: process.env.LIGHTER_PRIVATE_KEY,
      apiKeyPrivateKey: process.env.LIGHTER_API_KEY_PRIVATE_KEY,
      apiKeyIndex: parseInt(process.env.LIGHTER_API_KEY_INDEX || '0'),
      accountIndex: parseInt(process.env.LIGHTER_ACCOUNT_INDEX || '0'),
      testnet: process.env.LIGHTER_TESTNET === 'true',
    });
  }
  return lighterClient;
}
