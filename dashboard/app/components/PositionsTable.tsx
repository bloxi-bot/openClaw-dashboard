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
  return (
    <div className="bloomberg-card h-full flex flex-col">
      <div className="bloomberg-card-header flex justify-between items-center">
        <span>POSITIONS</span>
        <span className="text-[10px] text-[#555]">{positions.length} open</span>
      </div>

      {positions.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[#555] text-sm py-8">
          No open positions
        </div>
      ) : (
        <div className="flex-1 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] text-[#555] uppercase tracking-wide border-b border-[#1a1a1a]">
                <th className="px-3 py-2 font-medium">Asset</th>
                <th className="px-3 py-2 font-medium">Side</th>
                <th className="px-3 py-2 font-medium">Size</th>
                <th className="px-3 py-2 font-medium">Entry</th>
                <th className="px-3 py-2 font-medium">Current</th>
                <th className="px-3 py-2 font-medium text-right">P&L</th>
              </tr>
            </thead>
            <tbody>
              {positions.map((pos, idx) => (
                <tr
                  key={idx}
                  className="border-b border-[#1a1a1a] last:border-b-0 hover:bg-[#1a1a1a]/50"
                >
                  <td className="px-3 py-2 font-semibold">{pos.asset}</td>
                  <td className="px-3 py-2">
                    <span className={`text-[10px] font-semibold uppercase ${
                      pos.side === 'long' ? 'text-[#00ff88]' : 'text-[#ff4444]'
                    }`}>
                      {pos.side}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono-numbers">{pos.size.toFixed(4)}</td>
                  <td className="px-3 py-2 font-mono-numbers">${pos.entryPrice.toFixed(2)}</td>
                  <td className="px-3 py-2 font-mono-numbers">${pos.currentPrice.toFixed(2)}</td>
                  <td className={`px-3 py-2 text-right font-mono-numbers font-semibold ${
                    pos.pnl >= 0 ? 'text-[#00ff88]' : 'text-[#ff4444]'
                  }`}>
                    {pos.pnl >= 0 ? '+' : ''}${pos.pnl.toFixed(2)}
                    <span className="text-[#555] text-[10px] ml-1">
                      {pos.pnlPercent >= 0 ? '+' : ''}{pos.pnlPercent.toFixed(1)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
