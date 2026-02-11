'use client';

import { Radio, TrendingUp, TrendingDown, Minus, Clock } from 'lucide-react';
import { formatDistanceToNow } from './utils';

interface Signal {
  id: string;
  source: string;
  asset: string;
  type: 'long' | 'short' | 'close' | 'market';
  message: string;
  timestamp: string;
  confidence?: number;
}

interface SignalsPanelProps {
  signals: Signal[];
}

const signalIcons = { long: TrendingUp, short: TrendingDown, close: Minus, market: Radio };
const signalColorMap = { long: 'var(--green)', short: 'var(--red)', close: 'var(--amber)', market: 'var(--blue)' };

export function SignalsPanel({ signals }: SignalsPanelProps) {
  return (
    <div className="card-premium h-full flex flex-col">
      <div className="p-4" style={{ borderBottom: '1px solid var(--surface-card-border)' }}>
        <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
          <Radio className="w-4 h-4" />
          Signal Feed
          {signals.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: 'rgba(62,99,221,0.15)', color: 'var(--blue)' }}>
              {signals.length}
            </span>
          )}
        </h3>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-4">
        {signals.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4" style={{ background: 'var(--surface-subtle)' }}>
              <Radio className="w-8 h-8 text-muted-foreground" style={{ opacity: 0.4 }} />
            </div>
            <p className="text-sm text-muted-foreground">No signals yet</p>
            <p className="text-xs text-muted-foreground mt-1" style={{ opacity: 0.5 }}>Waiting for strategy...</p>
          </div>
        ) : (
          <div className="space-y-3">
            {signals.slice().reverse().map((signal) => {
              const Icon = signalIcons[signal.type] || Radio;
              const color = signalColorMap[signal.type] || 'hsl(var(--muted-foreground))';
              return (
                <div key={signal.id} className="p-3 rounded-xl transition-colors" style={{ background: 'var(--surface-subtle)', border: '1px solid var(--surface-card-border)' }}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)` }}>
                      <Icon className="w-4 h-4" style={{ color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold uppercase" style={{ color }}>{signal.type}</span>
                        <span className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>{signal.asset}</span>
                        <span className="text-[10px] text-muted-foreground">via {signal.source}</span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{signal.message}</p>
                      {signal.confidence !== undefined && (
                        <div className="mt-2 flex items-center gap-2">
                          <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: 'var(--surface-subtle)' }}>
                            <div className="h-full rounded-full" style={{ width: `${signal.confidence * 100}%`, backgroundColor: color }} />
                          </div>
                          <span className="text-[10px] text-muted-foreground">{(signal.confidence * 100).toFixed(0)}%</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground flex-shrink-0">
                      <Clock className="w-3 h-3" />
                      {formatDistanceToNow(signal.timestamp)}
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
