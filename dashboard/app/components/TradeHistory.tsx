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
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  };

  return (
    <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
      <h2 className="text-lg font-semibold text-gray-300 mb-4">Trade History</h2>
      
      {trades.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          No trades yet
        </div>
      ) : (
        <div className="space-y-2 max-h-[300px] overflow-y-auto">
          {trades.map((trade) => (
            <div 
              key={trade.id}
              className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg"
            >
              <div className="flex items-center gap-3">
                <div className={`w-1 h-10 rounded-full ${
                  trade.direction === 'long' ? 'bg-green-500' : 'bg-red-500'
                }`} />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{trade.asset}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded ${
                      trade.direction === 'long' 
                        ? 'bg-green-500/20 text-green-400' 
                        : 'bg-red-500/20 text-red-400'
                    }`}>
                      {trade.direction.toUpperCase()}
                    </span>
                    <span className={`text-xs px-1.5 py-0.5 rounded ${
                      trade.status === 'closed' ? 'bg-gray-500/20 text-gray-400' :
                      trade.status === 'open' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-yellow-500/20 text-yellow-400'
                    }`}>
                      {trade.status}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500">
                    {trade.entryPrice && `Entry: $${trade.entryPrice.toFixed(2)}`}
                    {trade.size && ` • Size: ${trade.size.toFixed(4)}`}
                  </div>
                </div>
              </div>
              <div className="text-right">
                {trade.pnl !== undefined && (
                  <div className={`font-mono font-semibold ${
                    trade.pnl >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {trade.pnl >= 0 ? '+' : ''}${trade.pnl.toFixed(2)}
                  </div>
                )}
                <div className="text-xs text-gray-500">
                  {formatTime(trade.timestamp)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
