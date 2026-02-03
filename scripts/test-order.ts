/**
 * Test placing an actual order on Hyperliquid testnet
 */

import { config } from 'dotenv';
import { getHyperliquidClient } from '../lib/hyperliquid.js';

config();

async function testOrder() {
  console.log('═══════════════════════════════════════');
  console.log('    Testing Hyperliquid Order Placement  ');
  console.log('═══════════════════════════════════════\n');
  
  const client = getHyperliquidClient({
    privateKey: process.env.HYPERLIQUID_PRIVATE_KEY,
    testnet: true,
  });
  
  const address = client.getAddress();
  console.log(`Wallet: ${address}`);
  console.log(`Can sign: ${client.canSign()}\n`);
  
  // Get current BTC price
  const btcData = await client.getMarketData('BTC');
  console.log(`BTC Price: $${btcData.price.toFixed(2)}`);
  
  // Get portfolio
  const portfolio = await client.getPortfolio(address);
  console.log(`Account Equity: $${portfolio.equity.toFixed(2)}`);
  console.log(`Available: $${portfolio.availableBalance.toFixed(2)}\n`);
  
  // Test order: Buy ETH (minimum $10 notional required)
  const ethData = await client.getMarketData('ETH');
  console.log(`ETH Price: $${ethData.price.toFixed(2)}`);
  
  // Minimum order is $10 - use ~$12 worth to be safe
  const size = 0.0052; // ~$12 at current prices
  const notional = size * ethData.price;
  
  console.log(`\nPlacing test BUY order: ${size} ETH (~$${notional.toFixed(2)})`);
  console.log('Order type: Market (IOC with 5% slippage)\n');
  
  try {
    const result = await client.placeMarketOrder({
      asset: 'ETH',
      isBuy: true,
      size,
      slippage: 0.05,
    });
    
    console.log('✅ Order result:');
    console.log(`   Order ID: ${result.orderId}`);
    console.log(`   Status: ${result.status}`);
    
    // Check updated portfolio
    const newPortfolio = await client.getPortfolio(address);
    console.log(`\nUpdated Portfolio:`);
    console.log(`   Equity: $${newPortfolio.equity.toFixed(2)}`);
    console.log(`   Positions: ${newPortfolio.positions.length}`);
    
    for (const pos of newPortfolio.positions) {
      console.log(`   - ${pos.asset}: ${pos.size} @ $${pos.entryPrice.toFixed(2)} (${pos.side})`);
    }
    
  } catch (err) {
    console.error('❌ Order failed:', err);
  }
}

testOrder();
