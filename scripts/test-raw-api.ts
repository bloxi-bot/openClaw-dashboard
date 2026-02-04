import { ethers } from 'ethers';
import { config } from 'dotenv';
config();

// Build a raw order using ethers signing
const TESTNET_API = 'https://api.hyperliquid-testnet.xyz';

async function main() {
  const privateKey = process.env.HYPERLIQUID_PRIVATE_KEY!;
  const wallet = new ethers.Wallet(privateKey);
  const address = wallet.address;
  
  console.log('Wallet:', address);
  
  // Get nonce
  const nonceRes = await fetch(TESTNET_API + '/info', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'userNonSequentialNonces', user: address })
  });
  const nonceData = await nonceRes.json();
  console.log('Nonce data:', nonceData);
  
  // Check account
  const stateRes = await fetch(TESTNET_API + '/info', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'clearinghouseState', user: address })
  });
  const state = await stateRes.json();
  console.log('Account value:', state.marginSummary.accountValue);
  console.log('Withdrawable:', state.withdrawable);
  
  // Try the exchange endpoint directly to see what error we get
  // This will likely fail without proper signing, but let's see
  const orderPayload = {
    action: {
      type: 'order',
      orders: [{
        a: 4, // ETH asset index
        b: true, // is_buy
        p: '2200', // price
        s: '0.01', // size
        r: false, // reduce_only
        t: { limit: { tif: 'Gtc' } }
      }],
      grouping: 'na'
    },
    nonce: Date.now(),
    signature: null // Would need proper EIP-712 signing
  };
  
  console.log('\nOrder payload structure:', JSON.stringify(orderPayload.action, null, 2));
  console.log('\nNote: This shows the expected format. Full signing required for actual execution.');
}

main().catch(console.error);
