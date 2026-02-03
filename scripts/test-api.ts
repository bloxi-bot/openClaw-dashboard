/**
 * Test Hyperliquid API endpoints
 */

const TESTNET_API = 'https://api.hyperliquid-testnet.xyz';

async function testAPI() {
  console.log('Testing Hyperliquid Testnet API...\n');
  
  // Test 1: Get meta (markets list)
  console.log('1. Getting markets list...');
  try {
    const metaRes = await fetch(`${TESTNET_API}/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'meta' }),
    });
    const meta = await metaRes.json() as { universe: Array<{ name: string }> };
    console.log(`   Found ${meta.universe?.length || 0} markets`);
    console.log(`   First 5: ${meta.universe?.slice(0, 5).map(m => m.name).join(', ')}`);
  } catch (err) {
    console.log(`   ERROR: ${err}`);
  }
  
  // Test 2: Get market data
  console.log('\n2. Getting BTC market data...');
  try {
    const dataRes = await fetch(`${TESTNET_API}/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
    });
    const data = await dataRes.json() as [
      { universe: Array<{ name: string }> },
      Array<{ markPx: string; dayNtlVlm: string; funding: string }>
    ];
    
    const btcIdx = data[0].universe.findIndex(m => m.name === 'BTC');
    if (btcIdx >= 0) {
      const btc = data[1][btcIdx];
      console.log(`   BTC Price: $${parseFloat(btc.markPx).toFixed(2)}`);
      console.log(`   24h Volume: $${parseFloat(btc.dayNtlVlm).toFixed(0)}`);
      console.log(`   Funding: ${(parseFloat(btc.funding) * 100).toFixed(4)}%`);
    } else {
      console.log('   BTC not found in markets');
    }
  } catch (err) {
    console.log(`   ERROR: ${err}`);
  }
  
  // Test 3: Check wallet
  console.log('\n3. Checking wallet...');
  try {
    const walletRes = await fetch(`${TESTNET_API}/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'clearinghouseState',
        user: '0xaAf30AcC4c492f328ceA12602b682a8a271FD240',
      }),
    });
    const wallet = await walletRes.json() as { marginSummary?: { accountValue: string } };
    console.log(`   Equity: $${parseFloat(wallet.marginSummary?.accountValue || '0').toFixed(2)}`);
  } catch (err) {
    console.log(`   ERROR: ${err}`);
  }
  
  console.log('\nAPI Test Complete.');
}

testAPI();
