// Stops the daily job when no store could be read today, so the website keeps
// its last good prices instead of being rebuilt on old or missing data.
import { readFileSync } from 'node:fs';

const file = process.env.STORE_PRICE_FILE || 'data/store-prices.json';
const feed = JSON.parse(readFileSync(file, 'utf8'));
const today = Date.now() - 6 * 3_600_000;
const read = Object.entries(feed.stores ?? {}).filter(([, s]) => s.ok && Date.parse(s.checkedAt) > today);
const skipped = Object.entries(feed.stores ?? {}).filter(([, s]) => !s.ok).map(([, s]) => `${s.name} (${s.error})`);

console.log(`Stores read today: ${read.map(([, s]) => `${s.name} ${s.found}`).join(', ') || 'none'}`);
if (skipped.length) console.log(`Skipped: ${skipped.join(', ')}`);
if (!read.length) {
  console.error('No store could be read today. The website was not updated.');
  process.exit(1);
}
