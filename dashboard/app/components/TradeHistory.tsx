'use client';

interface Trade {
  id: string;
  asset: string;
  direction: 'long' | 'short';
  status: 'open' | 'closed' | 'pending';
  entryPrice?: number;
  size?: number;
  pnl?: number;
  timestamp: string;
}

interface TradeHistoryProps {
  trades: Trade[];
}

export function TradeHistory({ trades }: TradeHistoryProps) {
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  };

  return (
    <div className="bloomberg-card h-full flex flex-col">
      <div className="bloomberg-card-header flex justify-between items-center">
        <span>TRADE HISTORY</span>
        <span className="text-[10px] text-[#555]">{trades.length} trades</span>
      </div>

      {trades.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[#555] text-sm">
          No trades yet
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {trades.map((trade) => (
            <div
              key={trade.id}
              className="flex items-center gap-2 px-2 py-1.5 bg-[#0a0a0a] border border-[#1a1a1a] rounded-sm hover:bg-[#1a1a1a]/50"
            >
              {/* Direction indicator */}
              <div className={`w-0.5 h-6 rounded-full ${
                trade.direction === 'long' ? 'bg-[#00ff88]' : 'bg-[#ff4444]'
              }`} />

              {/* Asset + Direction */}
              <div className="flex items-center gap-2 min-w-[80px]">
                <span className="font-semibold text-xs">{trade.asset}</span>
                <span className={`text-[10px] font-semibold uppercase ${
                  trade.direction === 'long' ? 'text-[#00ff88]' : 'text-[#ff4444]'
                }`}>
                  {trade.direction}
                </span>
              </div>

              {/* Status */}
              <span className={`text-[10px] px-1.5 py-0.5 rounded-sm ${
                trade.status === 'closed' ? 'bg-[#888]/20 text-[#888]' :
                trade.status === 'open' ? 'bg-[#0088ff]/20 text-[#0088ff]' :
                'bg-[#ffaa00]/20 text-[#ffaa00]'
              }`}>
                {trade.status}
              </span>

              {/* Entry + Size */}
              <div className="flex-1 text-[10px] text-[#555] truncate">
                {trade.entryPrice && (
                  <span className="font-mono-numbers">${trade.entryPrice.toFixed(2)}</span>
                )}
                {trade.size && (
                  <span className="font-mono-numbers ml-2">x{trade.size.toFixed(4)}</span>
                )}
              </div>

              {/* P&L */}
              {trade.pnl !== undefined && (
                <span className={`font-mono-numbers text-xs font-semibold ${
                  trade.pnl >= 0 ? 'text-[#00ff88]' : 'text-[#ff4444]'
                }`}>
                  {trade.pnl >= 0 ? '+' : ''}${trade.pnl.toFixed(2)}
                </span>
              )}

              {/* Time */}
              <span className="text-[10px] text-[#555] font-mono-numbers w-12 text-right">
                {formatTime(trade.timestamp)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
