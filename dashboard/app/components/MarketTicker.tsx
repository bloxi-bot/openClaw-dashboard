'use client';

import { useMarketPrices } from '../hooks/useMarketPrices';
import { useState, useEffect, useRef } from 'react';

interface MarketTickerProps {
  assets?: string[];
  testnet?: boolean;
}

export function MarketTicker({ assets = ['BTC', 'ETH', 'SOL'], testnet = true }: MarketTickerProps) {
  const { prices, connected } = useMarketPrices(assets, testnet);
  const [clock, setClock] = useState('--:--:--');
  const flashRef = useRef<Map<string, 'up' | 'down' | null>>(new Map());

  // Update clock every second
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }));
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Track price direction for flash animation
  useEffect(() => {
    prices.forEach((price, asset) => {
      if (price.direction !== 'none') {
        flashRef.current.set(asset, price.direction);
        // Clear flash after animation
        setTimeout(() => {
          flashRef.current.set(asset, null);
        }, 500);
      }
    });
  }, [prices]);

  const formatPrice = (price: number) => {
    if (price >= 10000) return price.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    if (price >= 100) return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  };

  const formatChange = (change: number) => {
    const sign = change >= 0 ? '+' : '';
    return `${sign}${change.toFixed(1)}%`;
  };

  return (
    <div className="bg-[#111] border-b border-[#1a1a1a] h-10 flex items-center overflow-hidden">
      {/* Market prices */}
      <div className="flex items-center flex-1">
        {assets.map((asset) => {
          const data = prices.get(asset);
          const flash = flashRef.current.get(asset);
          const isUp = data ? data.change24h >= 0 : true;

          return (
            <div
              key={asset}
              className={`ticker-item h-full flex items-center gap-3 transition-colors ${
                flash === 'up' ? 'animate-flash-green' :
                flash === 'down' ? 'animate-flash-red' : ''
              }`}
            >
              <span className="text-[#888] text-xs font-medium">{asset}</span>
              <span className="font-mono-numbers text-sm font-semibold">
                ${data ? formatPrice(data.price) : '---'}
              </span>
              <span className={`font-mono-numbers text-xs ${
                isUp ? 'text-[#00ff88]' : 'text-[#ff4444]'
              }`}>
                {isUp ? '▲' : '▼'}
                {data ? formatChange(data.change24h) : '-.-%'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Connection status and clock */}
      <div className="flex items-center gap-4 px-4">
        <div className="flex items-center gap-2">
          <div className={`w-1.5 h-1.5 rounded-full ${
            connected ? 'bg-[#00ff88]' : 'bg-[#ff4444]'
          }`} />
          <span className="text-[10px] text-[#555] uppercase tracking-wide">
            {connected ? 'LIVE' : 'OFFLINE'}
          </span>
        </div>
        <div className="font-mono-numbers text-sm text-[#888] tabular-nums">
          {clock}
        </div>
      </div>
    </div>
  );
}
