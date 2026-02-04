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
  
  // Check what asset index the SDK thinks ETH-PERP is
  const info = sdk.info;
  const index = await info.getAssetIndex('ETH-PERP');
  console.log('ETH-PERP index from SDK:', index);
  
  // Get asset context to check margin requirements
  const metaAndCtx = await info.perpetuals.getMetaAndAssetCtxs();
  console.log('\nETH meta from SDK:');
  const ethMeta = metaAndCtx[0].universe.find(u => u.name === 'ETH-PERP' || u.name === 'ETH');
  console.log(ethMeta);
  
  // Check if there are any specific margin requirements
  console.log('\nMargin tables available:', Object.keys(metaAndCtx[0]).filter(k => k.includes('margin')));
}

main().catch(console.error);
