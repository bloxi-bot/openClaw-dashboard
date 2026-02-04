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
  const price = parseFloat(meta[1][ethIdx].markPx);
  const szDecimals = meta[0].universe[ethIdx].szDecimals;
  
  // Round price to whole number (ETH tick size is $1)
  const roundedPrice = Math.ceil(price);
  
  // Size with correct decimals
  const notional = 20;
  const rawSize = notional / price;
  const multiplier = Math.pow(10, szDecimals);
  const size = Math.floor(rawSize * multiplier) / multiplier;
  
  console.log('Price:', price, '-> Rounded:', roundedPrice);
  console.log('Size:', size, '(', szDecimals, 'decimals)');
  console.log('Notional:', size * roundedPrice);
  
  // Try order
  console.log('\nPlacing order...');
  try {
    const result = await sdk.exchange.placeOrder({
      coin: 'ETH-PERP',
      is_buy: true,
      sz: size,
      limit_px: roundedPrice,
      order_type: { limit: { tif: 'Gtc' } },
      reduce_only: false,
    });
    console.log('Result:', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Error:', err);
  }
}

main().catch(console.error);
