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
  
  const address = '0xaAf30AcC4c492f328ceA12602b682a8a271FD240';
  
  // Check spot balances
  console.log('Checking spot balances...');
  const spotState = await sdk.info.spot.getSpotClearinghouseState(address);
  console.log('Spot state:', JSON.stringify(spotState, null, 2));
  
  // Check perp balances
  console.log('\nChecking perp balances...');
  const perpState = await sdk.info.perpetuals.getClearinghouseState(address);
  console.log('Perp margin summary:', JSON.stringify(perpState.marginSummary, null, 2));
  console.log('Withdrawable:', perpState.withdrawable);
}

main().catch(console.error);
