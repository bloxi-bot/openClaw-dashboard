'use client';

interface Agent {
  name: string;
  status: 'running' | 'stopped' | 'error';
  lastTick?: string;
}

interface AgentStatusProps {
  agents: Agent[];
}

const agentIcons: Record<string, string> = {
  Sentinel: '👁️',
  Quant: '📊',
  Scout: '🔍',
  Strategist: '🧠',
  Risk: '🛡️',
  Executor: '⚡',
};

const statusColors: Record<string, string> = {
  running: 'bg-green-500',
  stopped: 'bg-gray-500',
  error: 'bg-red-500',
};

export function AgentStatus({ agents }: AgentStatusProps) {
  return (
    <div className="bg-gray-900 rounded-xl p-6 border border-gray-800 h-full">
      <h2 className="text-lg font-semibold text-gray-300 mb-4">Agents</h2>
      
      <div className="space-y-3">
        {agents.map((agent) => (
          <div 
            key={agent.name}
            className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg"
          >
            <div className="flex items-center gap-3">
              <span className="text-xl">{agentIcons[agent.name] || '🤖'}</span>
              <div>
                <div className="font-medium">{agent.name}</div>
                {agent.lastTick && (
                  <div className="text-xs text-gray-500">
                    Last tick: {new Date(agent.lastTick).toLocaleTimeString()}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${statusColors[agent.status]} ${
                agent.status === 'running' ? 'animate-pulse' : ''
              }`} />
              <span className={`text-xs ${
                agent.status === 'running' ? 'text-green-400' :
                agent.status === 'error' ? 'text-red-400' : 'text-gray-400'
              }`}>
                {agent.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
