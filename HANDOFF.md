# Handoff: UT Bot Strategy - Bug Fixes and True Performance

**Date:** 2026-02-05
**Session:** Trade counter fix + backtest accuracy improvements

## Summary

Fixed critical bugs in trade execution and backtest metrics. The original +245% return was misleading due to a bug where reversal trades weren't being closed properly. True strategy performance is -8.63%.

## Bug Fixes

### 1. Trade Counter Bug (FIXED)
**File:** `agents/executor.ts`

The executor's `closePosition()` method relied on internal `activeTrades` tracking which could get out of sync with actual positions. Now uses `client.closePosition()` directly.

```typescript
// Before: searched internal activeTrades map (could miss positions)
// After: calls client.closePosition(asset) directly
```

### 2. MockLighterClient Interface (FIXED)
**File:** `backtest/core/MockLighterClient.ts`

Made `closePosition()` return same type as real client for compatibility:
```typescript
closePosition(asset: string): { orderId: string; status: string } | null
```

### 3. RSI Filter Re-enabled
**File:** `agents/utbot-rsi-15m.ts`

Re-enabled RSI confirmation to reduce whipsaw trades:
- LONG: UT Bot BUY + RSI < 35 (oversold)
- SHORT: UT Bot SELL + RSI > 65 (overbought)

### 4. Backtest End Position Closing
**File:** `backtest/core/BacktestEngine.ts`

Added logic to close all open positions at end of backtest for accurate metrics.

## Backtest Results (Corrected)

| Metric | Previous (Bug) | Corrected |
|--------|----------------|-----------|
| Period | Oct-Dec 2024 | Oct-Dec 2024 |
| Starting Capital | $100,000 | $100,000 |
| Final Equity | $345,912.69 | $91,367.94 |
| Total Return | +245.91% | **-8.63%** |
| Max Drawdown | 27.07% | 46.87% |
| Total Trades | 0 (bug) | 19 |
| Win Rate | N/A | 52.63% |
| Profit Factor | N/A | 0.66 |

### Why the Difference?

The original backtest showed +245% because:
1. Reversal trades weren't being closed (executor bug)
2. Strategy essentially became buy-and-hold
3. Oct-Dec 2024 was a bull market (BTC: $62k → $96k)

With proper trade execution:
1. Positions close and re-open on reversals
2. Each reversal incurs transaction costs
3. Shorting during a bull market loses money

### Per-Asset Performance

| Asset | Trades | Win Rate | P&L |
|-------|--------|----------|-----|
| BTC | 7 | 42.86% | -$6,474 |
| SOL | 3 | 66.67% | +$3,203 |
| ETH | 9 | 55.56% | -$4,985 |

## Configuration

Current settings in `agents/utbot-rsi-15m.ts`:
```typescript
private readonly atrPeriod = 10;    // TradingView default
private readonly keyValue = 1;       // Sensitivity multiplier
private readonly rsiPeriod = 14;
private readonly rsiOversold = 35;   // Entry filter for longs
private readonly rsiOverbought = 65; // Entry filter for shorts
```

Risk settings in `agents/risk.ts`:
```typescript
maxDrawdownPercent: 20,  // Emergency close at 100% (5x for backtest)
maxPositionPercent: 50,
```

## Known Issues

1. **Slack timeout errors** - Slack reporter times out during backtest (doesn't affect results)
2. **Strategy underperforms in trending markets** - Needs optimization for different market conditions

## Recommendations

1. **Test Different Time Periods** - Try bear market or ranging periods where mean-reversion works better
2. **Tune RSI Thresholds** - Try 30/70 instead of 35/65 for fewer but higher-quality signals
3. **Add Trend Filter** - Only trade with the trend (e.g., EMA crossover) instead of counter-trend
4. **Consider Long-Only Mode** - In bull markets, disable shorting

## Commands

```bash
# Run backtest
npm run backtest

# Start live trading
./start.sh

# Stop trading
./stop.sh
```

## Files Changed

- `agents/executor.ts` - Fixed closePosition to use client directly
- `agents/risk.ts` - Adjusted drawdown threshold
- `agents/utbot-rsi-15m.ts` - Re-enabled RSI filter
- `backtest/core/BacktestEngine.ts` - Close positions at end
- `backtest/core/MockLighterClient.ts` - Fixed closePosition return type

## Git Status

Branch: `main`
Changes: Uncommitted (ready to commit)
