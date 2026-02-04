'use client';

interface Signal {
  id: string;
  source: string;
  asset: string;
  type: string;
  message: string;
  timestamp: string;
  sentiment?: 'bullish' | 'bearish' | 'neutral';
  confidence?: number;
}

interface SignalsPanelProps {
  signals: Signal[];
}

interface AggregatedSignal {
  asset: string;
  sentiment: 'bullish' | 'bearish' | 'neutral';
  confidence: number;
  latestTime: string;
  sources: string[];
  messages: { source: string; message: string; time: string }[];
}

// Derive sentiment from message content
function deriveSentiment(message: string, type: string): 'bullish' | 'bearish' | 'neutral' {
  const lower = message.toLowerCase() + ' ' + type.toLowerCase();
  if (lower.includes('bullish') || lower.includes('long') || lower.includes('buy') || lower.includes('funding long')) {
    return 'bullish';
  }
  if (lower.includes('bearish') || lower.includes('short') || lower.includes('sell') || lower.includes('funding short')) {
    return 'bearish';
  }
  return 'neutral';
}

// Derive confidence from message content
function deriveConfidence(message: string): number {
  // Look for percentage patterns
  const match = message.match(/(\d+)%/);
  if (match) return parseInt(match[1], 10);

  // Look for strength indicators
  const lower = message.toLowerCase();
  if (lower.includes('strong') || lower.includes('extreme')) return 75;
  if (lower.includes('moderate')) return 50;
  if (lower.includes('weak') || lower.includes('slight')) return 25;

  return 45; // Default moderate confidence
}

export function SignalsPanel({ signals }: SignalsPanelProps) {
  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  };

  // Aggregate signals by asset
  const aggregated: AggregatedSignal[] = [];
  const assetMap = new Map<string, AggregatedSignal>();

  for (const signal of signals) {
    const sentiment = signal.sentiment || deriveSentiment(signal.message, signal.type);
    const confidence = signal.confidence || deriveConfidence(signal.message);

    let agg = assetMap.get(signal.asset);
    if (!agg) {
      agg = {
        asset: signal.asset,
        sentiment,
        confidence,
        latestTime: signal.timestamp,
        sources: [],
        messages: [],
      };
      assetMap.set(signal.asset, agg);
      aggregated.push(agg);
    }

    // Update with latest data
    if (new Date(signal.timestamp) > new Date(agg.latestTime)) {
      agg.latestTime = signal.timestamp;
      agg.sentiment = sentiment;
      agg.confidence = confidence;
    }

    if (!agg.sources.includes(signal.source)) {
      agg.sources.push(signal.source);
    }

    agg.messages.push({
      source: signal.source,
      message: signal.message,
      time: formatTime(signal.timestamp),
    });
  }

  // Sort by confidence (strongest signals first)
  aggregated.sort((a, b) => b.confidence - a.confidence);

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'bullish': return { bar: 'bg-[#00ff88]', text: 'text-[#00ff88]', bg: 'bg-[#00ff88]/10' };
      case 'bearish': return { bar: 'bg-[#ff4444]', text: 'text-[#ff4444]', bg: 'bg-[#ff4444]/10' };
      default: return { bar: 'bg-[#888]', text: 'text-[#888]', bg: 'bg-[#888]/10' };
    }
  };

  return (
    <div className="bloomberg-card h-full flex flex-col">
      <div className="bloomberg-card-header flex justify-between items-center">
        <span>SIGNALS</span>
        <span className="text-[10px] text-[#555]">{signals.length} total</span>
      </div>

      {signals.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-[#555] text-sm">
          Waiting for signals...
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {aggregated.map((agg) => {
            const colors = getSentimentColor(agg.sentiment);
            const latestMsg = agg.messages[0];

            return (
              <div
                key={agg.asset}
                className={`p-2 ${colors.bg} border border-[#1a1a1a] rounded-sm`}
              >
                {/* Header row: Asset, confidence bar, sentiment, time */}
                <div className="flex items-center gap-3 mb-1">
                  <span className="font-semibold text-sm w-10">{agg.asset}</span>

                  {/* Confidence bar */}
                  <div className="flex-1 h-2 bg-[#1a1a1a] rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${colors.bar} transition-all duration-300`}
                      style={{ width: `${agg.confidence}%` }}
                    />
                  </div>

                  <span className={`font-mono-numbers text-xs w-8 text-right ${colors.text}`}>
                    {agg.confidence}%
                  </span>

                  <span className={`text-[10px] font-semibold uppercase tracking-wide w-16 text-right ${colors.text}`}>
                    {agg.sentiment}
                  </span>

                  <span className="text-[10px] text-[#555] w-12 text-right">
                    {formatTime(agg.latestTime)}
                  </span>
                </div>

                {/* Latest message */}
                <div className="text-xs text-[#888] pl-[52px] truncate">
                  <span className="text-[#555]">{latestMsg.source}:</span> {latestMsg.message}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
