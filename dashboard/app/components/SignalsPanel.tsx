'use client';

interface Signal {
  id: string;
  source: string;
  asset: string;
  type: string;
  message: string;
  timestamp: string;
}

interface SignalsPanelProps {
  signals: Signal[];
}

const sourceColors: Record<string, string> = {
  Quant: 'bg-blue-500/20 text-blue-400',
  Sentinel: 'bg-purple-500/20 text-purple-400',
  Scout: 'bg-orange-500/20 text-orange-400',
  Strategist: 'bg-green-500/20 text-green-400',
  Risk: 'bg-red-500/20 text-red-400',
};

export function SignalsPanel({ signals }: SignalsPanelProps) {
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  };

  return (
    <div className="bg-gray-900 rounded-xl p-6 border border-gray-800">
      <h2 className="text-lg font-semibold text-gray-300 mb-4">Recent Signals</h2>
      
      {signals.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          Waiting for signals...
        </div>
      ) : (
        <div className="space-y-3 max-h-[300px] overflow-y-auto">
          {signals.map((signal) => (
            <div 
              key={signal.id}
              className="p-3 bg-gray-800/50 rounded-lg border border-gray-700/50"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                    sourceColors[signal.source] || 'bg-gray-500/20 text-gray-400'
                  }`}>
                    {signal.source}
                  </span>
                  <span className="font-semibold">{signal.asset}</span>
                </div>
                <span className="text-xs text-gray-500">
                  {formatTime(signal.timestamp)}
                </span>
              </div>
              <p className="text-sm text-gray-300">{signal.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
