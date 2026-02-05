# The Desk

> AI Crypto Trading Desk - Autonomous trading on [Lighter.xyz](https://lighter.xyz)

## Overview

The Desk is an autonomous AI trading system that uses the **UTBot-RSI-15m** strategy (UT Bot + RSI on 15-minute candles) to trade perpetual futures on Lighter.xyz.

## Strategy: UTBot-RSI-15m

15-minute candle strategy using:
- **UT Bot** (ATR trailing stop) for entry signals
- **RSI** for oversold/overbought confirmation

### Rules
| Condition | Action |
|-----------|--------|
| UT Bot BUY + RSI < 35 | **Long** entry |
| UT Bot SELL + RSI > 65 | **Short** entry |
| UT Bot reverses | Exit position |

### Parameters
| Parameter | Value |
|-----------|-------|
| Timeframe | 15 minutes |
| ATR Period | 5 |
| ATR Key | 1 |
| RSI Period | 14 |
| RSI Oversold | 35 |
| RSI Overbought | 65 |
| Assets | BTC, ETH, SOL |

## Architecture

```
┌─────────────────────┐
│   UTBot-RSI-15m     │
│   (UT Bot + RSI)    │
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│        Risk         │
│   (Position Size)   │
└──────────┬──────────┘
           ▼
┌─────────────────────┐
│      Executor       │
│    (Lighter.xyz)    │
└─────────────────────┘
```

## Agent Roles

| Agent | Role | Responsibility |
|-------|------|----------------|
| **UTBot-RSI-15m** | Strategy | UT Bot + RSI signal generation on 15m candles |
| **Risk** | Position Sizing | Max drawdown, stop-losses, portfolio heat |
| **Executor** | Trade Execution | Lighter.xyz API, order management |

## Project Structure

```
the-desk/
├── agents/
│   ├── base.ts          # Base agent class + MessageBus
│   ├── utbot-rsi-15m.ts # UT Bot + RSI strategy
│   ├── risk.ts          # Position sizing
│   ├── executor.ts      # Trade execution
│   └── index.ts         # Main orchestrator
├── lib/
│   ├── types.ts         # Core type definitions
│   ├── lighter.ts       # Lighter.xyz API client
│   └── server.ts        # WebSocket API server
├── dashboard/           # Next.js trading UI
├── scripts/             # Utility scripts
├── start.sh             # Start agents + dashboard
├── stop.sh              # Stop everything
└── .env.example         # Environment template
```

## Setup

### 1. Install Dependencies

```bash
npm install
cd dashboard && npm install && cd ..
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
# Lighter.xyz
LIGHTER_PRIVATE_KEY=your_wallet_private_key
LIGHTER_API_KEY_PRIVATE_KEY=your_api_key_private_key
LIGHTER_API_KEY_INDEX=your_api_key_index
LIGHTER_ACCOUNT_INDEX=your_account_index
LIGHTER_TESTNET=false

# Risk Parameters
MAX_DRAWDOWN_PERCENT=20
STARTING_CAPITAL=1000

# Dashboard
NEXT_PUBLIC_API_URL=http://localhost:3001
```

### 3. Run

```bash
# Start everything (agents + dashboard)
./start.sh

# Stop everything
./stop.sh
```

### 4. Access Dashboard

Open http://localhost:3000

## Development

### Running Agents Only

```bash
npx tsx watch agents/index.ts
```

### Running Dashboard Only

```bash
cd dashboard && npm run dev
```

## API Server

The agents expose a REST + WebSocket API on port 3001:

```bash
# REST
curl http://localhost:3001/status

# WebSocket
wscat -c ws://localhost:3001
```

## Security

- Never commit `.env` or expose private keys
- Private keys stored locally only
- Use dedicated trading wallet (not your main wallet)

## License

Private - All rights reserved
