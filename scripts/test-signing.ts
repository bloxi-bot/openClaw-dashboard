/**
 * Debug the signing process
 */

import { config } from 'dotenv';
import { ethers, keccak256, Signature, toBeHex, zeroPadBytes } from 'ethers';
import { encode as msgpackEncode } from '@msgpack/msgpack';

config();

const TESTNET_API = 'https://api.hyperliquid-testnet.xyz';

async function main() {
  const privateKey = process.env.HYPERLIQUID_PRIVATE_KEY!;
  const wallet = new ethers.Wallet(privateKey);
  
  console.log('Wallet address:', wallet.address);
  
  // Test simple action
  const action = {
    type: 'order',
    orders: [{
      a: 4, // ETH
      b: true,
      p: '2400.00',
      s: '0.0100',
      r: false,
      t: { limit: { tif: 'Gtc' } },
    }],
    grouping: 'na',
  };
  
  const nonce = Date.now();
  const vaultAddress = null;
  
  // Pack action with msgpack
  const packed = msgpackEncode(action);
  console.log('Packed action length:', packed.length);
  console.log('Packed action (hex):', Buffer.from(packed).toString('hex'));
  
  // Nonce as 8 bytes big-endian
  const nonceBytes = new Uint8Array(8);
  let n = nonce;
  for (let i = 7; i >= 0; i--) {
    nonceBytes[i] = n & 0xff;
    n = Math.floor(n / 256);
  }
  console.log('Nonce:', nonce);
  console.log('Nonce bytes (hex):', Buffer.from(nonceBytes).toString('hex'));
  
  // Combine: packed + nonce + vault flag
  const combined = new Uint8Array(packed.length + 8 + 1);
  combined.set(packed, 0);
  combined.set(nonceBytes, packed.length);
  combined[packed.length + 8] = 0x00; // No vault
  
  console.log('Combined length:', combined.length);
  console.log('Combined (hex):', Buffer.from(combined).toString('hex'));
  
  // Keccak256 hash
  const hashHex = keccak256(combined);
  console.log('Hash:', hashHex);
  
  // Create phantom agent
  const phantomAgent = {
    source: 'b', // testnet
    connectionId: hashHex, // Pass as bytes32 hex string
  };
  
  console.log('Phantom agent:', phantomAgent);
  
  // EIP-712 domain
  const domain = {
    name: 'Exchange',
    version: '1',
    chainId: 1337,
    verifyingContract: '0x0000000000000000000000000000000000000000',
  };
  
  const types = {
    Agent: [
      { name: 'source', type: 'string' },
      { name: 'connectionId', type: 'bytes32' },
    ],
  };
  
  // Sign
  const signature = await wallet.signTypedData(domain, types, phantomAgent);
  console.log('Signature:', signature);
  
  const sig = Signature.from(signature);
  console.log('r:', sig.r);
  console.log('s:', sig.s);
  console.log('v:', sig.v);
  
  // Try to recover
  const recovered = ethers.verifyTypedData(domain, types, phantomAgent, signature);
  console.log('Recovered address:', recovered);
  console.log('Match:', recovered.toLowerCase() === wallet.address.toLowerCase());
  
  // Send to API
  const payload = {
    action,
    nonce,
    signature: { r: sig.r, s: sig.s, v: sig.v },
    vaultAddress: null,
  };
  
  console.log('\nSending to API...');
  
  const response = await fetch(`${TESTNET_API}/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  
  const result = await response.json();
  console.log('Response:', JSON.stringify(result, null, 2));
}

main();
