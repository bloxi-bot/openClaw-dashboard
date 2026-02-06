import 'dotenv/config';
import { Configuration, OrderApi } from 'zklighter-sdk';

const BASE_URL = 'https://mainnet.zklighter.elliot.ai';
const config = new Configuration({ basePath: BASE_URL });
const orderApi = new OrderApi(config);

async function main() {
  const { data } = await orderApi.orderBooks();
  for (const market of data.order_books || []) {
    const { data: details } = await orderApi.orderBookDetails(market.market_id);
    const spec = details.order_book_details?.[0];
    console.log(`${market.symbol} (ID: ${market.market_id})`);
    console.log(`  Size Decimals: ${spec?.size_decimals}`);
    console.log(`  Price Decimals: ${spec?.price_decimals}`);
    console.log(`  Min Base: ${spec?.min_base_amount}`);
    console.log('');
  }
}

main().catch(console.error);
