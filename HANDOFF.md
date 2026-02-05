# Handoff: UT Bot Live Trading

**Date:** 2026-02-05
**Status:** 🟢 LIVE TRADING ACTIVE

## Current State

**Bot is running** with pure UT Bot signal following on Lighter.xyz mainnet.

```
Wallet: 0xb7963a9cC553bF1c8D81f8726556786B19e75297
Equity: ~$421.81
Positions: 1 open
```

## Strategy Settings

| Setting | Value |
|---------|-------|
| Strategy | Pure UT Bot (no RSI filter) |
| Assets | BTC, ETH, SOL |
| Timeframe | 15 minutes |
| Max Position | $100 (fixed) |
| Stop Loss | 25% |
| Take Profit | 50% (2:1 R:R) |
| Max Drawdown | 30% hard stop |

## Backtest Performance

| Period | Return | Trades | Profit Factor |
|--------|--------|--------|---------------|
| Oct-Dec 2024 | +134.98% | 1,340 | 2.88 |
| Nov 2025-Feb 2026 | +183.78% | 1,914 | 2.87 |

## Commands

```bash
# Monitor logs
tail -f logs/agents.log

# Dashboard
open http://localhost:3000

# Stop trading
./stop.sh

# Start trading
./start.sh

# Run backtest
npm run backtest
```

## Files Changed This Session

- `agents/executor.ts` - Fixed closePosition to use client directly
- `agents/risk.ts` - $100 fixed position size, 25% stop loss, 30% max DD
- `agents/utbot-rsi-15m.ts` - Pure UT Bot signals (no RSI filter)
- `backtest/core/BacktestEngine.ts` - Close positions at end of backtest
- `backtest/core/MockLighterClient.ts` - Fixed closePosition return type
- `backtest/examples/simple-backtest.ts` - Updated to recent period

## Key Fixes This Session

1. **Trade counter bug** - Executor now properly closes positions on reversals
2. **Position sizing** - Fixed $100 max instead of percentage-based
3. **RSI filter removed** - Pure UT Bot performs better (+183% vs +58%)
4. **Backtest accuracy** - Closes all positions at end for accurate metrics

## Git Log

```
162558a Fix position sizing: $100 fixed max, 25% stop loss
d2ffe8a Pure UT Bot strategy - no RSI filters
ae769e0 Configure for live trading: $100 max position, 25% stop loss
1ce6d91 Fix trade execution and backtest accuracy
```

## Next Steps (Optional)

1. Monitor live performance for a few days
2. Test in different market conditions (sideways, bear)
3. Consider adding trend filter (EMA) if drawdown is too high
4. Tune ATR period or key multiplier if signals are too frequent/rare
