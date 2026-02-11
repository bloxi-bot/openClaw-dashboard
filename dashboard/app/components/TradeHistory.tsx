'use client';

import { History, TrendingUp, TrendingDown, Clock } from 'lucide-react';
import { formatDistanceToNow } from './utils';

interface Trade {
  id: string;
  asset: string;
  side: 'long' | 'short';
  entryPrice: number;
  exitPrice?: number;
  size: number;
  pnl?: number;
  pnlPercent?: number;
  status: 'open' | 'closed';
  timestamp: string;
}

interface TradeHistoryProps {
  trades: Trade[];
}

export function TradeHistory({ trades }: TradeHistoryProps) {
  const closedTrades = trades.filter(t => t.status === 'closed');

  return (
    <div className="card-premium h-full flex flex-col">
      <div className="p-4" style={{ borderBottom: '1px solid var(--surface-card-border)' }}>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <History className="w-4 h-4" />
          Trade History
          {closedTrades.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'var(--surface-subtle)', color: 'hsl(var(--muted-foreground))' }}>
              {closedTrades.length}
            </span>
          )}
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
        {closedTrades.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: 'var(--surface-subtle)' }}>
              <History className="w-8 h-8 text-muted-foreground" style={{ opacity: 0.4 }} />
            </div>
            <p className="text-sm text-muted-foreground">No closed trades</p>
            <p className="text-xs text-muted-foreground mt-1" style={{ opacity: 0.5 }}>History will appear here</p>
          </div>
        ) : (
          <div className="space-y-2">
            {closedTrades.slice().reverse().slice(0, 20).map((trade) => {
              const isProfitable = (trade.pnl || 0) >= 0;
              const isLong = trade.side === 'long';
              return (
                <div key={trade.id} className="p-3 rounded-xl transition-colors" style={{ background: 'var(--surface-subtle)', border: '1px solid var(--surface-card-border)' }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
                        background: isLong ? 'var(--accent-primary-light)' : 'rgba(229,77,46,0.15)',
                      }}>
                        {isLong ? <TrendingUp className="w-4 h-4" style={{ color: 'var(--green)' }} /> : <TrendingDown className="w-4 h-4" style={{ color: 'var(--red)' }} />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm" style={{ color: 'hsl(var(--foreground))' }}>{trade.asset}</span>
                          <span className="text-[10px] font-bold uppercase" style={{ color: isLong ? 'var(--green)' : 'var(--red)' }}>{trade.side}</span>
                        </div>
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          {formatDistanceToNow(trade.timestamp)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold font-tabular" style={{ color: isProfitable ? 'var(--green)' : 'var(--red)' }}>
                        {isProfitable ? '+' : ''}{(trade.pnlPercent || 0).toFixed(2)}%
                      </p>
                      <p className="text-xs font-tabular" style={{ color: isProfitable ? 'var(--green)' : 'var(--red)', opacity: 0.7 }}>
                        {isProfitable ? '+' : ''}${(trade.pnl || 0).toFixed(2)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
