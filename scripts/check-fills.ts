import { config } from 'dotenv';
config();

const TESTNET_API = 'https://api.hyperliquid-testnet.xyz';
const ADDRESS = '0xaAf30AcC4c492f328ceA12602b682a8a271FD240';

async function main() {
  // Check recent fills
  const fillsRes = await fetch(`${TESTNET_API}/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'userFills',
      user: ADDRESS,
    }),
  });
  
  const fills = await fillsRes.json() as Array<{
    coin: string;
    px: string;
    sz: string;
    side: string;
    time: number;
    fee: string;
  }>;
  
  console.log('Recent fills:');
  for (const fill of fills.slice(0, 5)) {
    const date = new Date(fill.time);
    console.log(`  ${fill.side} ${fill.sz} ${fill.coin} @ $${fill.px} (${date.toISOString()})`);
  }
  
  // Check positions again
  const posRes = await fetch(`${TESTNET_API}/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'clearinghouseState',
      user: ADDRESS,
    }),
  });
  
  const state = await posRes.json() as {
    marginSummary: { accountValue: string };
    assetPositions: Array<{ position: { coin: string; szi: string; entryPx: string } }>;
  };
  
  console.log(`\nAccount value: $${parseFloat(state.marginSummary?.accountValue || '0').toFixed(2)}`);
  console.log('Positions:');
  for (const pos of state.assetPositions || []) {
    const p = pos.position;
    console.log(`  ${p.coin}: ${p.szi} @ $${p.entryPx}`);
  }
  
  // Check open orders
  const ordersRes = await fetch(`${TESTNET_API}/info`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'openOrders',
      user: ADDRESS,
    }),
  });
  
  const orders = await ordersRes.json() as Array<{
    coin: string;
    limitPx: string;
    sz: string;
    side: string;
  }>;
  
  console.log(`\nOpen orders: ${orders.length}`);
  for (const order of orders) {
    console.log(`  ${order.side} ${order.sz} ${order.coin} @ $${order.limitPx}`);
  }
}

main();
