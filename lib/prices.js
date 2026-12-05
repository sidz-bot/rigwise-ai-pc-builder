// Decides which fetched store prices are good enough to use.
// Shared by the server and the one-file demo.
import * as catalog from './catalog.js';

const MAX_AGE_DAYS = 30;

const samples = Object.fromEntries(
  Object.values(catalog).flat().map((part) => [part.id, part.price]),
);

// A price far from our estimate is more likely a wrong listing than a real deal.
export function plausible(id, usd) {
  const sample = samples[id];
  return sample > 0 && usd >= sample * 0.4 && usd <= sample * 2.5;
}

// feed: { currency, items: { id: { amount, store, url, checkedAt } } }
// Returns the usable prices for the currency being shown, converted to USD for the builder.
export function usablePrices(feed, currency, inrPerUsd, now = Date.now()) {
  const usd = {};
  const live = {};
  if (!feed || feed.currency !== currency) return { usd, live };
  const rate = currency === 'INR' ? inrPerUsd : 1;
  for (const [id, item] of Object.entries(feed.items ?? {})) {
    const age = now - Date.parse(item.checkedAt);
    if (!(item.amount > 0) || !(age < MAX_AGE_DAYS * 86_400_000) || !plausible(id, item.amount / rate)) continue;
    usd[id] = item.amount / rate;
    live[id] = { amount: item.amount, store: item.store, url: item.url, checkedAt: item.checkedAt };
  }
  // The 8TB option is two of the 4TB drive.
  if (usd['ssd-4t']) {
    usd['ssd-8t'] = usd['ssd-4t'] * 2;
    live['ssd-8t'] = { ...live['ssd-4t'], amount: live['ssd-4t'].amount * 2 };
  }
  return { usd, live };
}
