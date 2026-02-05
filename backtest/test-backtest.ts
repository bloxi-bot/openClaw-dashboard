/**
 * Quick test to verify backtest framework works
 * Tests with a short date range to minimize API calls
 */

import { BacktestEngine } from './core/BacktestEngine.js';
import { BacktestConfig } from './types/index.js';

async function test() {
  console.log('Testing backtest framework...\n');

  // Test period: 1 month to see complete trade cycles
  const config: BacktestConfig = {
    startDate: new Date('2024-11-01'),
    endDate: new Date('2024-12-01'),
    assets: ['BTC'],  // Single asset for speed
    interval: '15m',
    startingCapital: 100000,  // Higher capital for position sizing
    commission: 0.0006,
    slippageBps: 5,
    warmupBars: 20,
  };

  console.log('Config:', config);
  console.log('');

  try {
    const engine = new BacktestEngine(config);
    const result = await engine.run();

    console.log('\n✅ Test PASSED');
    console.log('\nResults:');
    console.log(`  Final Equity: $${result.metrics.finalEquity.toFixed(2)}`);
    console.log(`  Total Trades: ${result.metrics.totalTrades}`);
    console.log(`  Total Return: ${result.metrics.totalReturn.toFixed(2)}%`);
    console.log(`  Max Drawdown: ${result.metrics.maxDrawdown.toFixed(2)}%`);

    // Validation checks
    const checks = [
      { name: 'Metrics are numbers', pass: !isNaN(result.metrics.finalEquity) },
      { name: 'Final equity != starting capital', pass: result.metrics.finalEquity !== config.startingCapital },
      { name: 'Max drawdown < 100%', pass: result.metrics.maxDrawdown < 100 },
      { name: 'Has equity curve', pass: result.equityCurve.length > 0 },
    ];

    console.log('\nValidation:');
    for (const check of checks) {
      console.log(`  ${check.pass ? '✅' : '❌'} ${check.name}`);
    }

    const allPassed = checks.every(c => c.pass);
    if (!allPassed) {
      console.log('\n⚠️  Some validation checks failed');
      process.exit(1);
    }

  } catch (error) {
    console.error('\n❌ Test FAILED');
    console.error(error);
    process.exit(1);
  }
}

test();
