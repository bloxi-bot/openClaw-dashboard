# The Desk - Architecture Documentation

> AI Crypto Trading Desk — Autonomous trading on Lighter.xyz

**Last Updated:** 2026-02-08  
**Version:** 1.0.0  
**Status:** 🟢 Live Trading Active

---

## Table of Contents

1. [Overview](#overview)
2. [System Architecture](#system-architecture)
3. [Agent System](#agent-system)
4. [Trading Strategy](#trading-strategy)
5. [Message Bus](#message-bus)
6. [Trade Execution Flow](#trade-execution-flow)
7. [Risk Management](#risk-management)
8. [Backtesting](#backtesting)
9. [Dashboard](#dashboard)
10. [Configuration](#configuration)
11. [Deployment](#deployment)

---

## Overview

The Desk is an autonomous AI trading system that executes perpetual futures trades on [Lighter.xyz](https://lighter.xyz). It uses a multi-agent architecture where specialized agents collaborate via message passing.

### Key Features

- **Pure UT Bot Strategy** — ATR trailing stop for entry/exit signals
- **Multi-Asset Support** — BTC, ETH, SOL perpetuals
- **Risk Management** — Fixed position sizing, stop losses, max drawdown protection
- **Backtesting Engine** — Historical validation with Binance data
- **Real-time Dashboard** — Next.js monitoring UI
- **Slack Reporting** — Trade notifications and alerts

### Performance (Backtested)

| Period | Return | Trades | Profit Factor |
|--------|--------|--------|---------------|
| Oct-Dec 2024 | +134.98% | 1,340 | 2.88 |
| Nov 2025-Feb 2026 | +183.78% | 1,914 | 2.87 |

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        THE DESK                                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌─────────────┐     ┌─────────────────────────────────────┐    │
│  │  Binance    │────▶│         UTBot-RSI-15m               │    │
│  │  (Candles)  │     │  ┌─────────────────────────────┐    │    │
│  └─────────────┘     │  │ • Fetch 15min candles       │    │    │
│                      │  │ • Calculate ATR & RSI       │    │    │
│                      │  │ • Generate UT Bot signals   │    │    │
│                      │  │ • Emit TradeIdea            │    │    │
│                      │  └─────────────────────────────┘    │    │
│                      └──────────────┬──────────────────────┘    │
│                                     │ risk_check                │
│                                     ▼                           │
│  ┌───────────────────────────────────────────────────────┐      │
│  │                    MESSAGE BUS                         │      │
│  │  • Pub/sub for inter-agent communication               │      │
│  │  • Supports backtest mode (queue + batch process)      │      │
│  │  • Stores recent signals for dashboard                 │      │
│  └───────────────────────────────────────────────────────┘      │
│                                     │                           │
│                      ┌──────────────┴──────────────┐            │
│                      ▼                             ▼            │
│  ┌──────────────────────────┐    ┌──────────────────────────┐   │
│  │          Risk            │    │        Executor          │   │
│  │ ┌──────────────────────┐ │    │ ┌──────────────────────┐ │   │
│  │ │ • Position sizing    │ │    │ │ • Lighter.xyz API    │ │   │
│  │ │ • Stop loss calc     │ │───▶│ │ • Market orders      │ │   │
│  │ │ • Max drawdown check │ │    │ │ • Stop loss orders   │ │   │
│  │ │ • Portfolio heat     │ │    │ │ • Take profit orders │ │   │
│  │ └──────────────────────┘ │    │ └──────────────────────┘ │   │
│  └──────────────────────────┘    └───────────┬──────────────┘   │
│                                              │                  │
│                                              ▼                  │
│                                  ┌──────────────────┐           │
│                                  │   Lighter.xyz    │           │
│                                  │   (Execution)    │           │
│                                  └──────────────────┘           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Agent System

### Base Agent Class

All agents extend `BaseAgent` which provides:

```typescript
abstract class BaseAgent {
  // Lifecycle
  abstract init(): Promise<void>;    // Setup, register handlers
  abstract tick(): Promise<void>;    // Main loop iteration
  async shutdown(): Promise<void>;   // Cleanup

  // Communication
  protected send(to: AgentType | 'all', type: string, payload: unknown): void;
  protected on(type: string, handler: MessageHandler): void;
  
  // Utilities
  protected log(msg: string, level?: 'info' | 'warn' | 'error'): void;
  protected sleep(ms: number): Promise<void>;
}
```

### Agent Roles

| Agent | File | Responsibility |
|-------|------|----------------|
| **UTBot-RSI-15m** | `agents/utbot-rsi-15m.ts` | Strategy signal generation |
| **Risk** | `agents/risk.ts` | Position sizing & risk checks |
| **Executor** | `agents/executor.ts` | Trade execution on Lighter.xyz |
| **Strategist** | `agents/strategist.ts` | Multi-strategy orchestration (future) |
| **Sentinel** | `agents/sentinel.ts` | Market monitoring (future) |
| **Scout** | `agents/scout.ts` | Research & data collection (future) |
| **Quant** | `agents/quant.ts` | Quantitative analysis (future) |

---

## Trading Strategy

### UT Bot (ATR Trailing Stop)

The UT Bot is a trend-following indicator using ATR (Average True Range) for dynamic stop placement.

#### Parameters

```typescript
const atrPeriod = 10;    // ATR calculation period
const keyValue = 1;      // ATR multiplier for stop distance
```

#### Signal Logic

```typescript
// Calculate trailing stop
if (currentClose > prevStop && prevClose > prevStop) {
  // Uptrend - trail stop upward
  xATRTrailingStop = Math.max(prevStop, currentClose - nLoss);
} else if (currentClose < prevStop && prevClose < prevStop) {
  // Downtrend - trail stop downward
  xATRTrailingStop = Math.min(prevStop, currentClose + nLoss);
} else if (currentClose > prevStop) {
  // Crossed above - reset stop below
  xATRTrailingStop = currentClose - nLoss;
} else {
  // Crossed below - reset stop above
  xATRTrailingStop = currentClose + nLoss;
}

// Signal on crossover
if (wasBelow && isAbove) signal = 'buy';
if (wasAbove && isBelow) signal = 'sell';
```

### RSI (Relative Strength Index)

Used for confirmation (disabled in pure mode for better performance):

```typescript
const rsiPeriod = 14;
const rsiOversold = 35;   // Buy confirmation when RSI < 35
const rsiOverbought = 65; // Sell confirmation when RSI > 65
```

### Trade Rules

| Condition | Action |
|-----------|--------|
| UT Bot BUY crossover | Open LONG |
| UT Bot SELL crossover | Open SHORT |
| UT Bot reverses | Close position |
| Stop loss hit | Close position |
| Take profit hit | Close position |
| Max drawdown reached | Close ALL positions |

---

## Message Bus

The `MessageBus` enables async communication between agents.

### Message Structure

```typescript
interface AgentMessage {
  from: AgentType;
  to: AgentType | 'all';
  type: 'signal' | 'risk_check' | 'execute' | 'status';
  payload: unknown;
  timestamp: Date;
}
```

### Message Types

| Type | From | To | Purpose |
|------|------|-----|---------|
| `risk_check` | Strategy | Risk | Request position sizing approval |
| `execute` | Risk | Executor | Execute approved trade |
| `status` | Any | All | Broadcast status updates |
| `signal` | Any | All | Share market signals |

### Backtest Mode

In backtest mode, messages are queued and processed in batches:

```typescript
// Backtest processes messages synchronously
await messageBus.processQueue();

// Prevents async timing issues in historical replay
```

---

## Trade Execution Flow

```
1. UTBot-RSI-15m: Generate signal
   └── TradeIdea { asset, direction, confidence, stopLoss }
       
2. UTBot → Risk: risk_check
   └── { idea: TradeIdea }
       
3. Risk: Evaluate position
   ├── Check max drawdown
   ├── Check portfolio heat
   ├── Calculate position size
   └── Adjust stop loss if needed
       
4. Risk → Executor: execute
   └── { idea, riskParams: { positionSize, adjustedStopLoss } }
       
5. Executor: Place orders
   ├── Check for existing position (1 per asset)
   ├── Place market order (entry)
   ├── Place stop loss order (limit)
   └── Place take profit order (limit, 2:1 R:R)
       
6. Executor: Monitor
   └── Update P&L, detect SL/TP hits, broadcast status
```

---

## Risk Management

### Parameters

```typescript
// Position Sizing
const MAX_POSITION_USD = 100;     // Fixed position size
const MAX_OPEN_POSITIONS = 3;     // One per asset (BTC, ETH, SOL)

// Stop Loss
const STOP_LOSS_PERCENT = 25;     // Distance from entry

// Portfolio Risk
const MAX_DRAWDOWN_PERCENT = 30;  // Hard stop, close all
const STARTING_CAPITAL = 1000;    // For drawdown calculation
```

### Drawdown Protection

```typescript
// Calculate current drawdown
const currentEquity = await getPortfolioEquity();
const drawdownPercent = ((startingCapital - currentEquity) / startingCapital) * 100;

if (drawdownPercent >= MAX_DRAWDOWN_PERCENT) {
  send('executor', 'execute', { action: 'close_all', reason: 'Max drawdown hit' });
}
```

### Take Profit

2:1 risk-reward ratio:

```typescript
function calculateTakeProfit(entry: number, stopLoss: number, isLong: boolean): number {
  const riskDistance = Math.abs(entry - stopLoss);
  const rewardDistance = riskDistance * 2; // 2:1 R:R
  
  return isLong 
    ? entry + rewardDistance
    : entry - rewardDistance;
}
```

---

## Backtesting

### Engine

The backtesting system replays historical candles with a mock client:

```typescript
// backtest/core/BacktestEngine.ts
class BacktestEngine {
  // Uses MockLighterClient for simulated execution
  // BinanceDataProvider for historical candles
  // BacktestClock for time simulation
}
```

### Running Backtests

```bash
# Run backtest
npm run backtest

# Output: backtest-results.json
```

### Data Provider

Uses Binance public API for historical klines:

```typescript
const url = `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=15m&limit=1000`;
```

---

## Dashboard

### Stack

- **Framework:** Next.js 14+ (App Router)
- **Styling:** Tailwind CSS
- **Real-time:** WebSocket connection to agents

### Pages

| Route | Purpose |
|-------|---------|
| `/` | Main dashboard with positions & signals |
| `/trades` | Trade history |
| `/backtest` | Backtest results viewer |

### API Server

Agents expose REST + WebSocket API on port 3001:

```bash
# REST endpoints
GET /status      # System status
GET /positions   # Active positions
GET /history     # Trade history
GET /signals     # Recent signals

# WebSocket
ws://localhost:3001  # Real-time updates
```

---

## Configuration

### Environment Variables

```env
# Lighter.xyz Credentials
LIGHTER_PRIVATE_KEY=0x...          # Wallet private key
LIGHTER_API_KEY_PRIVATE_KEY=0x...  # API key private key
LIGHTER_API_KEY_INDEX=0            # API key index
LIGHTER_ACCOUNT_INDEX=0            # Account index
LIGHTER_TESTNET=false              # Use testnet?

# Risk Parameters
MAX_DRAWDOWN_PERCENT=30
STARTING_CAPITAL=1000

# Dashboard
NEXT_PUBLIC_API_URL=http://localhost:3001

# Slack (optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/...
```

### Project Structure

```
the-desk/
├── agents/
│   ├── base.ts          # Base agent class + MessageBus
│   ├── utbot-rsi-15m.ts # UT Bot strategy
│   ├── risk.ts          # Position sizing
│   ├── executor.ts      # Trade execution
│   └── index.ts         # Main orchestrator
├── lib/
│   ├── types.ts         # Core type definitions
│   ├── lighter.ts       # Lighter.xyz API client
│   ├── server.ts        # WebSocket API server
│   └── slack-reporter.ts # Slack notifications
├── backtest/
│   ├── core/
│   │   ├── BacktestEngine.ts
│   │   ├── BacktestClock.ts
│   │   └── MockLighterClient.ts
│   ├── data/
│   │   └── BinanceDataProvider.ts
│   └── examples/
│       └── simple-backtest.ts
├── dashboard/           # Next.js trading UI
├── scripts/             # Utility scripts
├── start.sh             # Start agents + dashboard
├── stop.sh              # Stop everything
└── .env.example         # Environment template
```

---

## Deployment

### Prerequisites

- Node.js 18+
- Lighter.xyz account with API keys
- Funded wallet on Lighter

### Quick Start

```bash
# Install dependencies
npm install
cd dashboard && npm install && cd ..

# Configure environment
cp .env.example .env
# Edit .env with your keys

# Start everything
./start.sh

# Access dashboard
open http://localhost:3000
```

### Commands

```bash
# Start all
./start.sh

# Stop all
./stop.sh

# Agents only (dev mode)
npx tsx watch agents/index.ts

# Dashboard only
cd dashboard && npm run dev

# Run backtest
npm run backtest

# Monitor logs
tail -f logs/agents.log
```

### Security

- ⚠️ Never commit `.env` or expose private keys
- Use dedicated trading wallet (not main wallet)
- Start with small position sizes
- Monitor actively during initial deployment

---

## Current Status

**Live Trading:** 🟢 Active

```
Wallet: 0xb7963a9cC553bF1c8D81f8726556786B19e75297
Strategy: Pure UT Bot (15m)
Assets: BTC, ETH, SOL
Max Position: $100
Stop Loss: 25%
Take Profit: 50% (2:1 R:R)
Max Drawdown: 30%
```

---

## Future Improvements

1. **Multi-timeframe analysis** — Combine 15m + 4h signals
2. **Trend filter** — Add EMA to reduce chop trades
3. **Dynamic position sizing** — Based on volatility
4. **More exchanges** — Hyperliquid, dYdX support
5. **ML signals** — Use Scout/Quant agents for alpha

---

*Documentation generated by Spark 🔥 — The Desk Trading System*
