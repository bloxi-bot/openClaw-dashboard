# The Desk 🏦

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

## Spec

- **Max Drawdown:** 20%
- **Platform:** Hyperliquid (testnet → mainnet)
- **Style:** Active trading with entries, exits, stop-losses
- **Autonomy:** Full auto — agents decide & execute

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
│   ├── hyperliquid.ts   # Hyperliquid API client
│   └── server.ts        # WebSocket API server
├── dashboard/           # Next.js trading UI
│   ├── app/
│   │   ├── page.tsx
│   │   ├── layout.tsx
│   │   └── components/
│   └── ...
├── scripts/
│   ├── test-api.ts      # API testing
│   ├── test-trade.ts    # Trade testing
│   ├── check-balance.ts # Balance checking
│   └── check-assets.ts  # Asset listing
├── start.sh             # Start agents + dashboard
├── stop.sh              # Stop everything
├── .env.example         # Environment template
└── package.json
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

Edit `.env` with your credentials:

```env
HYPERLIQUID_PRIVATE_KEY=your_wallet_private_key
HYPERLIQUID_WALLET_ADDRESS=your_wallet_address
HYPERLIQUID_TESTNET=true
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
# Check balance
npx tsx scripts/check-balance.ts

# Test API connection
npx tsx scripts/test-api.ts

# List available assets
npx tsx scripts/check-assets.ts
```

## API Server

The agents expose a WebSocket API on port 8080:

```typescript
// Connect
const ws = new WebSocket('ws://localhost:8080');

// Request status
ws.send(JSON.stringify({ type: 'getStatus' }));

// Request signals
ws.send(JSON.stringify({ type: 'getSignals' }));
```

## Trading Parameters (Configurable)

| Parameter | Default | Description |
|-----------|---------|-------------|
| `MIN_CONFIDENCE` | 0.30 | Minimum confidence for trade execution |
| `MAX_POSITION_SIZE` | 0.10 | Max 10% of portfolio per position |
| `MAX_DRAWDOWN` | 0.20 | 20% max drawdown hard stop |
| `SIGNAL_THRESHOLD` | 10 | Minimum signal strength |

## Testnet Notes

- Hyperliquid testnet has no market makers
- Orders place successfully but may not fill
- Use GTC (Good-Til-Canceled) limit orders
- Slippage set to 0.05% for oracle bounds

## Security

⚠️ **Never commit your `.env` file or expose private keys!**

- Private keys are stored locally only
- Testnet recommended for initial testing
- Start with small amounts on mainnet

## License

Private - All rights reserved

---

Built by Neo 🦞 for bokiko
