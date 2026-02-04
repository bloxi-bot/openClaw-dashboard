'use client';

import { PortfolioCard } from './components/PortfolioCard';
import { PositionsTable } from './components/PositionsTable';
import { SignalsPanel } from './components/SignalsPanel';
import { AgentStatus } from './components/AgentStatus';
import { TradeHistory } from './components/TradeHistory';
import { useDesk } from './hooks/useDesk';

export default function Dashboard() {
  const { status, connected, error } = useDesk();

  // Mock data for when API isn't available
  const mockStatus = {
    portfolio: {
      equity: 1000,
      availableBalance: 850,
      totalPnl: 0,
      totalPnlPercent: 0,
      drawdown: 0,
      drawdownPercent: 0,
    },
    positions: [],
    signals: [
      { id: '1', source: 'Quant', asset: 'BTC', type: 'market', message: 'Awaiting market data...', timestamp: new Date().toISOString() },
    ],
    trades: [],
    agents: [
      { name: 'Sentinel', status: 'stopped' as const },
      { name: 'Quant', status: 'stopped' as const },
      { name: 'Scout', status: 'stopped' as const },
      { name: 'Strategist', status: 'stopped' as const },
      { name: 'Risk', status: 'stopped' as const },
      { name: 'Executor', status: 'stopped' as const },
    ],
    paused: false,
  };

  const displayStatus = status || mockStatus;

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <h1 className="text-2xl font-bold bg-gradient-to-r from-green-400 to-emerald-500 bg-clip-text text-transparent">
              THE DESK
            </h1>
            <span className="text-sm text-gray-500">AI Trading Desk</span>
          </div>
          <div className="flex items-center gap-4">
            {/* Connection Status */}
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-400' : 'bg-yellow-400'} ${connected ? 'animate-pulse' : ''}`} />
              <span className="text-xs text-gray-500">
                {connected ? 'Live' : 'Reconnecting...'}
              </span>
            </div>
            
            {/* Trading Status */}
            {displayStatus.paused ? (
              <span className="px-3 py-1 bg-red-500/20 text-red-400 rounded-full text-sm">
                ⚠️ PAUSED
              </span>
            ) : (
              <span className="px-3 py-1 bg-green-500/20 text-green-400 rounded-full text-sm flex items-center gap-2">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                ACTIVE
              </span>
            )}
            
            <span className={"text-sm px-2 py-1 rounded " + (displayStatus.network === 'mainnet' ? 'bg-green-500/20 text-green-400' : 'bg-gray-800 text-gray-500')}>
              {displayStatus.network === "mainnet" ? "MAINNET" : "Testnet"}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="p-6">
        {error && !connected && !status && (
          <div className="mb-6 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-lg text-yellow-400 flex items-center gap-3">
            <span>⚠️</span>
            <span>{error}</span>
            <span className="text-yellow-500/50 text-sm">• Start the agents: npm run dev</span>
          </div>
        )}

        {/* Top Row: Portfolio + Agents */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="lg:col-span-2">
            <PortfolioCard portfolio={displayStatus.portfolio} />
          </div>
          <div>
            <AgentStatus agents={displayStatus.agents} />
          </div>
        </div>

        {/* Middle Row: Positions */}
        <div className="mb-6">
          <PositionsTable positions={displayStatus.positions} />
        </div>

        {/* Bottom Row: Signals + History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SignalsPanel signals={displayStatus.signals} />
          <TradeHistory trades={displayStatus.trades} />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-800 px-6 py-3 text-center text-xs text-gray-600">
        The Desk v0.1.0 • Hyperliquid {displayStatus.network === "mainnet" ? "Mainnet" : "Testnet"} • Not Financial Advice
      </footer>
    </div>
  );
}
