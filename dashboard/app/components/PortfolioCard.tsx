'use client';

interface PortfolioProps {
  portfolio: {
    equity: number;
    availableBalance: number;
    totalPnl: number;
    totalPnlPercent: number;
    drawdown: number;
    drawdownPercent: number;
  };
  tradeCount?: number;
  winRate?: { wins: number; total: number };
  isTestnet?: boolean;
}

export function PortfolioCard({
  portfolio,
  tradeCount = 0,
  winRate = { wins: 0, total: 0 },
  isTestnet = true,
}: PortfolioProps) {
  const pnlColor = portfolio.totalPnl >= 0 ? 'text-[#00ff88]' : 'text-[#ff4444]';
  const ddColor = portfolio.drawdownPercent > 10 ? 'text-[#ff4444]' :
                  portfolio.drawdownPercent > 5 ? 'text-[#ffaa00]' : 'text-[#888]';

  const utilization = portfolio.equity > 0
    ? Math.round(((portfolio.equity - portfolio.availableBalance) / portfolio.equity) * 100)
    : 0;

  const winRateStr = winRate.total > 0
    ? `${Math.round((winRate.wins / winRate.total) * 100)}%`
    : '--';

  return (
    <div className="bloomberg-card">
      <div className="bloomberg-card-header flex justify-between items-center">
        <span>PORTFOLIO</span>
        <span className={`text-[10px] px-2 py-0.5 rounded-sm ${
          isTestnet ? 'bg-[#ffaa00]/20 text-[#ffaa00]' : 'bg-[#00ff88]/20 text-[#00ff88]'
        }`}>
          {isTestnet ? 'TESTNET' : 'MAINNET'}
        </span>
      </div>

      <div className="p-3">
        <div className="grid grid-cols-6 gap-4">
          {/* Equity */}
          <div>
            <div className="text-[10px] text-[#555] uppercase tracking-wide mb-1">Equity</div>
            <div className="font-mono-numbers text-lg font-semibold">
              ${portfolio.equity.toFixed(2)}
            </div>
          </div>

          {/* Available */}
          <div>
            <div className="text-[10px] text-[#555] uppercase tracking-wide mb-1">Available</div>
            <div className="font-mono-numbers text-lg font-semibold">
              ${portfolio.availableBalance.toFixed(2)}
            </div>
            <div className="text-[10px] text-[#555]">
              {utilization}% util
            </div>
          </div>

          {/* P&L Today */}
          <div>
            <div className="text-[10px] text-[#555] uppercase tracking-wide mb-1">P&L Today</div>
            <div className={`font-mono-numbers text-lg font-semibold ${pnlColor}`}>
              {portfolio.totalPnl >= 0 ? '+' : ''}${Math.abs(portfolio.totalPnl).toFixed(2)}
            </div>
            <div className={`text-[10px] ${pnlColor}`}>
              {portfolio.totalPnlPercent >= 0 ? '+' : ''}{portfolio.totalPnlPercent.toFixed(1)}%
            </div>
          </div>

          {/* Drawdown */}
          <div>
            <div className="text-[10px] text-[#555] uppercase tracking-wide mb-1">Drawdown</div>
            <div className={`font-mono-numbers text-lg font-semibold ${ddColor}`}>
              {portfolio.drawdownPercent.toFixed(1)}%
            </div>
            {/* Drawdown bar */}
            <div className="h-1 bg-[#1a1a1a] mt-1 rounded-sm overflow-hidden">
              <div
                className={`h-full transition-all ${
                  portfolio.drawdownPercent > 10 ? 'bg-[#ff4444]' :
                  portfolio.drawdownPercent > 5 ? 'bg-[#ffaa00]' : 'bg-[#00ff88]'
                }`}
                style={{ width: `${Math.min(portfolio.drawdownPercent / 20 * 100, 100)}%` }}
              />
            </div>
          </div>

          {/* Win Rate */}
          <div>
            <div className="text-[10px] text-[#555] uppercase tracking-wide mb-1">Win Rate</div>
            <div className="font-mono-numbers text-lg font-semibold">
              {winRateStr}
            </div>
            <div className="text-[10px] text-[#555]">
              {winRate.wins}/{winRate.total}
            </div>
          </div>

          {/* Trades */}
          <div>
            <div className="text-[10px] text-[#555] uppercase tracking-wide mb-1">Trades</div>
            <div className="font-mono-numbers text-lg font-semibold">
              {tradeCount}
            </div>
            <div className="text-[10px] text-[#555]">
              today
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
