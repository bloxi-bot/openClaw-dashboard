'use client';

import { useEffect, useState } from 'react';
import { Clock, Activity, Radio, BarChart3 } from 'lucide-react';

interface SessionStatsProps {
  signalCount: number;
  tradeCount: number;
  connected: boolean;
  sessionStart: Date;
}

export function SessionStats({ signalCount, tradeCount, connected, sessionStart }: SessionStatsProps) {
  const [uptime, setUptime] = useState('0:00:00');

  useEffect(() => {
    const updateUptime = () => {
      const diff = Date.now() - sessionStart.getTime();
      const hours = Math.floor(diff / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setUptime(`${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    };
    updateUptime();
    const interval = setInterval(updateUptime, 1000);
    return () => clearInterval(interval);
  }, [sessionStart]);

  return (
    <footer className="glass px-6 py-3" style={{ borderTop: '1px solid var(--surface-card-border)' }}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Session</span>
            <span className="font-tabular text-sm" style={{ color: 'hsl(var(--foreground))' }}>{uptime}</span>
          </div>
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Signals</span>
            <span className="font-tabular text-sm" style={{ color: 'hsl(var(--foreground))' }}>{signalCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Trades</span>
            <span className="font-tabular text-sm" style={{ color: 'hsl(var(--foreground))' }}>{tradeCount}</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4" style={{ color: connected ? 'var(--green)' : 'var(--red)' }} />
            <span className="text-xs" style={{ color: connected ? 'var(--green)' : 'var(--red)' }}>
              {connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
          <div className="text-xs text-muted-foreground">The Desk v1.0 • Lighter.xyz</div>
        </div>
      </div>
    </footer>
  );
}
