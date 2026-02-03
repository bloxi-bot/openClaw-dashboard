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
}

export function PortfolioCard({ portfolio }: PortfolioProps) {
  const pnlColor = portfolio.totalPnl >= 0 ? 'text-green-400' : 'text-red-400';
  const ddColor = portfolio.drawdownPercent > 10 ? 'text-red-400' : portfolio.drawdownPercent > 5 ? 'text-yellow-400' : 'text-gray-400';

  return (
    <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
      <h2 className="text-lg font-semibold text-gray-300 mb-4">Portfolio</h2>
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
        {/* Equity */}
        <div>
          <div className="text-sm text-gray-500 mb-1">Equity</div>
          <div className="text-2xl font-bold">${portfolio.equity.toFixed(2)}</div>
        </div>

        {/* Available */}
        <div>
          <div className="text-sm text-gray-500 mb-1">Available</div>
          <div className="text-2xl font-bold">${portfolio.availableBalance.toFixed(2)}</div>
        </div>

        {/* P&L */}
        <div>
          <div className="text-sm text-gray-500 mb-1">Total P&L</div>
          <div className={`text-2xl font-bold ${pnlColor}`}>
            {portfolio.totalPnl >= 0 ? '+' : ''}{portfolio.totalPnl.toFixed(2)}
            <span className="text-sm ml-1">
              ({portfolio.totalPnlPercent >= 0 ? '+' : ''}{portfolio.totalPnlPercent.toFixed(2)}%)
            </span>
          </div>
        </div>

        {/* Drawdown */}
        <div>
          <div className="text-sm text-gray-500 mb-1">Drawdown</div>
          <div className={`text-2xl font-bold ${ddColor}`}>
            {portfolio.drawdownPercent.toFixed(1)}%
          </div>
          {/* Drawdown bar */}
          <div className="mt-2 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all ${
                portfolio.drawdownPercent > 10 ? 'bg-red-500' : 
                portfolio.drawdownPercent > 5 ? 'bg-yellow-500' : 'bg-green-500'
              }`}
              style={{ width: `${Math.min(portfolio.drawdownPercent / 20 * 100, 100)}%` }}
            />
          </div>
          <div className="text-xs text-gray-600 mt-1">Max: 20%</div>
        </div>
      </div>
    </div>
  );
}
