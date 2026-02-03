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
  
  // Test getMetaAndAssetCtxs
  const metaAndCtxs = await sdk.info.perpetuals.getMetaAndAssetCtxs(true); // raw response
  
  console.log('Type of response:', typeof metaAndCtxs);
  console.log('Is array:', Array.isArray(metaAndCtxs));
  
  if (Array.isArray(metaAndCtxs)) {
    console.log('Response[0] keys:', Object.keys(metaAndCtxs[0]));
    console.log('Response[1] type:', typeof metaAndCtxs[1]);
    console.log('Response[1] length:', metaAndCtxs[1]?.length);
    
    // Find ETH
    const ethIdx = metaAndCtxs[0].universe.findIndex((u: any) => u.name === 'ETH');
    console.log('ETH index:', ethIdx);
    
    if (ethIdx >= 0) {
      console.log('ETH meta:', metaAndCtxs[0].universe[ethIdx]);
      console.log('ETH ctx:', metaAndCtxs[1][ethIdx]);
    }
  } else {
    console.log('Response keys:', Object.keys(metaAndCtxs));
    console.log('Sample:', JSON.stringify(metaAndCtxs, null, 2).slice(0, 1000));
  }
}

main();
