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
  
  // Check user state first
  const address = '0xaAf30AcC4c492f328ceA12602b682a8a271FD240';
  const state = await sdk.info.perpetuals.getClearinghouseState(address);
  console.log('Account state:');
  console.log('- accountValue:', state.marginSummary.accountValue);
  console.log('- totalRawUsd:', state.marginSummary.totalRawUsd);
  console.log('- totalMarginUsed:', state.marginSummary.totalMarginUsed);
  console.log('- withdrawable:', state.withdrawable);
  console.log('- crossMarginSummary:', JSON.stringify(state.crossMarginSummary, null, 2));
  console.log('- crossMaintenanceMarginUsed:', state.crossMaintenanceMarginUsed);
  
  // Try setting leverage first
  console.log('\nSetting leverage to 5x for ETH...');
  try {
    const levResult = await sdk.exchange.updateLeverage({
      asset: 4, // ETH index
      isCross: true,
      leverage: 5,
    });
    console.log('Leverage result:', JSON.stringify(levResult, null, 2));
  } catch (err) {
    console.error('Leverage error:', err);
  }
  
  // Now try the order
  const meta = await sdk.info.perpetuals.getMetaAndAssetCtxs();
  const ethIdx = meta[0].universe.findIndex(u => u.name === 'ETH-PERP');
  const price = parseFloat(meta[1][ethIdx].markPx);
  const szDecimals = meta[0].universe[ethIdx].szDecimals;
  
  const roundedPrice = Math.ceil(price);
  const notional = 20;
  const rawSize = notional / price;
  const multiplier = Math.pow(10, szDecimals);
  const size = Math.floor(rawSize * multiplier) / multiplier;
  
  console.log('\nPlacing order: size=', size, 'price=', roundedPrice);
  try {
    const result = await sdk.exchange.placeOrder({
      coin: 'ETH-PERP',
      is_buy: true,
      sz: size,
      limit_px: roundedPrice,
      order_type: { limit: { tif: 'Gtc' } },
      reduce_only: false,
    });
    console.log('Order result:', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Order error:', err);
  }
}

main().catch(console.error);
