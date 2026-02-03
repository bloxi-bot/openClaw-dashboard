import { config } from 'dotenv';
config();

const TESTNET_API = 'https://api.hyperliquid-testnet.xyz';

async function main() {
  const res = await fetch(`${TESTNET_API}/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'meta' }),
  });
  
  const data = await res.json() as { universe: Array<{ name: string; szDecimals: number; maxLeverage?: number }> };
  
  // Find BTC and ETH
  for (const asset of data.universe) {
    if (['BTC', 'ETH', 'SOL'].includes(asset.name)) {
      console.log(`${asset.name}: szDecimals=${asset.szDecimals}, maxLeverage=${asset.maxLeverage}`);
    }
  }
  
  // Also check asset contexts for price precision
  const ctxRes = await fetch(`${TESTNET_API}/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
  });
  
  const [meta, ctxs] = await ctxRes.json() as [
    { universe: Array<{ name: string }> },
    Array<{ markPx: string }>
  ];
  
  for (let i = 0; i < meta.universe.length; i++) {
    const name = meta.universe[i].name;
    if (['BTC', 'ETH', 'SOL'].includes(name)) {
      console.log(`${name} markPx format: ${ctxs[i].markPx}`);
    }
  }
}

main();
