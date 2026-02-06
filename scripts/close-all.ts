import 'dotenv/config';
import { getLighterClient } from '../lib/lighter.js';

const client = getLighterClient();

async function main() {
  console.log('Closing all positions...\n');
  
  for (const asset of ['BTC', 'ETH', 'SOL']) {
    console.log(`Closing ${asset}...`);
    const result = await client.closePosition(asset);
    console.log(`${asset}: ${result.status}\n`);
    await new Promise(r => setTimeout(r, 2000));
  }
  
  console.log('Done!');
  await client.close();
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });
