/**
 * Test with raw response debugging
 */

import { config } from 'dotenv';
import { ethers, keccak256, Signature } from 'ethers';
import { encode as msgpackEncode } from '@msgpack/msgpack';

config();

const TESTNET_API = 'https://api.hyperliquid-testnet.xyz';

function addressToBytes(address: string): Uint8Array {
  const hex = address.startsWith('0x') ? address.slice(2) : address;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.substring(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function numberToBytes(num: number, length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  for (let i = length - 1; i >= 0; i--) {
    bytes[i] = num & 0xff;
    num = Math.floor(num / 256);
  }
  return bytes;
}

function computeActionHash(action: unknown, vaultAddress: string | null, nonce: number): Uint8Array {
  const packed = msgpackEncode(action);
  const nonceBytes = numberToBytes(nonce, 8);
  
  const parts: Uint8Array[] = [new Uint8Array(packed), nonceBytes];
  
  if (vaultAddress === null) {
    parts.push(new Uint8Array([0x00]));
  } else {
    parts.push(new Uint8Array([0x01]));
    parts.push(addressToBytes(vaultAddress));
  }
  
  const totalLength = parts.reduce((sum, p) => sum + p.length, 0);
  const combined = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    combined.set(part, offset);
    offset += part.length;
  }
  
  const hashHex = keccak256(combined);
  return addressToBytes(hashHex.slice(2));
}

async function main() {
  const privateKey = process.env.HYPERLIQUID_PRIVATE_KEY!;
  const wallet = new ethers.Wallet(privateKey);
  const address = wallet.address;
  
  console.log(`Wallet: ${address}\n`);
  
  // Get ETH price and index
  const dataRes = await fetch(`${TESTNET_API}/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'metaAndAssetCtxs' }),
  });
  
  const [meta, ctxs] = await dataRes.json() as [
    { universe: Array<{ name: string; szDecimals: number }> },
    Array<{ markPx: string }>
  ];
  
  const ethIdx = meta.universe.findIndex(u => u.name === 'ETH');
  const ethDecimals = meta.universe[ethIdx].szDecimals;
  const ethPrice = parseFloat(ctxs[ethIdx].markPx);
  
  console.log(`ETH Index: ${ethIdx}, szDecimals: ${ethDecimals}, Price: $${ethPrice}`);
  
  // Create order action
  const size = 0.01;
  const price = ethPrice * 1.02; // 2% above for aggressive fill
  
  // Format per Hyperliquid spec
  const priceStr = parseFloat(price.toPrecision(5)).toFixed(2 - (ethDecimals - 4));
  const sizeStr = size.toFixed(ethDecimals);
  
  console.log(`Order: BUY ${sizeStr} ETH @ $${priceStr}`);
  
  const orderAction = {
    type: 'order',
    orders: [{
      a: ethIdx,
      b: true,
      p: priceStr,
      s: sizeStr,
      r: false,
      t: { limit: { tif: 'Gtc' } },
    }],
    grouping: 'na',
  };
  
  console.log('Order action:', JSON.stringify(orderAction, null, 2));
  
  const nonce = Date.now();
  
  // Sign
  const hash = computeActionHash(orderAction, null, nonce);
  const connectionIdHex = '0x' + Array.from(hash).map(b => b.toString(16).padStart(2, '0')).join('');
  
  const domain = {
    name: 'Exchange',
    version: '1',
    chainId: 1337,
    verifyingContract: '0x0000000000000000000000000000000000000000' as const,
  };
  
  const types = {
    Agent: [
      { name: 'source', type: 'string' },
      { name: 'connectionId', type: 'bytes32' },
    ],
  };
  
  const message = {
    source: 'b', // testnet
    connectionId: connectionIdHex,
  };
  
  const signature = await wallet.signTypedData(domain, types, message);
  const sig = Signature.from(signature);
  
  const payload = {
    action: orderAction,
    nonce,
    signature: { r: sig.r, s: sig.s, v: sig.v },
    vaultAddress: null,
  };
  
  console.log('\nSending order...');
  
  const response = await fetch(`${TESTNET_API}/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  
  const result = await response.json();
  console.log('\nRaw response:', JSON.stringify(result, null, 2));
  
  // Wait and check
  await new Promise(r => setTimeout(r, 2000));
  
  // Check fills
  const fillsRes = await fetch(`${TESTNET_API}/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'userFills', user: address }),
  });
  
  const fills = await fillsRes.json();
  console.log('\nRecent fills:', JSON.stringify(fills, null, 2));
}

main();
