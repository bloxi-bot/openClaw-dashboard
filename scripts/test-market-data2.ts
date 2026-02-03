import { config } from 'dotenv';
import { Hyperliquid } from 'hyperliquid';

config();

async function main() {
  const sdk = new Hyperliquid({
    privateKey: process.env.HYPERLIQUID_PRIVATE_KEY,
    testnet: true,
    enableWs: false,
  });
  
  await sdk.connect();
  
  // Test with rawResponse=false (processed)
  const processed = await sdk.info.perpetuals.getMetaAndAssetCtxs(false);
  
  console.log('Processed type:', typeof processed);
  console.log('Is array:', Array.isArray(processed));
  
  if (Array.isArray(processed)) {
    console.log('Array structure same as raw');
    const ethIdx = processed[0].universe.findIndex((u: any) => u.name === 'ETH-PERP');
    console.log('ETH-PERP index:', ethIdx);
    const ethIdx2 = processed[0].universe.findIndex((u: any) => u.name === 'ETH');
    console.log('ETH index:', ethIdx2);
  } else {
    console.log('Keys:', Object.keys(processed));
  }
}

main();
