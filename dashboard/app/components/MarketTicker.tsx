'use client';

import { useEffect, useState } from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface TickerData {
  symbol: string;
  price: number;
  change24h: number;
}

interface MarketTickerProps {
  assets: string[];
}

export function MarketTicker({ assets }: MarketTickerProps) {
  const [prices, setPrices] = useState<TickerData[]>([]);

  useEffect(() => {
    const fetchPrices = async () => {
      try {
        const symbols = assets.map(a => `${a}USDT`);
        const responses = await Promise.all(
          symbols.map(s =>
            fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${s}`)
              .then(r => r.json())
              .catch(() => null)
          )
        );
        const data: TickerData[] = responses
          .filter(r => r && r.symbol)
          .map(r => ({
            symbol: r.symbol.replace('USDT', ''),
            price: parseFloat(r.lastPrice),
            change24h: parseFloat(r.priceChangePercent),
          }));
        setPrices(data);
      } catch (err) {
        console.error('Failed to fetch prices:', err);
      }
    };
    fetchPrices();
    const interval = setInterval(fetchPrices, 10000);
    return () => clearInterval(interval);
  }, [assets]);

  return (
    <div className="glass px-4 py-2 overflow-x-auto scrollbar-hide" style={{ borderBottom: '1px solid var(--surface-card-border)' }}>
      <div className="flex items-center gap-0 whitespace-nowrap">
        {prices.map((ticker) => {
          const isPositive = ticker.change24h >= 0;
          return (
            <div key={ticker.symbol} className="flex items-center gap-3 px-4 py-1">
              <span className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{ticker.symbol}</span>
              <span className="font-tabular text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                ${ticker.price.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: ticker.price < 10 ? 4 : 2,
                })}
              </span>
              <span className="flex items-center gap-1 font-tabular text-xs" style={{ color: isPositive ? 'var(--green)' : 'var(--red)' }}>
                {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {isPositive ? '+' : ''}{ticker.change24h.toFixed(2)}%
              </span>
            </div>
          );
        })}
        {prices.length === 0 && (
          <div className="text-sm text-muted-foreground animate-pulse">Loading market data...</div>
        )}
      </div>
    </div>
  );
}
