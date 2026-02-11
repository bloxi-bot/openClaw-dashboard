'use client';

import { useState, useMemo } from 'react';
import { MarketTicker } from './components/MarketTicker';
import { Header } from './components/Header';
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
      equity: 440.82,
      availableBalance: 440.82,
      totalPnl: -78.40,
      totalPnlPercent: -16.0,
      drawdown: 78.40,
      drawdownPercent: 16.0,
    },
    positions: [],
    signals: [
      { 
        id: '1', 
        source: 'Strategist', 
        asset: 'SOL', 
        type: 'market' as const, 
        message: 'UTBot RSI-15m: Monitoring for signals...', 
        timestamp: new Date().toISOString() 
      },
    ],
    trades: [],
    agents: [
      { name: 'Strategist', status: 'running' as const, lastAction: 'Analyzing SOL/USD' },
      { name: 'Sentinel', status: 'running' as const, lastAction: 'Monitoring risk limits' },
      { name: 'Executor', status: 'running' as const, lastAction: 'Ready for orders' },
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
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Market Ticker */}
      <MarketTicker assets={['BTC', 'ETH', 'SOL']} />

      {/* Header */}
      <Header
        paused={displayStatus.paused}
        connected={connected}
        equity={displayStatus.portfolio.equity}
        pnlPercent={displayStatus.portfolio.totalPnlPercent}
      />

      {/* Main Content */}
      <main className="flex-1 p-4 overflow-auto">
        {/* Top Row: Portfolio Metrics */}
        <div className="mb-4">
          <PortfolioCard
            portfolio={displayStatus.portfolio}
            tradeCount={tradeStats.count}
            winRate={tradeStats.winRate}
          />
        </div>

        {/* Middle Row: Agents + Positions */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 mb-4">
          <div className="lg:col-span-1">
            <AgentStatus agents={displayStatus.agents} />
          </div>
          <div className="lg:col-span-3">
            <PositionsTable positions={displayStatus.positions} />
          </div>
        </div>

        {/* Bottom Row: Signals + Trade History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
