import 'dotenv/config';
import { getLighterClient } from '../lib/lighter.js';

const client = getLighterClient();

async function main() {
  console.log('Opening test positions ($1350 each)...\n');
  
  for (const asset of ['BTC', 'ETH', 'SOL']) {
    const marketData = await client.getMarketData(asset);
    const price = marketData.price;
    const size = 1350 / price;
    
    console.log(`LONG ${asset} @ $${price.toFixed(2)} | Size: ${size.toFixed(6)} units | Notional: $1,350`);
    
    const result = await client.placeMarketOrder({
      asset,
      isBuy: true,
      size,
      slippage: 0.02,
    });
    
    console.log(`→ ${result.status} | Order: ${result.orderId?.slice(0,16) || 'n/a'}...\n`);
    await new Promise(r => setTimeout(r, 2000));
  }
  
  console.log('✅ All positions opened! Check your dashboard.\n');
  console.log('Closing in 2 minutes...');
  
  await new Promise(r => setTimeout(r, 120000));
  
  console.log('\nClosing positions...\n');
  
  for (const asset of ['BTC', 'ETH', 'SOL']) {
    const result = await client.closePosition(asset);
    console.log(`Close ${asset}: ${result.status}`);
    await new Promise(r => setTimeout(r, 2000));
  }
  
  console.log('\n✅ Done!');
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
