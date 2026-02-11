'use client';

import { TrendingUp, TrendingDown, DollarSign, Percent, BarChart3 } from 'lucide-react';

interface PortfolioCardProps {
  portfolio: {
    equity: number;
    availableBalance: number;
    totalPnl: number;
    totalPnlPercent: number;
    drawdown: number;
    drawdownPercent: number;
  };
  tradeCount: number;
  winRate: { wins: number; total: number };
}

export function PortfolioCard({ portfolio, tradeCount, winRate }: PortfolioCardProps) {
  const isProfitable = portfolio.totalPnl >= 0;
  const winRatePercent = winRate.total > 0 ? (winRate.wins / winRate.total) * 100 : 0;

  return (
    <div className="card-premium">
      <div className="p-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          {/* Equity */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-muted-foreground">
              <DollarSign className="w-4 h-4" />
              <span className="text-xs uppercase tracking-wide">Equity</span>
            </div>
            <p className="text-3xl font-bold font-tabular" style={{ color: 'hsl(var(--foreground))' }}>
              ${portfolio.equity.toFixed(2)}
            </p>
            <p className="text-xs text-muted-foreground">
              Available: ${portfolio.availableBalance.toFixed(2)}
            </p>
          </div>

          {/* P&L */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-muted-foreground">
              {isProfitable ? <TrendingUp className="w-4 h-4" style={{ color: 'var(--green)' }} /> : <TrendingDown className="w-4 h-4" style={{ color: 'var(--red)' }} />}
              <span className="text-xs uppercase tracking-wide">Session P&L</span>
            </div>
            <p className="text-3xl font-bold font-tabular" style={{ color: isProfitable ? 'var(--green)' : 'var(--red)' }}>
              {isProfitable ? '+' : ''}{portfolio.totalPnlPercent.toFixed(2)}%
            </p>
            <p className="text-xs" style={{ color: isProfitable ? 'var(--green)' : 'var(--red)', opacity: 0.7 }}>
              {isProfitable ? '+' : ''}${portfolio.totalPnl.toFixed(2)}
            </p>
          </div>

          {/* Drawdown */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Percent className="w-4 h-4" />
              <span className="text-xs uppercase tracking-wide">Drawdown</span>
            </div>
            <p className="text-3xl font-bold font-tabular" style={{
              color: portfolio.drawdownPercent > 10 ? 'var(--red)' : portfolio.drawdownPercent > 5 ? 'var(--amber)' : 'hsl(var(--foreground))'
            }}>
              {portfolio.drawdownPercent.toFixed(1)}%
            </p>
            <p className="text-xs text-muted-foreground">Max: ${portfolio.drawdown.toFixed(2)}</p>
          </div>

          {/* Win Rate */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-muted-foreground">
              <BarChart3 className="w-4 h-4" />
              <span className="text-xs uppercase tracking-wide">Win Rate</span>
            </div>
            <p className="text-3xl font-bold font-tabular" style={{ color: winRatePercent >= 50 ? 'var(--green)' : 'var(--amber)' }}>
              {winRatePercent.toFixed(0)}%
            </p>
            <p className="text-xs text-muted-foreground">
              {winRate.wins}W / {winRate.total - winRate.wins}L ({tradeCount} trades)
            </p>
          </div>
        </div>

        {/* Drawdown Gauge */}
        <div className="mt-6 pt-6" style={{ borderTop: '1px solid var(--surface-card-border)' }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-muted-foreground">Drawdown Gauge</span>
            <span className="text-xs font-tabular text-muted-foreground">{portfolio.drawdownPercent.toFixed(1)}% / 20%</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface-subtle)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.min(portfolio.drawdownPercent / 20 * 100, 100)}%`,
                backgroundColor: portfolio.drawdownPercent > 15 ? 'var(--red)' : portfolio.drawdownPercent > 10 ? 'var(--amber)' : 'var(--accent-primary)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
