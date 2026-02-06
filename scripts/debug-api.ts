import 'dotenv/config';
import { Configuration, OrderApi } from 'zklighter-sdk';

const BASE_URL = 'https://mainnet.zklighter.elliot.ai';
const config = new Configuration({ basePath: BASE_URL });
const orderApi = new OrderApi(config);

async function main() {
  console.log('Fetching order books...');
  const { data } = await orderApi.orderBooks();
  
  const targets = ['BTC', 'ETH', 'SOL'];
  
  for (const market of data.order_books || []) {
    if (!targets.includes(market.symbol)) continue;
    
    console.log(`\n${market.symbol} (market_id: ${market.market_id})`);
    
    try {
      const { data: details } = await orderApi.orderBookDetails(market.market_id);
      const spec = details.order_book_details?.[0];
      console.log('  size_decimals:', spec?.size_decimals);
      console.log('  price_decimals:', spec?.price_decimals);
      console.log('  min_base_amount:', spec?.min_base_amount);
    } catch (err: any) {
      console.log('  ERROR:', err.message || err);
    }
  }
}

main().catch(console.error);
