// Reads current prices from the stores' own websites once: npm run store-prices
// Takes several minutes, because each store gets one request every few seconds.
import { refreshStorePrices, storeSettings } from './lib/store-prices.js';

const config = { ...storeSettings(), maxAgeHours: Number(process.env.STORE_PRICE_HOURS) || 0 };
console.log(`Checking ${config.stores.map((s) => s.name).join(', ')}…`);
const result = await refreshStorePrices({ config, log: (line) => console.log(line) });
console.log(result);
