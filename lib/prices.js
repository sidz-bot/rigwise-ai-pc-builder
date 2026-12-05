// Decides which fetched store prices are good enough to use.
// Shared by the server and the one-file demo.
import * as catalog from './catalog.js';
import { matchesPart } from './match.js';

const MAX_AGE_DAYS = 30;

const partById = new Map(Object.values(catalog).flat().map((part) => [part.id, part]));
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
      && plausible(id, o.amount / inrPerUsd, 0.35, 4)
      && (!partById.has(id) || !o.title || matchesPart(partById.get(id), o.title)));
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
// Returns the usable prices in USD for the builder. Rupee prices are also used when dollars
// are shown (converted); dollar prices are not shown as rupees.
export function usablePrices(feed, currency, inrPerUsd, now = Date.now()) {
  const usd = {};
  const live = {};
  if (!feed || (feed.currency !== currency && feed.currency !== 'INR')) return { usd, live };
  const rate = feed.currency === 'INR' ? inrPerUsd : 1;
  for (const [id, item] of Object.entries(feed.items ?? {})) {
    const age = now - Date.parse(item.checkedAt);
    if (!(item.amount > 0) || !(age < MAX_AGE_DAYS * 86_400_000) || !plausible(id, item.amount / rate, item.fromStore ? 0.35 : 0.4, item.fromStore ? 4 : 2.5)) continue;
    usd[id] = item.amount / rate;
    live[id] = { amount: item.amount, store: item.store, url: item.url, checkedAt: item.checkedAt };
  }
  // Some options are two of another part (two 4TB drives, two 16GB sticks).
  for (const part of pairs()) {
    if (!usd[part.pairOf] || usd[part.id]) continue;
    usd[part.id] = usd[part.pairOf] * 2;
    live[part.id] = { ...live[part.pairOf], amount: live[part.pairOf].amount * 2 };
  }
  return { usd, live };
}

const allParts = () => Object.values(catalog).flatMap((x) => [].concat(x));
const pairs = () => allParts().filter((p) => p.pairOf);

// Store listings for a pair are the listings for one, doubled.
export function withPairOffers(offers) {
  const out = { ...offers };
  for (const part of pairs()) {
    if (out[part.id] || !offers[part.pairOf]) continue;
    out[part.id] = offers[part.pairOf].map((o) => ({ ...o, amount: o.amount * 2, title: `2 × ${o.title}` }));
  }
  return out;
}

const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return null;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

// Parts no store has in stock: scale the sample price by how far real store prices sit from
// the sample prices for that kind of part, so an out-of-date sample never looks cheap.
// Uses the median for the kind of part when two or more are known, otherwise the median of all.
export function storeEstimates(offers, inrPerUsd) {
  const best = (id) => offers[id]?.find((o) => o.inStock);
  const kinds = Object.entries(catalog).map(([kind, list]) => [kind, [].concat(list).filter((p) => p.price > 0)]);
  const ratios = Object.fromEntries(kinds.map(([kind, list]) => [kind,
    list.filter((p) => !p.pairOf && best(p.id)).map((p) => best(p.id).amount / inrPerUsd / p.price)]));
  const overall = median(Object.values(ratios).flat());
  const usd = {};
  const factor = {};
  if (!overall) return { usd, factor };
  for (const [kind, list] of kinds) {
    const scale = ratios[kind].length >= 2 ? median(ratios[kind]) : overall;
    factor[kind] = Math.round(scale * 100) / 100;
    for (const p of list) {
      if (!best(p.id)) usd[p.id] = (Math.round((p.price * scale * inrPerUsd) / 100) * 100) / inrPerUsd; // whole ₹100s
    }
  }
  return { usd, factor };
}
