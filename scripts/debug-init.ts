import 'dotenv/config';
import { getLighterClient } from '../lib/lighter.js';

async function main() {
  console.log('Initializing Lighter client...');
  const client = getLighterClient();
  
  // Force initialization
  const btcData = await client.getMarketData('BTC');
  console.log('\nBTC market data:', btcData);
  
  const ethData = await client.getMarketData('ETH');
  console.log('ETH market data:', ethData);
  
  const solData = await client.getMarketData('SOL');
  console.log('SOL market data:', solData);
}

main().catch(console.error);
