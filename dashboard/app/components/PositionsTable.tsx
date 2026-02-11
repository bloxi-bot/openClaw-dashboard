'use client';

import { TrendingUp, AlertTriangle } from 'lucide-react';

interface Position {
  asset: string;
  side: 'long' | 'short';
  size: number;
  entryPrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercent: number;
  leverage?: number;
}

interface PositionsTableProps {
  positions: Position[];
}

export function PositionsTable({ positions }: PositionsTableProps) {
  return (
    <div className="card-premium h-full">
      <div className="p-4" style={{ borderBottom: '1px solid var(--surface-card-border)' }}>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <TrendingUp className="w-4 h-4" />
          Open Positions
          {positions.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'var(--accent-primary-light)', color: 'var(--accent-primary)' }}>
              {positions.length}
            </span>
          )}
        </h3>
      </div>

      <div className="p-4">
        {positions.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: 'var(--surface-subtle)' }}>
              <AlertTriangle className="w-8 h-8 text-muted-foreground" style={{ opacity: 0.4 }} />
            </div>
            <p className="text-sm text-muted-foreground">No open positions</p>
            <p className="text-xs text-muted-foreground mt-1" style={{ opacity: 0.5 }}>Waiting for signals...</p>
          </div>
        ) : (
          <div className="space-y-3">
            {positions.map((position, i) => {
              const isProfitable = position.pnl >= 0;
              const isLong = position.side === 'long';
              return (
                <div key={i} className="p-4 rounded-xl transition-colors" style={{ background: 'var(--surface-subtle)', border: '1px solid var(--surface-card-border)' }}>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="px-3 py-1 rounded-lg text-xs font-bold uppercase" style={{
                        background: isLong ? 'var(--accent-primary-light)' : 'rgba(229,77,46,0.15)',
                        color: isLong ? 'var(--green)' : 'var(--red)',
                      }}>
                        {position.side}
                      </div>
                      <span className="text-lg font-bold" style={{ color: 'hsl(var(--foreground))' }}>{position.asset}</span>
                      {position.leverage && <span className="text-xs text-muted-foreground">{position.leverage}x</span>}
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold font-tabular" style={{ color: isProfitable ? 'var(--green)' : 'var(--red)' }}>
                        {isProfitable ? '+' : ''}{position.pnlPercent.toFixed(2)}%
                      </p>
                      <p className="text-xs font-tabular" style={{ color: isProfitable ? 'var(--green)' : 'var(--red)', opacity: 0.7 }}>
                        {isProfitable ? '+' : ''}${position.pnl.toFixed(2)}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4 pt-3" style={{ borderTop: '1px solid var(--surface-card-border)' }}>
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase">Size</span>
                      <p className="text-sm font-tabular" style={{ color: 'hsl(var(--muted-foreground))' }}>${position.size.toFixed(2)}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase">Entry</span>
                      <p className="text-sm font-tabular" style={{ color: 'hsl(var(--muted-foreground))' }}>${position.entryPrice.toFixed(2)}</p>
                    </div>
                    <div>
                      <span className="text-[10px] text-muted-foreground uppercase">Current</span>
                      <p className="text-sm font-tabular" style={{ color: isProfitable ? 'var(--green)' : 'var(--red)' }}>${position.currentPrice.toFixed(2)}</p>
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
