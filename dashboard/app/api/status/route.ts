import { NextResponse } from 'next/server';

// In production, this would connect to the running Desk instance
// For now, return mock data that simulates the system running

export async function GET() {
  // Simulate varying data
  const now = new Date();
  const randomPnl = (Math.random() - 0.5) * 50;
  const randomDrawdown = Math.random() * 5;

  const mockData = {
    portfolio: {
      equity: 1000 + randomPnl,
      availableBalance: 850 + randomPnl * 0.8,
      totalPnl: randomPnl,
      totalPnlPercent: randomPnl / 10,
      drawdown: randomDrawdown * 10,
      drawdownPercent: randomDrawdown,
    },
    positions: randomPnl > 10 ? [
      {
        asset: 'BTC',
        side: 'long' as const,
        size: 0.01,
        entryPrice: 95000,
        currentPrice: 95000 + randomPnl * 100,
        pnl: randomPnl,
        pnlPercent: randomPnl / 95,
      }
    ] : [],
    signals: [
      {
        id: `sig-${Date.now()}-1`,
        source: 'Quant',
        asset: 'BTC',
        type: 'market',
        message: `Price momentum ${randomPnl > 0 ? 'bullish' : 'bearish'} (${(randomPnl * 2).toFixed(1)}% strength)`,
        timestamp: now.toISOString(),
      },
      {
        id: `sig-${Date.now()}-2`,
        source: 'Sentinel',
        asset: 'ETH',
        type: 'sentiment',
        message: 'Crypto Twitter sentiment neutral',
        timestamp: new Date(now.getTime() - 60000).toISOString(),
      },
      {
        id: `sig-${Date.now()}-3`,
        source: 'Scout',
        asset: 'BTC',
        type: 'onchain',
        message: 'Exchange outflow detected (accumulation signal)',
        timestamp: new Date(now.getTime() - 120000).toISOString(),
      },
      {
        id: `sig-${Date.now()}-4`,
        source: 'Strategist',
        asset: 'SOL',
        type: 'idea',
        message: 'Potential long setup forming (confidence: 65%)',
        timestamp: new Date(now.getTime() - 180000).toISOString(),
      },
    ],
    trades: randomPnl > 15 ? [
      {
        id: 'trade-1',
        asset: 'BTC',
        direction: 'long' as const,
        status: 'open' as const,
        entryPrice: 95000,
        size: 0.01,
        pnl: randomPnl,
        timestamp: new Date(now.getTime() - 300000).toISOString(),
      }
    ] : [],
    agents: [
      { name: 'Sentinel', status: 'running' as const, lastTick: now.toISOString() },
      { name: 'Quant', status: 'running' as const, lastTick: now.toISOString() },
      { name: 'Scout', status: 'running' as const, lastTick: new Date(now.getTime() - 30000).toISOString() },
      { name: 'Strategist', status: 'running' as const, lastTick: now.toISOString() },
      { name: 'Risk', status: 'running' as const, lastTick: now.toISOString() },
      { name: 'Executor', status: 'running' as const, lastTick: now.toISOString() },
    ],
    paused: false,
    pauseReason: null,
  };

  return NextResponse.json(mockData);
}
