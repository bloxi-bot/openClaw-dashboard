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
  
  const metaAndCtx = await sdk.info.perpetuals.getMetaAndAssetCtxs();
  const solCtx = metaAndCtx[1][0];
  const price = parseFloat(solCtx.markPx);
  
  // Ensure >: 0.12 SOL @ ~ = ~.76
  const size = 0.12;
  const notional = size * price;
  
  console.log('SOL price:', price);
  console.log('Order: 0.12 SOL = $' + notional.toFixed(2));
  console.log('Limit price:', Math.ceil(price * 1.01)); // 1% above mark
  
  const result = await sdk.exchange.placeOrder({
    coin: 'SOL-PERP',
    is_buy: true,
    sz: size,
    limit_px: Math.ceil(price * 1.01),
    order_type: { limit: { tif: 'Gtc' } },
    reduce_only: false,
  });
  
  console.log('Result:', JSON.stringify(result, null, 2));
  
  // Check if order was placed
  if (result.response?.data?.statuses?.[0]?.resting) {
    console.log('\n✅ ORDER PLACED!');
    console.log('Order ID:', result.response.data.statuses[0].resting.oid);
  }
}

main().catch(console.error);
