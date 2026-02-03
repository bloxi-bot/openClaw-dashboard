# The Desk 🏦

> Autonomous AI crypto trading desk powered by multi-agent collaboration

An AI agent swarm that monitors markets, generates trade ideas, and executes on Hyperliquid — fully autonomous.

## Overview

The Desk is a team of specialized AI agents working together to trade crypto:

| Agent | Role | What It Does |
|-------|------|--------------|
| 🛡️ **Sentinel** | News & Sentiment | Monitors CT, news feeds, social sentiment |
| 📊 **Quant** | Market Analysis | Analyzes price action, funding, OI, technicals |
| 🔭 **Scout** | On-Chain Intel | Tracks whale moves, exchange flows, liquidity |
| 🧠 **Strategist** | Trade Synthesis | Combines signals → trade ideas with confidence |
| ⚖️ **Risk** | Risk Management | Position sizing, drawdown limits, correlation |
| ⚡ **Executor** | Trade Execution | Places orders, manages SL/TP on Hyperliquid |

## Architecture

```
┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│  Sentinel   │  │    Quant    │  │    Scout    │
│  (News/CT)  │  │  (Markets)  │  │ (On-Chain)  │
└──────┬──────┘  └──────┬──────┘  └──────┬──────┘
       │                │                │
       └────────────────┼────────────────┘
                        ▼
               ┌─────────────────┐
               │   Strategist    │
               │ (Signal Fusion) │
               └────────┬────────┘
                        ▼
               ┌─────────────────┐
               │      Risk       │
               │  (Sizing/DD)    │
               └────────┬────────┘
                        ▼
               ┌─────────────────┐
               │    Executor     │
               │  (Hyperliquid)  │
               └─────────────────┘
```

## Parameters

| Parameter | Value |
|-----------|-------|
| Platform | Hyperliquid (testnet/mainnet) |
| Starting Capital | $500 USDC (configurable) |
| Max Drawdown | 20% hard stop |
| Position Size | 3% per trade (Kelly-adjusted) |
| Autonomy | Full — agents decide & execute |

## Quick Start

```bash
# Clone
git clone https://github.com/bloxi-bot/trading-desk.git
cd trading-desk

# Install
npm install
cd dashboard && npm install && cd ..

# Configure
cp .env.example .env
# Edit .env with your Hyperliquid private key

# Run
./start.sh
```

**Dashboard:** http://localhost:3000  
**API:** http://localhost:3001

## Project Structure

```
trading-desk/
├── agents/               # Agent implementations
│   ├── base.ts           # Base class + message bus
│   ├── sentinel.ts       # News/sentiment monitoring
│   ├── quant.ts          # Market data analysis
│   ├── scout.ts          # On-chain intelligence
│   ├── strategist.ts     # Trade idea generation
│   ├── risk.ts           # Risk management
│   ├── executor.ts       # Order execution
│   └── index.ts          # Entry point
├── lib/                  # Shared libraries
│   ├── hyperliquid.ts    # Hyperliquid API client
│   ├── types.ts          # TypeScript types
│   └── data-feeds.ts     # External data sources
├── dashboard/            # Next.js dashboard
│   ├── app/              # App router pages
│   ├── components/       # React components
│   └── lib/              # Dashboard utilities
├── scripts/              # Utility scripts
├── config/               # Configuration files
├── data/                 # Local data storage
├── logs/                 # Agent logs
├── start.sh              # Start all services
├── stop.sh               # Stop all services
└── package.json
```

## Configuration

### Environment Variables

```bash
# Hyperliquid
HYPERLIQUID_PRIVATE_KEY=0x...    # Wallet private key
HYPERLIQUID_TESTNET=true         # true for testnet

# Risk Parameters
MAX_DRAWDOWN_PERCENT=20          # Hard stop loss %
STARTING_CAPITAL=500             # Initial capital

# Optional Data Sources
COINGECKO_API_KEY=               # For enhanced market data
TWITTER_BEARER_TOKEN=            # For CT monitoring
```

### Risk Parameters

Edit in `.env` or `lib/types.ts`:

- `MAX_DRAWDOWN_PERCENT`: Kill switch if portfolio drops X%
- `STARTING_CAPITAL`: Initial paper/real capital
- Position sizing: Currently 3% base, Kelly-adjusted

## How It Works

1. **Data Collection**: Sentinel, Quant, and Scout continuously gather signals
2. **Signal Synthesis**: Strategist combines signals into trade ideas with confidence scores
3. **Risk Check**: Risk agent approves/rejects based on position limits, correlation, drawdown
4. **Execution**: Executor places orders on Hyperliquid with SL/TP
5. **Monitoring**: All agents monitor positions and can trigger closes

### Message Bus

Agents communicate via an internal message bus:

```typescript
// Agent sends signal
this.send('strategist', 'signal', { type: 'sentiment', asset: 'SOL', bullish: true });

// Strategist broadcasts trade idea
this.broadcast('trade_idea', { asset: 'SOL', direction: 'long', confidence: 70 });
```

## Development

```bash
# Run agents only
npm run agents

# Run dashboard only
cd dashboard && npm run dev

# Run both
./start.sh

# View logs
tail -f logs/agents.log
tail -f logs/dashboard.log
```

## Status

- [x] Agent framework with message bus
- [x] Hyperliquid client with EIP-712 signing
- [x] All 6 agents implemented
- [x] Dashboard skeleton
- [x] Paper trading on testnet
- [ ] Historical backtesting
- [ ] Performance analytics
- [ ] Mainnet deployment

## Disclaimer

⚠️ **This is experimental software.** Use at your own risk. Not financial advice. Always paper trade first.

## License

MIT
