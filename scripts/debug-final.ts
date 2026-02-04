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
  const address = '0xaAf30AcC4c492f328ceA12602b682a8a271FD240';
  
  // Try a different asset - SOL has different margin table
  console.log('Testing with SOL (asset 0)...');
  const solMeta = await sdk.info.perpetuals.getMetaAndAssetCtxs();
  const solCtx = solMeta[1][0];
  console.log('SOL price:', solCtx.markPx);
  console.log('SOL meta:', solMeta[0].universe[0]);
  
  // Try order with much larger notional
  const price = parseFloat(solCtx.markPx);
  const size = 0.1; // 0.1 SOL
  const notional = size * price;
  
  console.log('\nTrying: 0.1 SOL (notional: $' + notional.toFixed(2) + ')');
  
  try {
    const result = await sdk.exchange.placeOrder({
      coin: 'SOL-PERP',
      is_buy: true,
      sz: size,
      limit_px: Math.ceil(price),
      order_type: { limit: { tif: 'Gtc' } },
      reduce_only: false,
    });
    console.log('Result:', JSON.stringify(result, null, 2));
  } catch (err: any) {
    console.error('Error:', err.message);
  }
  
  // Also try BTC with tiny size
  console.log('\nTrying BTC with minimum size...');
  const btcCtx = solMeta[1][3];
  const btcPrice = parseFloat(btcCtx.markPx);
  
  // BTC has 5 decimals, minimum is 0.00001 BTC
  const btcSize = 0.0002; // ~ at 75k
  console.log('BTC price:', btcPrice);
  console.log('BTC size:', btcSize, 'notional:', btcSize * btcPrice);
  
  try {
    const result = await sdk.exchange.placeOrder({
      coin: 'BTC-PERP',
      is_buy: true,
      sz: btcSize,
      limit_px: Math.ceil(btcPrice),
      order_type: { limit: { tif: 'Gtc' } },
      reduce_only: false,
    });
    console.log('BTC Result:', JSON.stringify(result, null, 2));
  } catch (err: any) {
    console.error('BTC Error:', err.message);
  }
}

main().catch(console.error);
