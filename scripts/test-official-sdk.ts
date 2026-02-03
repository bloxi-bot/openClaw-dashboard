/**
 * Test using the official Hyperliquid SDK
 */

import { config } from 'dotenv';
import { Hyperliquid } from 'hyperliquid';

config();

async function main() {
  console.log('═══════════════════════════════════════');
  console.log('    Testing Official Hyperliquid SDK    ');
  console.log('═══════════════════════════════════════\n');
  
  const privateKey = process.env.HYPERLIQUID_PRIVATE_KEY!;
  
  // Initialize SDK with testnet
  const sdk = new Hyperliquid({
    privateKey,
    testnet: true,
    enableWs: false, // Disable WebSocket for simple test
  });
  
  // Connect
  await sdk.connect();
  
  console.log('Connected to Hyperliquid testnet');
  
  // Get wallet from private key
  const { ethers } = await import('ethers');
  const wallet = new ethers.Wallet(privateKey);
  const address = wallet.address;
  console.log('Wallet:', address);
  
  // Get account info
  const userState = await sdk.info.perpetuals.getClearinghouseState(address);
  console.log('\nAccount Value:', userState.marginSummary.accountValue);
  
  // Get meta to load assets
  const meta = await sdk.info.perpetuals.getMeta();
  console.log('Loaded assets:', meta.universe.length);
  
  // Get ETH price
  const mids = await sdk.info.getAllMids();
  console.log('ETH mid price:', mids['ETH']);
  
  // Get all assets
  const assets = await sdk.info.getAllAssets();
  console.log('Available perp assets:', assets.perp.slice(0, 5).join(', '), '...');
  
  // Place a test order  
  console.log('\nPlacing test order: BUY 0.01 ETH at $1100 (far below market)');
  
  try {
    // Use rawResponse to bypass symbol conversion
    const result = await sdk.exchange.placeOrder({
      coin: 'ETH-PERP',
      is_buy: true,
      sz: 0.01,
      limit_px: 1100,
      order_type: { limit: { tif: 'Gtc' } },
      reduce_only: false,
    });
    
    console.log('Order result:', JSON.stringify(result, null, 2));
    
    // Cancel the order
    if (result.status === 'ok') {
      const status = result.response?.data?.statuses?.[0];
      if (status?.resting) {
        console.log('\nCanceling order...');
        const cancelResult = await sdk.exchange.cancelOrder({
          coin: 'ETH-PERP',
          o: status.resting.oid,
        });
        console.log('Cancel result:', JSON.stringify(cancelResult, null, 2));
      }
    }
    
  } catch (err) {
    console.error('Error:', err);
  }
}

main();
