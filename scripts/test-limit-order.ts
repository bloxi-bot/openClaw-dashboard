/**
 * Test placing a limit order on Hyperliquid testnet
 */

import { config } from 'dotenv';
import { getHyperliquidClient } from '../lib/hyperliquid.js';

config();

async function testLimitOrder() {
  console.log('═══════════════════════════════════════');
  console.log('    Testing Limit Order Placement       ');
  console.log('═══════════════════════════════════════\n');
  
  const client = getHyperliquidClient({
    privateKey: process.env.HYPERLIQUID_PRIVATE_KEY,
    testnet: true,
  });
  
  const address = client.getAddress();
  console.log(`Wallet: ${address}\n`);
  
  // Get current ETH price
  const ethData = await client.getMarketData('ETH');
  console.log(`ETH Price: $${ethData.price.toFixed(2)}`);
  
  // Place a limit BUY order ABOVE market price (should be filled as taker)
  const size = 0.01; // ~$24 worth
  const price = ethData.price * 1.01; // 1% above market (aggressive buy)
  
  console.log(`\nPlacing LIMIT BUY: ${size} ETH @ $${price.toFixed(2)} (~$${(size * price).toFixed(2)})`);
  
  try {
    const result = await client.placeLimitOrder({
      asset: 'ETH',
      isBuy: true,
      size,
      price,
      postOnly: false, // GTC order
    });
    
    console.log('\n✅ Order placed:');
    console.log(`   Order ID: ${result.orderId}`);
    console.log(`   Status: ${result.status}`);
    
    // Wait a moment and check
    await new Promise(r => setTimeout(r, 2000));
    
    // Check portfolio
    const portfolio = await client.getPortfolio(address);
    console.log(`\nPortfolio after order:`);
    console.log(`   Equity: $${portfolio.equity.toFixed(2)}`);
    
    for (const pos of portfolio.positions) {
      console.log(`   Position: ${pos.asset} ${pos.size} @ $${pos.entryPrice.toFixed(2)} (${pos.side})`);
    }
    
    if (portfolio.positions.length === 0) {
      console.log(`   No positions (order may be pending)`);
    }
    
  } catch (err) {
    console.error('❌ Order failed:', err);
  }
}

testLimitOrder();
