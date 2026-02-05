import { BacktestEngine } from '../core/BacktestEngine.js';
import { BacktestConfig } from '../types/index.js';
import { writeFile } from 'fs/promises';

/**
 * Simple backtest example - Run UTBot-RSI-15m strategy on historical data
 */
async function main() {
  // Configure backtest
  const config: BacktestConfig = {
    startDate: new Date('2024-10-01'),
    endDate: new Date('2024-12-01'),
    assets: ['BTC', 'ETH', 'SOL'],
    interval: '15m',
    startingCapital: 100000,  // $100k starting capital
    commission: 0.0006,       // 0.06% per trade
    slippageBps: 5,           // 0.05% slippage
    warmupBars: 50,           // Skip first 50 candles for indicators
  };

  console.log('╔════════════════════════════════════════╗');
  console.log('║   BACKTEST - UTBot-RSI-15m Strategy    ║');
  console.log('╚════════════════════════════════════════╝');
  console.log('');
  console.log('Configuration:');
  console.log(`  Period: ${config.startDate.toISOString().split('T')[0]} to ${config.endDate.toISOString().split('T')[0]}`);
  console.log(`  Assets: ${config.assets.join(', ')}`);
  console.log(`  Timeframe: ${config.interval}`);
  console.log(`  Starting Capital: $${config.startingCapital.toLocaleString()}`);
  console.log(`  Commission: ${(config.commission * 100).toFixed(2)}%`);
  console.log(`  Slippage: ${config.slippageBps} bps`);
  console.log(`  Warmup Bars: ${config.warmupBars}`);
  console.log('');

  // Run backtest
  const engine = new BacktestEngine(config);
  const result = await engine.run();

  // Display results
  console.log('╔════════════════════════════════════════╗');
  console.log('║         BACKTEST RESULTS               ║');
  console.log('╚════════════════════════════════════════╝');
  console.log('');

  console.log('📊 Returns:');
  console.log(`  Starting Capital:  $${config.startingCapital.toLocaleString()}`);
  console.log(`  Final Equity:      $${result.metrics.finalEquity.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  console.log(`  Total P&L:         $${result.metrics.totalPnl.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  console.log(`  Total Return:      ${result.metrics.totalReturn.toFixed(2)}%`);
  console.log(`  CAGR:              ${result.metrics.cagr.toFixed(2)}%`);
  console.log('');

  console.log('⚠️  Risk:');
  console.log(`  Max Drawdown:      ${result.metrics.maxDrawdown.toFixed(2)}%`);
  console.log(`  Max DD Amount:     $${result.metrics.maxDrawdownAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
  console.log('');

  console.log('📈 Trade Statistics:');
  console.log(`  Total Trades:      ${result.metrics.totalTrades}`);
  console.log(`  Winning Trades:    ${result.metrics.winningTrades}`);
  console.log(`  Losing Trades:     ${result.metrics.losingTrades}`);
  console.log(`  Win Rate:          ${result.metrics.winRate.toFixed(2)}%`);
  console.log(`  Avg Win:           $${result.metrics.avgWin.toFixed(2)}`);
  console.log(`  Avg Loss:          $${result.metrics.avgLoss.toFixed(2)}`);
  console.log(`  Profit Factor:     ${result.metrics.profitFactor === Infinity ? '∞' : result.metrics.profitFactor.toFixed(2)}`);
  console.log(`  Expectancy:        $${result.metrics.expectancy.toFixed(2)}`);
  console.log('');

  console.log('⏱️  Hold Times:');
  console.log(`  Avg Hold Time:     ${result.metrics.avgHoldTime}`);
  console.log(`  Max Hold Time:     ${result.metrics.maxHoldTime}`);
  console.log('');

  console.log('🎯 Performance by Asset:');
  for (const [asset, stats] of Object.entries(result.metrics.performanceByAsset)) {
    console.log(`  ${asset}:`);
    console.log(`    Trades:     ${stats.trades}`);
    console.log(`    Win Rate:   ${stats.winRate.toFixed(2)}%`);
    console.log(`    P&L:        $${stats.pnl.toFixed(2)}`);
  }
  console.log('');

  // Save detailed results to JSON
  const outputFile = 'backtest-results.json';
  await writeFile(outputFile, JSON.stringify(result, null, 2));
  console.log(`✅ Full results saved to ${outputFile}`);
  console.log('');
}

main().catch(error => {
  console.error('❌ Backtest failed:', error);
  process.exit(1);
});
