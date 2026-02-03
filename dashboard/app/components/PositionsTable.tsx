'use client';

interface Position {
  asset: string;
  side: 'long' | 'short';
  size: number;
  entryPrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercent: number;
}

interface PositionsTableProps {
  positions: Position[];
}

export function PositionsTable({ positions }: PositionsTableProps) {
  if (positions.length === 0) {
    return (
      <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
        <h2 className="text-lg font-semibold text-gray-300 mb-4">Open Positions</h2>
        <div className="text-center py-8 text-gray-500">
          No open positions
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
      <h2 className="text-lg font-semibold text-gray-300 mb-4">Open Positions</h2>
      
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="text-left text-sm text-gray-500 border-b border-gray-800">
              <th className="pb-3 font-medium">Asset</th>
              <th className="pb-3 font-medium">Side</th>
              <th className="pb-3 font-medium">Size</th>
              <th className="pb-3 font-medium">Entry</th>
              <th className="pb-3 font-medium">Current</th>
              <th className="pb-3 font-medium text-right">P&L</th>
            </tr>
          </thead>
          <tbody>
            {positions.map((pos, idx) => (
              <tr key={idx} className="border-b border-gray-800/50 hover:bg-gray-800/30">
                <td className="py-4 font-semibold">{pos.asset}</td>
                <td className="py-4">
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    pos.side === 'long' 
                      ? 'bg-green-500/20 text-green-400' 
                      : 'bg-red-500/20 text-red-400'
                  }`}>
                    {pos.side.toUpperCase()}
                  </span>
                </td>
                <td className="py-4 font-mono">{pos.size.toFixed(4)}</td>
                <td className="py-4 font-mono">${pos.entryPrice.toFixed(2)}</td>
                <td className="py-4 font-mono">${pos.currentPrice.toFixed(2)}</td>
                <td className={`py-4 text-right font-mono font-semibold ${
                  pos.pnl >= 0 ? 'text-green-400' : 'text-red-400'
                }`}>
                  {pos.pnl >= 0 ? '+' : ''}${pos.pnl.toFixed(2)}
                  <span className="text-xs ml-1 opacity-75">
                    ({pos.pnlPercent >= 0 ? '+' : ''}{pos.pnlPercent.toFixed(2)}%)
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
