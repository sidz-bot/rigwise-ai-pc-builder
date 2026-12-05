// Turns understood requirements into the reply the page shows.
// Shared by the server and the one-file demo.
import { recommend } from './builder.js';
import { profiles } from './profiles.js';
import { details } from './details.js';
import { usablePrices, storeOffers, withStoreOffers } from './prices.js';
import { wantedPeripherals, pickPeripherals } from './peripherals.js';

export const INR_PER_USD = 90; // rough conversion for display, not a live rate

export function buildReply(needs, input, engine, aiFailed, feed = null, storeFeed = null) {
  const currency = input.currency === 'INR' ? 'INR' : 'USD';
  // The budget box wins over a budget written in the description.
  const budget = Number(input.budget) > 0 ? { amount: Number(input.budget), currency } : needs.budget;
  const budgetUsd = budget
    ? ((budget.currency ?? currency) === 'INR' ? budget.amount / INR_PER_USD : budget.amount) // not rounded, so ₹2,50,000 stays ₹2,50,000
    : null;

  // Store listings are in rupees, so they are used when rupees are shown.
  const offers = currency === 'INR' ? storeOffers(storeFeed, INR_PER_USD) : {};
  const prices = usablePrices(Object.keys(offers).length ? withStoreOffers(feed, offers) : feed, currency, INR_PER_USD);
  // A budget the user gave covers peripherals too; an assumed one is for the PC alone.
  const kinds = wantedPeripherals(input.peripherals);
  const typical = Math.max(...needs.useCases.map((id) => profiles[id].budget));
  const extras = pickPeripherals(kinds, needs.useCases, budgetUsd ?? typical, prices.usd);
  const pcBudget = budgetUsd == null ? null : Math.max(budgetUsd - extras.cost, 1);
  const result = recommend({ ...needs, budgetUsd: pcBudget }, prices.usd);
  if (result.ok && currency === 'INR') {
    result.warnings = result.warnings.map((w) => w.replace(/\$(\d+) over/, (m, usd) => `₹${(Number(usd) * INR_PER_USD).toLocaleString('en-IN')} over`));
  }
  if (result.ok) {
    result.budgetUsd += extras.cost;
    for (const option of result.options) {
      option.parts.push(...extras.items.map((item) => ({ ...item })));
      option.extrasTotal = extras.cost;
      option.total += extras.cost;
    }
  }
  for (const option of result.options ?? []) {
    for (const part of option.parts) {
      part.info = details[part.id];
      part.live = prices.live[part.id] ?? null;
    }
  }

  return {
    ...result,
    engine,
    aiFailed,
    liveCount: Object.keys(prices.live).length,
    priceCurrency: Object.keys(storeFeed?.items ?? {}).length ? 'INR' : feed?.currency ?? null,
    offers,
    stores: Object.fromEntries(Object.entries(storeFeed?.stores ?? {})
      .map(([id, s]) => [id, { name: s.name, ok: Boolean(s.ok), checkedAt: s.checkedAt ?? null }])),
    currency,
    rate: currency === 'INR' ? INR_PER_USD : 1,
    // Lets the page offer swaps that keep the build compatible.
    rules: {
      minRamGb: result.needs?.ramGb ?? 0, minVramGb: result.needs?.vramGb ?? 0, minStorageGb: result.needs?.storageGb ?? 0,
      cuda: Boolean(result.cuda), quiet: Boolean(needs.quiet), compact: Boolean(needs.compact), wifi: Boolean(needs.wifi),
    },
    prices: prices.usd,
    livePrices: prices.live,
    understood: {
      summary: needs.summary,
      useCases: needs.useCases.map((id) => profiles[id].label),
      preferences: ['quiet', 'compact', 'wifi'].filter((k) => needs[k]),
    },
  };
}
