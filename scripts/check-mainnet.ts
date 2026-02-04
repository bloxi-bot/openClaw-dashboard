import { Hyperliquid } from 'hyperliquid';
import { Wallet } from 'ethers';
import { config } from 'dotenv';
config();

async function main() {
  const pk = process.env.HYPERLIQUID_PRIVATE_KEY;
  const wallet = new Wallet(pk as string);
  const address = wallet.address;
  
  const sdk = new Hyperliquid({
    privateKey: pk,
    testnet: false,
    enableWs: false,
  });
  await sdk.connect();
  
  console.log('MAINNET Balance Check');
  console.log('API Wallet:', address);
  
  const state = await sdk.info.perpetuals.getClearinghouseState(address);
  console.log('Equity: $' + state.marginSummary.accountValue);
  console.log('Available: $' + state.withdrawable);
}
main().catch(console.error);
