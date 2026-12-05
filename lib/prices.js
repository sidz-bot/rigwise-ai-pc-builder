// Decides which fetched store prices are good enough to use.
// Shared by the server and the one-file demo.
import * as catalog from './catalog.js';

const MAX_AGE_DAYS = 30;

const samples = Object.fromEntries(
  Object.values(catalog).flat().map((part) => [part.id, part.price]),
);

// A price far from our estimate is more likely a wrong listing than a real deal.
export function plausible(id, usd, low = 0.4, high = 2.5) {
  const sample = samples[id];
  return sample > 0 && usd >= sample * low && usd <= sample * high;
}

// Store listings: { items: { id: [{ store, storeName, title, amount, inStock, url, checkedAt }] } }
// Returns fresh, believable listings per part, in stock and cheapest first.
// They come from the store itself, so a wider range than search results is accepted.
export function storeOffers(storeFeed, inrPerUsd, now = Date.now()) {
  const offers = {};
  for (const [id, list] of Object.entries(storeFeed?.items ?? {})) {
    const fresh = list.filter((o) => o.amount > 0 && now - Date.parse(o.checkedAt) < MAX_AGE_DAYS * 86_400_000
      && plausible(id, o.amount / inrPerUsd, 0.35, 4));
    if (fresh.length) offers[id] = fresh.sort((a, b) => (b.inStock - a.inStock) || a.amount - b.amount);
  }
  return offers;
}

// Folds the cheapest in-stock store listing into a rupee price feed.
export function withStoreOffers(feed, offers) {
  const items = { ...(feed?.currency === 'INR' ? feed.items : {}) };
  for (const [id, list] of Object.entries(offers)) {
    const best = list.find((o) => o.inStock);
    if (best) items[id] = { amount: best.amount, store: best.storeName, url: best.url, checkedAt: best.checkedAt, fromStore: true };
  }
  return { currency: 'INR', items };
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
    if (!(item.amount > 0) || !(age < MAX_AGE_DAYS * 86_400_000) || !plausible(id, item.amount / rate, item.fromStore ? 0.35 : 0.4, item.fromStore ? 4 : 2.5)) continue;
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
