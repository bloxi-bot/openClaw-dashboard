'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

export interface MarketPrice {
  asset: string;
  price: number;
  change24h: number;
  prevPrice: number;
  direction: 'up' | 'down' | 'none';
  timestamp: Date;
}

export function useMarketPrices(assets: string[] = ['BTC', 'ETH', 'SOL'], testnet = false) {
  const [prices, setPrices] = useState<Map<string, MarketPrice>>(new Map());
  const [connected, setConnected] = useState(false);
  const prevPricesRef = useRef<Map<string, number>>(new Map());

  const fetchPrices = useCallback(async () => {
    try {
      const baseUrl = testnet
        ? 'https://api.hyperliquid-testnet.xyz/info'
        : 'https://api.hyperliquid.xyz/info';

      const response = await fetch(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
      });

      const data = await response.json();
      const meta = Array.isArray(data) ? data[0] : data;
      const contexts = Array.isArray(data) ? data[1] : [];

      if (!meta?.universe) return;

      const newPrices = new Map<string, MarketPrice>();

      meta.universe.forEach((asset: { name: string }, idx: number) => {
        const ctx = contexts[idx];
        if (!ctx) return;
        
        const symbol = asset.name.replace('-PERP', '');
        if (!assets.includes(symbol)) return;

        const price = parseFloat(ctx.markPx || '0');
        const prevDayPrice = parseFloat(ctx.prevDayPx || '0');
        const change24h = prevDayPrice > 0 ? ((price - prevDayPrice) / prevDayPrice) * 100 : 0;
        
        const prevPrice = prevPricesRef.current.get(symbol) || price;
        const direction: 'up' | 'down' | 'none' = 
          price > prevPrice ? 'up' : price < prevPrice ? 'down' : 'none';
        
        prevPricesRef.current.set(symbol, price);

        newPrices.set(symbol, { asset: symbol, price, change24h, prevPrice, direction, timestamp: new Date() });
      });

      setPrices(newPrices);
      setConnected(true);
    } catch (err) {
      setConnected(false);
    }
  }, [assets, testnet]);

  useEffect(() => {
    fetchPrices();
    const interval = setInterval(fetchPrices, 2000);
    return () => clearInterval(interval);
  }, [fetchPrices]);

  return { prices, connected };
}
