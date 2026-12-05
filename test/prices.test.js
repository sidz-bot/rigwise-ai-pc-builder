// Uses a pretend price service on this computer: no account, no cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as c from '../lib/catalog.js';
import { matchesPart, refreshPrices, loadFeed, settings, searchableParts } from '../lib/price-feed.js';
import { buildReply } from '../lib/respond.js';
import { parseWithKeywords } from '../lib/keywords.js';

const part = (id) => Object.values(c).flat().find((p) => p.id === id);

test('only accepts listings for the exact part', () => {
  assert.ok(matchesPart(part('r5-7600'), 'AMD Ryzen 5 7600 Desktop Processor'));
  assert.ok(!matchesPart(part('r5-7600'), 'AMD Ryzen 5 7600X Desktop Processor'));
  assert.ok(!matchesPart(part('r5-7600'), 'Used AMD Ryzen 5 7600'));
  assert.ok(!matchesPart(part('r5-7600'), 'AMD Ryzen 5 7600 + B650 motherboard combo'));
  assert.ok(matchesPart(part('rtx-5070'), 'MSI GeForce RTX 5070 12 GB Ventus'));
  assert.ok(!matchesPart(part('rtx-5070'), 'MSI GeForce RTX 5070 Ti 12GB'));
  assert.ok(matchesPart(part('d4-16'), 'Corsair Vengeance LPX 16 GB (2 x 8GB) DDR4 3200MHz'));
  assert.ok(!matchesPart(part('b760m'), 'MSI PRO B760M-P WIFI DDR4'));
  for (const p of searchableParts()) assert.ok(matchesPart(p, p.name), p.name);
});

test('fetches, saves and uses live prices within the monthly limit', async (t) => {
  const queries = [];
  const fake = createServer((req, res) => {
    const q = new URL(req.url, 'http://x').searchParams;
    queries.push(q);
    const found = searchableParts().find((p) => p.name === q.get('q'));
    const rupees = found.price * 100;
    const offer = (amount, source) => ({ title: found.name, source, price: `₹${amount}`, extracted_price: amount, product_link: 'https://example.com/offer' });
    res.writeHead(200, { 'content-type': 'application/json' });
    // The first offer is a silly price that must be ignored.
    res.end(JSON.stringify({ shopping_results: [offer(5, 'Bait'), offer(rupees, 'Test Store')] }));
  });
  fake.listen(0, '127.0.0.1');
  await once(fake, 'listening');
  const dir = await mkdtemp(join(tmpdir(), 'rigwise-'));
  t.after(async () => { fake.close(); await rm(dir, { recursive: true, force: true }); });
  const file = pathToFileURL(dir + sep + 'prices.json');
  const config = settings({ SERPAPI_KEY: 'dummy-test-value', PRICE_MAX_PER_RUN: '100', PRICE_MONTHLY_LIMIT: '90', RIGWISE_PRICE_URL: `http://127.0.0.1:${fake.address().port}/search.json` });

  const total = searchableParts().length;
  const first = await refreshPrices({ config, file });
  assert.equal(first.updated, total);
  assert.equal(queries[0].get('gl'), 'in');
  assert.equal((await refreshPrices({ config, file })).searched, 0); // still fresh

  const later = new Date(Date.now() + 11 * 86_400_000);
  if (later.getUTCMonth() === new Date().getUTCMonth()) {
    assert.equal((await refreshPrices({ config, file, now: later })).searched, 90 - total); // limit reached
  }

  const feed = await loadFeed(file);
  const needs = parseWithKeywords('gaming pc');
  const live = buildReply(needs, { currency: 'INR' }, 'keywords', false, feed);
  const main = live.options.find((o) => o.tier === 'Recommended');
  for (const p of main.parts.filter((x) => x.price > 0)) {
    assert.equal(p.live.store, 'Test Store');
    assert.equal(Math.round(p.price * 90), p.live.amount);
  }
  assert.ok(live.liveCount > 0);
  // Rupee prices are not converted into dollars.
  assert.equal(buildReply(needs, { currency: 'USD' }, 'keywords', false, feed).liveCount, 0);
});

test('does nothing without a key', async () => {
  assert.match((await refreshPrices({ config: settings({}) })).skipped, /SERPAPI_KEY/);
});
