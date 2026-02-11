'use client';

import { Bot, Brain, Shield, Zap } from 'lucide-react';

interface Agent {
  name: string;
  status: 'running' | 'stopped' | 'error';
  lastAction?: string;
}

interface AgentStatusProps {
  agents: Agent[];
}

const agentConfig: Record<string, { icon: typeof Bot; color: string; role: string }> = {
  'Strategist': { icon: Brain, color: 'var(--purple)', role: 'Signal Generator' },
  'Sentinel': { icon: Shield, color: 'var(--blue)', role: 'Risk Manager' },
  'Executor': { icon: Zap, color: 'var(--green)', role: 'Trade Executor' },
};

export function AgentStatus({ agents }: AgentStatusProps) {
  return (
    <div className="card-premium p-5">
      <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-4 flex items-center gap-2">
        <Bot className="w-4 h-4" />
        Agents
      </h3>

      <div className="space-y-3">
        {agents.map((agent) => {
          const config = agentConfig[agent.name] || { icon: Bot, color: 'hsl(var(--muted-foreground))', role: 'Agent' };
          const Icon = config.icon;
          return (
            <div key={agent.name} className="flex items-center gap-3 p-3 rounded-xl transition-all duration-200" style={{ background: 'var(--surface-subtle)', border: '1px solid var(--surface-card-border)' }}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{
                backgroundColor: `color-mix(in srgb, ${config.color} 15%, transparent)`,
                boxShadow: agent.status === 'running' ? `0 0 12px color-mix(in srgb, ${config.color} 30%, transparent)` : 'none',
              }}>
                <Icon className="w-5 h-5" style={{ color: config.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm" style={{ color: 'hsl(var(--foreground))' }}>{agent.name}</span>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wide">{config.role}</span>
                </div>
                {agent.lastAction && (
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{agent.lastAction}</p>
                )}
              </div>
              <div className={`status-dot ${agent.status}`} title={agent.status} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
