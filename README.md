# The Desk

> AI Crypto Trading Desk - Autonomous agent team for Hyperliquid trading

## Overview

The Desk is an autonomous AI trading system that uses a team of specialized agents to analyze markets, generate trade ideas, manage risk, and execute orders on [Hyperliquid](https://hyperliquid.xyz).

## Architecture

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│  Sentinel   │     │    Quant    │     │    Scout    │
│ (News/CT)   │     │ (Technicals)│     │ (On-chain)  │
└──────┬──────┘     └──────┬──────┘     └──────┬──────┘
       │                   │                   │
       └───────────────────┼───────────────────┘
                           ▼
                  ┌─────────────────┐
                  │   Strategist    │
                  │ (Signal Fusion) │
                  └────────┬────────┘
                           ▼
                  ┌─────────────────┐
                  │      Risk       │
                  │ (Position Size) │
                  └────────┬────────┘
                           ▼
                  ┌─────────────────┐
                  │    Executor     │
                  │ (Hyperliquid)   │
                  └─────────────────┘
```

## Agent Roles

| Agent | Role | Responsibility |
|-------|------|----------------|
| **Sentinel** | News & Sentiment | Monitors crypto twitter, news, announcements |
| **Quant** | Market Analysis | Price action, technicals, funding rates |
| **Scout** | On-chain Intel | Whale moves, liquidity changes, mempool |
| **Strategist** | Signal Synthesis | Combines inputs → trade ideas with confidence |
| **Risk** | Position Sizing | Max drawdown, stop-losses, portfolio heat |
| **Executor** | Trade Execution | Hyperliquid API, order management |

## Trading Parameters

| Parameter | Value | Description |
|-----------|-------|-------------|
| `minConfidence` | 55% | Minimum confidence for trade execution |
| `signalTTL` | 5 min | Signal validity window (tight for volatile markets) |
| `minSignal` | 25 | Minimum signal strength threshold |
| `MAX_POSITION_SIZE` | 10% | Max portfolio allocation per position |
| `MAX_DRAWDOWN` | 20% | Hard stop on account drawdown |

## Reliability Features

### Circuit Breaker
The Hyperliquid client includes automatic protection against API failures:
- **Threshold:** 5 consecutive failures triggers circuit open
- **Cooldown:** 60 seconds before retry
- **Backoff:** Exponential retry delay (1s, 2s, 4s...)

### Error Handling
- Graceful degradation on API timeouts
- Automatic reconnection on WebSocket drops
- Position state recovery on restart

## Project Structure

```
the-desk/
├── agents/
│   ├── base.ts          # Base agent class + MessageBus
│   ├── sentinel.ts      # News/sentiment monitoring
│   ├── quant.ts         # Market analysis
│   ├── scout.ts         # On-chain intelligence
│   ├── strategist.ts    # Signal synthesis
│   ├── risk.ts          # Position sizing
│   ├── executor.ts      # Trade execution
│   └── index.ts         # Main orchestrator
├── lib/
│   ├── types.ts         # Core type definitions
│   ├── hyperliquid.ts   # Hyperliquid API client (with circuit breaker)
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
# Hyperliquid
HYPERLIQUID_PRIVATE_KEY=your_wallet_private_key
HYPERLIQUID_WALLET_ADDRESS=your_wallet_address
HYPERLIQUID_TESTNET=true

# Risk Parameters
MAX_DRAWDOWN_PERCENT=20
STARTING_CAPITAL=1000

# Trading Configuration
WATCHLIST=BTC,ETH,SOL

# Data Sources (optional)
COINGECKO_API_KEY=
TWITTER_BEARER_TOKEN=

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

### Testing Scripts

```bash
npx tsx scripts/check-balance.ts   # Check wallet balance
npx tsx scripts/test-api.ts        # Test API connection
npx tsx scripts/check-assets.ts    # List available assets
```

## API Server

The agents expose a WebSocket API on port 3001:

```typescript
const ws = new WebSocket('ws://localhost:3001');

// Request status
ws.send(JSON.stringify({ type: 'getStatus' }));

// Request signals
ws.send(JSON.stringify({ type: 'getSignals' }));
```

## Testnet Setup

**Important:** Hyperliquid testnet requires mainnet account activation first:
1. Deposit $5+ USDC to mainnet (Arbitrum) using your wallet address
2. Then claim testnet funds at https://app.hyperliquid-testnet.xyz/drip

Other testnet considerations:
- Limited market makers - orders may not fill
- Use GTC (Good-Til-Canceled) limit orders
- Slippage set to 0.05% for oracle bounds

## Security

- Never commit `.env` or expose private keys
- Private keys stored locally only
- Start with testnet before mainnet
- Use dedicated trading wallet (not your main wallet)

## License

Private - All rights reserved
