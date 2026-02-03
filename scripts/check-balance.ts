/**
 * Check Hyperliquid testnet wallet balance
 */

import { config } from 'dotenv';
import { ethers } from 'ethers';

config();

const TESTNET_API = 'https://api.hyperliquid-testnet.xyz';

async function main() {
  const privateKey = process.env.HYPERLIQUID_PRIVATE_KEY;
  
  if (!privateKey) {
    console.error('No HYPERLIQUID_PRIVATE_KEY in .env');
    process.exit(1);
  }
  
  const wallet = new ethers.Wallet(privateKey);
  const address = wallet.address;
  
  console.log('═══════════════════════════════════════');
  console.log('     Hyperliquid Testnet Wallet Check   ');
  console.log('═══════════════════════════════════════');
  console.log(`Address: ${address}`);
  console.log('');
  
  try {
    // Check clearinghouse state
    const response = await fetch(`${TESTNET_API}/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'clearinghouseState',
        user: address,
      }),
    });
    
    if (!response.ok) {
      console.log('Status: Not registered on testnet');
      console.log('');
      console.log('To get started:');
      console.log('1. Go to https://app.hyperliquid-testnet.xyz');
      console.log('2. Connect your wallet');
      console.log('3. Request testnet funds from the faucet');
      return;
    }
    
    const data = await response.json();
    
    console.log('Account Status:');
    console.log(`  Equity: $${parseFloat(data.marginSummary?.accountValue || '0').toFixed(2)}`);
    console.log(`  Available: $${parseFloat(data.withdrawable || '0').toFixed(2)}`);
    console.log(`  Margin Used: $${parseFloat(data.marginSummary?.totalMarginUsed || '0').toFixed(2)}`);
    console.log('');
    
    if (data.assetPositions?.length > 0) {
      console.log('Open Positions:');
      for (const pos of data.assetPositions) {
        const p = pos.position;
        console.log(`  ${p.coin}: ${parseFloat(p.szi).toFixed(4)} @ $${parseFloat(p.entryPx).toFixed(2)}`);
      }
    } else {
      console.log('Open Positions: None');
    }
    
  } catch (err) {
    console.error('Error:', err);
  }
}

main();
