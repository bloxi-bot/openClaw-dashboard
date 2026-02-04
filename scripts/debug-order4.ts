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
  
  // Try SDK's built-in methods
  console.log('Trying SDK market buy...');
  try {
    // Use SDK's marketOpen which handles everything
    const result = await sdk.exchange.marketOpen({
      coin: 'ETH-PERP',
      is_buy: true,
      sz: 0.01, // 0.01 ETH
      slippage: 0.05,
    });
    console.log('Market open result:', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Market open error:', err.message);
  }
  
  // Try with lower leverage explicitly
  console.log('\nTrying to update isolated margin...');
  try {
    const result = await sdk.exchange.updateIsolatedMargin({
      coin: 'ETH-PERP',
      is_buy: true,
      ntli: 10, //  isolated margin
    });
    console.log('Isolated margin result:', JSON.stringify(result, null, 2));
  } catch (err) {
    console.error('Isolated margin error:', err.message);
  }
}

main().catch(console.error);
