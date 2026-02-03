/**
 * Test trade execution on Hyperliquid testnet
 */

import { config } from 'dotenv';
import { getHyperliquidClient } from '../lib/hyperliquid.js';

config();

async function main() {
  console.log('═══════════════════════════════════════');
  console.log('     Test Trade - Hyperliquid Testnet   ');
  console.log('═══════════════════════════════════════\n');

  const client = getHyperliquidClient({
    privateKey: process.env.HYPERLIQUID_PRIVATE_KEY,
    testnet: true,
  });

  console.log(`Wallet: ${client.getAddress()}`);

  // Check balance
  console.log('\n1. Checking balance...');
  let portfolio = await client.getPortfolio(client.getAddress());
  console.log(`   Equity: $${portfolio.equity.toFixed(2)}`);
  console.log(`   Positions: ${portfolio.positions.length}`);

  // Get BTC market data 
  console.log('\n2. Getting BTC price...');
  const btcData = await client.getMarketData('BTC');
  console.log(`   Mark Price: $${btcData.price.toFixed(2)}`);

  // Position: $25 worth
  const positionValue = 25;
  const size = positionValue / btcData.price;
  console.log(`   Size: ${size.toFixed(5)} BTC ($${positionValue})`);

  // Place GTC limit order at mark price
  console.log('\n3. Placing GTC LIMIT BUY at mark price...');
  try {
    const result = await client.placeLimitOrder({
      asset: 'BTC',
      isBuy: true,
      size: size,
      price: btcData.price,
      postOnly: false, // GTC, will take liquidity if available
    });
    
    console.log(`   ✅ Order placed: ${JSON.stringify(result)}`);
    
    if (result.status === 'ok' && result.orderId) {
      console.log(`   Order ID: ${result.orderId}`);
      console.log('   Order is resting in the book, will fill when price moves down');
    }
  } catch (err) {
    console.log(`   ❌ Failed: ${err}`);
  }

  // For testnet testing, also try a SELL order at slightly higher price
  // This creates two-sided liquidity and might self-fill
  console.log('\n4. Placing GTC LIMIT SELL slightly above mark...');
  try {
    const sellPrice = btcData.price * 1.0001; // 0.01% above
    const result = await client.placeLimitOrder({
      asset: 'BTC',
      isBuy: false,
      size: size * 0.5, // Half size
      price: sellPrice,
      postOnly: false,
    });
    
    console.log(`   ✅ Sell order: ${JSON.stringify(result)}`);
  } catch (err) {
    console.log(`   ❌ Failed: ${err}`);
  }

  // Check final state
  await new Promise(r => setTimeout(r, 1000));
  console.log('\n5. Final state...');
  portfolio = await client.getPortfolio(client.getAddress());
  console.log(`   Equity: $${portfolio.equity.toFixed(2)}`);
  console.log(`   Positions: ${portfolio.positions.length}`);
  
  for (const pos of portfolio.positions) {
    console.log(`   🎯 ${pos.asset}: ${pos.size.toFixed(5)} @ $${pos.entryPrice.toFixed(2)} (${pos.side})`);
  }

  console.log('\n   💡 Orders are resting in the book.');
  console.log('   On mainnet with real liquidity, trades would execute immediately.');

  console.log('\n═══════════════════════════════════════');
}

main().catch(console.error);
