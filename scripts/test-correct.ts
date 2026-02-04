import { Hyperliquid } from 'hyperliquid';
import { config } from 'dotenv';
config();

async function main() {
  const sdk = new Hyperliquid({
    privateKey: process.env.HYPERLIQUID_PRIVATE_KEY,
    testnet: true,
    enableWs: false,
  });
  
  await sdk.connect();
  
  // Try with just ETH (no -PERP suffix)
  console.log('Placing order with coin=ETH (no suffix)...');
  try {
    const result = await sdk.exchange.placeOrder({
      coin: 'ETH',  // NOT ETH-PERP
      is_buy: true,
      sz: 0.01,
      limit_px: 2200,
      order_type: { limit: { tif: 'Gtc' } },
      reduce_only: false,
    });
    console.log('Result:', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Error:', err.message);
  }
}

main().catch(console.error);
