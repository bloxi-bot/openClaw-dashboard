'use client';

import { useState, useEffect } from 'react';

interface Agent {
  name: string;
  status: 'running' | 'stopped' | 'error';
  lastTick?: string;
  lastActivity?: {
    message: string;
    timestamp: string;
  };
}

interface AgentStatusProps {
  agents: Agent[];
}

// Default activity messages based on agent role
const defaultActivity: Record<string, string> = {
  Sentinel: 'Monitoring news feeds...',
  Quant: 'Analyzing market data...',
  Scout: 'Scanning for opportunities...',
  Strategist: 'Evaluating signals...',
  Risk: 'Checking portfolio health...',
  Executor: 'Waiting for trade signals...',
};

export function AgentStatus({ agents }: AgentStatusProps) {
  const [now, setNow] = useState(new Date());

  // Update "time ago" every second
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTimeAgo = (timestamp?: string) => {
    if (!timestamp) return '--';

    const diff = Math.floor((now.getTime() - new Date(timestamp).getTime()) / 1000);

    if (diff < 0) return 'now';
    if (diff < 5) return 'now';
    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    return `${Math.floor(diff / 3600)}h ago`;
  };

  const runningCount = agents.filter(a => a.status === 'running').length;

  return (
    <div className="bloomberg-card h-full flex flex-col">
      <div className="bloomberg-card-header flex justify-between items-center">
        <span>AGENTS</span>
        <span className={`text-[10px] ${runningCount === agents.length ? 'text-[#00ff88]' : 'text-[#ffaa00]'}`}>
          {runningCount}/{agents.length} Running
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {agents.map((agent) => {
          const activity = agent.lastActivity?.message || defaultActivity[agent.name] || 'Idle';
          const activityTime = agent.lastActivity?.timestamp || agent.lastTick;

          return (
            <div
              key={agent.name}
              className="flex items-center gap-2 px-3 py-2 border-b border-[#1a1a1a] last:border-b-0 hover:bg-[#1a1a1a]/50"
            >
              {/* Status dot */}
              <div className={`status-dot flex-shrink-0 ${agent.status}`} />

              {/* Agent name */}
              <span className="text-xs font-semibold w-20 text-white">
                {agent.name}
              </span>

              {/* Activity message */}
              <span className="flex-1 text-xs text-[#888] truncate">
                {agent.status === 'stopped' ? (
                  <span className="text-[#555]">Stopped</span>
                ) : agent.status === 'error' ? (
                  <span className="text-[#ff4444]">Error</span>
                ) : (
                  activity
                )}
              </span>

              {/* Time ago */}
              <span className="text-[10px] text-[#555] w-12 text-right font-mono-numbers">
                {agent.status === 'running' ? formatTimeAgo(activityTime) : '--'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
