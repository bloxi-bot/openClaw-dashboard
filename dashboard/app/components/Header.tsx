'use client';

import { Pause, Play, Activity } from 'lucide-react';

interface HeaderProps {
  paused: boolean;
  connected: boolean;
  equity: number;
  pnlPercent: number;
}

export function Header({ paused, connected, equity, pnlPercent }: HeaderProps) {
  return (
    <header className="glass border-b px-6 py-4" style={{ borderColor: 'var(--surface-card-border)' }}>
      <div className="flex items-center justify-between">
        {/* Logo */}
        <div className="flex items-center gap-4">
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--accent-primary)' }}>
            THE DESK
          </h1>
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">
              AI Trading Desk • Lighter.xyz
            </span>
          </div>
        </div>

        {/* Center: Quick Stats */}
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Equity</span>
            <span className="font-tabular text-lg font-bold text-foreground">
              ${equity.toFixed(2)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">P&L</span>
            <span
              className="font-tabular text-lg font-bold"
              style={{ color: pnlPercent >= 0 ? 'var(--green)' : 'var(--red)' }}
            >
              {pnlPercent >= 0 ? '+' : ''}{pnlPercent.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Right: Status */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg" style={{ background: 'var(--surface-subtle)' }}>
            <Activity className="w-4 h-4" style={{ color: connected ? 'var(--green)' : 'var(--red)' }} />
            <span className="text-xs text-muted-foreground">
              {connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>

          {paused ? (
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl" style={{ background: 'rgba(229,77,46,0.15)', border: '1px solid rgba(229,77,46,0.3)' }}>
              <Pause className="w-4 h-4" style={{ color: 'var(--red)' }} />
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--red)' }}>Paused</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-4 py-2 rounded-xl" style={{ background: 'var(--accent-primary-light)', border: '1px solid rgba(70,167,88,0.3)' }}>
              <Play className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--accent-primary)' }}>Active</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
