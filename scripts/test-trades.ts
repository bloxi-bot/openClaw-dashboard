import 'dotenv/config';
import { getLighterClient } from '../lib/lighter.js';

const client = getLighterClient();
const assets = ['BTC', 'ETH', 'SOL'];

async function main() {
  console.log('Opening test positions...\n');
  
  for (const asset of assets) {
    const marketData = await client.getMarketData(asset);
    const price = marketData.price;
    const size = 1350 / price; // $1350 notional
    
    console.log(`Opening LONG ${asset} @ $${price.toFixed(2)} | Size: ${size.toFixed(4)} units`);
    
    const result = await client.placeMarketOrder({
      asset,
      isBuy: true,
      size,
      slippage: 0.02,
    });
    
    console.log(`${asset}: ${result.status} | Order: ${result.orderId?.slice(0,20) || 'n/a'}...\n`);
    await new Promise(r => setTimeout(r, 1500));
  }
  
  console.log('All positions opened! Waiting 2 minutes...\n');
  await new Promise(r => setTimeout(r, 120000));
  
  console.log('Closing all positions...\n');
  
  for (const asset of assets) {
    console.log(`Closing ${asset}...`);
    const result = await client.closePosition(asset);
    console.log(`${asset}: ${result.status}\n`);
    await new Promise(r => setTimeout(r, 1500));
  }
  
  console.log('Done!');
  await client.close();
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
