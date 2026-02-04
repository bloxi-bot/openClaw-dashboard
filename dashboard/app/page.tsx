'use client';

import { useState, useMemo } from 'react';
import { MarketTicker } from './components/MarketTicker';
import { PortfolioCard } from './components/PortfolioCard';
import { PositionsTable } from './components/PositionsTable';
import { SignalsPanel } from './components/SignalsPanel';
import { AgentStatus } from './components/AgentStatus';
import { TradeHistory } from './components/TradeHistory';
import { SessionStats } from './components/SessionStats';
import { useDesk } from './hooks/useDesk';

export default function Dashboard() {
  const { status, connected, error } = useDesk();
  const [sessionStart] = useState(() => new Date());

  // Mock data for when API isn't available
  const mockStatus = {
    portfolio: {
      equity: 52.87,
      availableBalance: 44.94,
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

  // Calculate trade stats
  const tradeStats = useMemo(() => {
    const today = new Date().toDateString();
    const todayTrades = displayStatus.trades?.filter(t =>
      new Date(t.timestamp).toDateString() === today
    ) || [];

    const closedTrades = todayTrades.filter(t => t.status === 'closed');
    const wins = closedTrades.filter(t => (t.pnl || 0) > 0).length;

    return {
      count: todayTrades.length,
      winRate: { wins, total: closedTrades.length },
    };
  }, [displayStatus.trades]);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      {/* Market Ticker */}
      <MarketTicker assets={['BTC', 'ETH', 'SOL']} testnet={false} />

      {/* Header */}
      <header className="border-b border-[#1a1a1a] px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-[#00ff88]">
              THE DESK
            </h1>
            <span className="text-[10px] text-[#555] uppercase tracking-wide">
              AI Trading Desk
            </span>
          </div>
          <div className="flex items-center gap-3">
            {/* Trading Status */}
            {displayStatus.paused ? (
              <span className="px-2 py-0.5 bg-[#ff4444]/20 text-[#ff4444] text-[10px] font-semibold uppercase tracking-wide">
                PAUSED
              </span>
            ) : (
              <span className="px-2 py-0.5 bg-[#00ff88]/20 text-[#00ff88] text-[10px] font-semibold uppercase tracking-wide flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-[#00ff88] rounded-full animate-pulse" />
                ACTIVE
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-3 overflow-auto">
        {error && !connected && (
          <div className="mb-3 px-3 py-2 bg-[#ffaa00]/10 border border-[#ffaa00]/30 text-[#ffaa00] text-xs flex items-center gap-2">
            <span>Warning: {error}</span>
            <span className="text-[#ffaa00]/50">• Start agents: npm run dev</span>
          </div>
        )}

        {/* Top Row: Portfolio */}
        <div className="mb-3">
          <PortfolioCard
            portfolio={displayStatus.portfolio}
            tradeCount={tradeStats.count}
            winRate={tradeStats.winRate}
            isTestnet={true}
          />
        </div>

        {/* Middle Row: Agents + Positions */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 mb-3">
          <div className="lg:col-span-1">
            <AgentStatus agents={displayStatus.agents} />
          </div>
          <div className="lg:col-span-3">
            <PositionsTable positions={displayStatus.positions} />
          </div>
        </div>

        {/* Bottom Row: Signals + History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <SignalsPanel signals={displayStatus.signals} />
          <TradeHistory trades={displayStatus.trades} />
        </div>
      </main>

      {/* Session Stats Footer */}
      <SessionStats
        signalCount={displayStatus.signals?.length || 0}
        tradeCount={tradeStats.count}
        connected={connected}
        sessionStart={sessionStart}
      />
    </div>
  );
}
