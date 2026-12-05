// Fetches due prices once: npm run prices
import { refreshPrices } from './lib/price-feed.js';

const result = await refreshPrices();
console.log(result);
if (result.error) process.exitCode = 1;
