/**
 * Check asset indices on Hyperliquid testnet
 */

const TESTNET_API = 'https://api.hyperliquid-testnet.xyz';

async function main() {
  console.log('Checking Hyperliquid Testnet Asset Indices...\n');
  
  const response = await fetch(`${TESTNET_API}/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'meta' }),
  });
  
  const data = await response.json() as { universe: Array<{ name: string; szDecimals: number }> };
  
  console.log('First 20 assets:');
  data.universe.slice(0, 20).forEach((asset, idx) => {
    console.log(`  ${idx}: ${asset.name} (decimals: ${asset.szDecimals})`);
  });
  
  // Find BTC, ETH, SOL
  const btcIdx = data.universe.findIndex(a => a.name === 'BTC');
  const ethIdx = data.universe.findIndex(a => a.name === 'ETH');
  const solIdx = data.universe.findIndex(a => a.name === 'SOL');
  
  console.log(`\nKey assets:`);
  console.log(`  BTC: index ${btcIdx}`);
  console.log(`  ETH: index ${ethIdx}`);
  console.log(`  SOL: index ${solIdx}`);
}

main().catch(console.error);
