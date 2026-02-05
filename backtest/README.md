# Backtesting Framework

A comprehensive backtesting system for The Desk trading strategies. Tests trading algorithms against historical data with realistic order fills, slippage, and commission modeling.

## Features

- **Zero Agent Logic Changes** - Uses dependency injection to swap real exchange with mock
- **Deterministic Time Control** - Replays historical data with simulated time advancement
- **Realistic Simulation** - Models order fills, slippage, position tracking, portfolio state
- **Binance Data Source** - Free historical OHLC data from Binance public API
- **Comprehensive Metrics** - Returns, risk, trade statistics, hold times, per-asset performance

## Quick Start

### 1. Run Example Backtest

```bash
npm run backtest
```

This runs the UTBot-RSI-15m strategy on BTC, ETH, SOL from Jan-Dec 2024.

### 2. Customize Configuration

Edit `backtest/examples/simple-backtest.ts`:

```typescript
const config: BacktestConfig = {
  startDate: new Date('2024-01-01'),
  endDate: new Date('2024-12-31'),
  assets: ['BTC', 'ETH', 'SOL'],
  interval: '15m',
  startingCapital: 10000,
  commission: 0.0006,      // 0.06%
  slippageBps: 5,          // 0.05%
  warmupBars: 50,          // Skip first 50 candles
};
```

### 3. View Results

Results are printed to console and saved to `backtest-results.json`:

```json
{
  "config": { ... },
  "metrics": {
    "totalReturn": 15.23,
    "cagr": 15.45,
    "maxDrawdown": 8.32,
    "winRate": 58.33,
    "profitFactor": 2.14,
    ...
  },
  "trades": [ ... ],
  "equityCurve": [ ... ]
}
```

## Architecture

### Core Components

```
backtest/
├── core/
│   ├── BacktestEngine.ts       # Main orchestrator
│   ├── BacktestClock.ts        # Simulated time control
│   └── MockLighterClient.ts    # Exchange simulator
├── data/
│   └── BinanceDataProvider.ts  # Historical data loader
├── metrics/
│   └── PerformanceAnalyzer.ts  # Performance calculations
├── types/
│   └── index.ts                # Type definitions
└── examples/
    └── simple-backtest.ts      # Usage example
```

### How It Works

1. **Data Loading** - Fetches historical OHLC candles from Binance API
2. **Clock Control** - Advances simulated time through each candle
3. **Market Updates** - Updates mock exchange with current prices
4. **Agent Execution** - Triggers agent ticks based on their intervals
5. **Order Simulation** - Fills orders with realistic slippage and commission
6. **Metrics Calculation** - Analyzes trades and equity curve

## Order Fill Logic

### Market Orders
- **Buy**: Fill at `candle.open * (1 + slippageBps/10000)`
- **Sell**: Fill at `candle.open * (1 - slippageBps/10000)`

### Limit Orders
- **Buy**: Fill if `candle.low <= limitPrice` at `limitPrice`
- **Sell**: Fill if `candle.high >= limitPrice` at `limitPrice`

### Commission
- Deducted from each trade: `fillPrice * size * commission`

## Metrics Explained

### Returns
- **Total Return**: `(finalEquity - startingCapital) / startingCapital * 100`
- **CAGR**: Annualized return accounting for time period
- **Total P&L**: Dollar profit/loss

### Risk
- **Max Drawdown**: Largest peak-to-trough decline in equity
- **Max DD Amount**: Dollar value of max drawdown

### Trade Statistics
- **Win Rate**: `winningTrades / totalTrades * 100`
- **Profit Factor**: `sumOfWins / sumOfLosses`
- **Expectancy**: Average $ per trade
- **Avg Win/Loss**: Average profit of winning/losing trades

### Time
- **Avg Hold Time**: Average duration from entry to exit
- **Max Hold Time**: Longest position duration

### By Asset
- Per-asset breakdown of trades, win rate, and P&L

## Creating Custom Backtests

```typescript
import { BacktestEngine } from '../core/BacktestEngine.js';
import { BacktestConfig } from '../types/index.js';

async function customBacktest() {
  const config: BacktestConfig = {
    // Your configuration
  };

  const engine = new BacktestEngine(config);
  const result = await engine.run();

  // Analyze results
  console.log(result.metrics);

  // Access trades
  for (const trade of result.trades) {
    console.log(`${trade.asset}: ${trade.side} ${trade.size} @ ${trade.price}`);
  }

  // Access equity curve
  for (const point of result.equityCurve) {
    console.log(`${point.timestamp}: $${point.equity}`);
  }
}
```

## Validation Checklist

- ✅ Backtest runs without errors
- ✅ Metrics are valid (no NaN values)
- ✅ Total trades > 0 (strategy generated signals)
- ✅ Final equity != starting capital
- ✅ Max drawdown < 100%
- ✅ Win rate between 0-100%
- ✅ Results saved to JSON

## Limitations (MVP)

- No intraday fills (only checks at candle close)
- Fixed slippage model (not volume-based)
- No transaction costs beyond commission
- No funding rates for shorts
- Single strategy at a time

## Future Enhancements

- [ ] CSV data provider for offline backtesting
- [ ] HTML report generation with charts
- [ ] Parameter optimization framework
- [ ] Walk-forward analysis
- [ ] Advanced metrics (Sharpe, Sortino)
- [ ] Monte Carlo simulation
- [ ] Multi-strategy comparison
- [ ] Volume-based slippage modeling

## Troubleshooting

### No trades executed
- Check strategy parameters (RSI thresholds, UT Bot settings)
- Verify data loaded correctly (check console output)
- Ensure warmup bars isn't too large

### All losing trades
- Strategy may not fit the period
- Try different assets or date range
- Adjust strategy parameters

### NaN metrics
- Ensure trades were executed
- Check for division by zero (no losing trades)
- Verify equity curve has data points

## API Rate Limits

Binance public API: 1200 requests/minute
- Framework adds 100ms delay between requests
- Data is cached to avoid re-fetching
- Typical backtest: ~10-50 API calls

## Data Source

Using Binance public API (`/api/v3/klines`):
- No authentication required
- Matches live Fahad15 strategy data
- Supports all standard intervals (15m, 1h, 4h, 1d)
- Historical data available back to asset listing date
