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
  
  // Get meta for ETH
  const meta = await sdk.info.perpetuals.getMetaAndAssetCtxs();
  const ethIdx = meta[0].universe.findIndex(u => u.name === 'ETH-PERP');
  console.log('ETH-PERP index:', ethIdx);
  console.log('ETH meta:', JSON.stringify(meta[0].universe[ethIdx], null, 2));
  console.log('ETH ctx:', JSON.stringify(meta[1][ethIdx], null, 2));
  
  const price = parseFloat(meta[1][ethIdx].markPx);
  const szDecimals = meta[0].universe[ethIdx].szDecimals;
  
  console.log('\nPrice:', price);
  console.log('szDecimals:', szDecimals);
  
  // Calculate a valid size
  const notional = 20; //  order
  const rawSize = notional / price;
  const multiplier = Math.pow(10, szDecimals);
  const size = Math.floor(rawSize * multiplier) / multiplier;
  
  console.log('\nRaw size:', rawSize);
  console.log('Rounded size:', size);
  console.log('Notional:', size * price);
  
  // Try placing an order with raw SDK
  console.log('\nPlacing order...');
  try {
    const result = await sdk.exchange.placeOrder({
      coin: 'ETH-PERP',
      is_buy: true,
      sz: size,
      limit_px: Math.round(price * 1.001 * 100) / 100, // 0.1% above mark
      order_type: { limit: { tif: 'Gtc' } },
      reduce_only: false,
    });
    console.log('Raw result:', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Error:', err);
  }
}

main().catch(console.error);
