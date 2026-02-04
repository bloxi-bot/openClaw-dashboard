'use client';

import { useState, useEffect } from 'react';

interface SessionStatsProps {
  signalCount: number;
  tradeCount: number;
  connected: boolean;
  sessionStart?: Date;
}

export function SessionStats({
  signalCount,
  tradeCount,
  connected,
  sessionStart = new Date(),
}: SessionStatsProps) {
  const [uptime, setUptime] = useState('0m');

  useEffect(() => {
    const updateUptime = () => {
      const diff = Math.floor((Date.now() - sessionStart.getTime()) / 1000);

      if (diff < 60) {
        setUptime(`${diff}s`);
      } else if (diff < 3600) {
        const mins = Math.floor(diff / 60);
        const secs = diff % 60;
        setUptime(`${mins}m ${secs}s`);
      } else {
        const hours = Math.floor(diff / 3600);
        const mins = Math.floor((diff % 3600) / 60);
        setUptime(`${hours}h ${mins}m`);
      }
    };

    updateUptime();
    const interval = setInterval(updateUptime, 1000);
    return () => clearInterval(interval);
  }, [sessionStart]);

  return (
    <div className="h-8 bg-[#0a0a0a] border-t border-[#1a1a1a] flex items-center px-4 text-[10px]">
      {/* Session uptime */}
      <div className="flex items-center gap-2 pr-4 border-r border-[#1a1a1a]">
        <span className="text-[#555] uppercase tracking-wide">Session</span>
        <span className="font-mono-numbers text-[#888]">{uptime}</span>
      </div>

      {/* Signal count */}
      <div className="flex items-center gap-2 px-4 border-r border-[#1a1a1a]">
        <span className="text-[#555] uppercase tracking-wide">Signals</span>
        <span className="font-mono-numbers text-[#888]">{signalCount.toLocaleString()}</span>
      </div>

      {/* Trade count */}
      <div className="flex items-center gap-2 px-4 border-r border-[#1a1a1a]">
        <span className="text-[#555] uppercase tracking-wide">Trades</span>
        <span className="font-mono-numbers text-[#888]">{tradeCount}</span>
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Version */}
      <div className="flex items-center gap-2 px-4 border-r border-[#1a1a1a]">
        <span className="text-[#555]">The Desk v0.1</span>
      </div>

      {/* Connection status */}
      <div className="flex items-center gap-2 pl-4">
        <span className="text-[#555] uppercase tracking-wide">WS</span>
        <div className={`w-1.5 h-1.5 rounded-full ${
          connected ? 'bg-[#00ff88]' : 'bg-[#ff4444]'
        }`} />
      </div>
    </div>
  );
}
