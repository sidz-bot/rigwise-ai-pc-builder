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
  assert.ok(matchesPart(part('r5-7600'), 'AMD RYZEN 5 7600X 6 CORE UPTO 5.3GHZ AM5 PROCESSOR'));
  assert.ok(!matchesPart(part('r5-7600'), 'AMD Ryzen 5 7600 Desktop Processor'));
  assert.ok(!matchesPart(part('r5-7600'), 'Used AMD Ryzen 5 7600X'));
  assert.ok(!matchesPart(part('r5-7600'), 'AMD Ryzen 5 7600X + B650 motherboard combo'));
  assert.ok(matchesPart(part('rtx-5070'), 'MSI GeForce RTX 5070 12 GB Ventus'));
  assert.ok(!matchesPart(part('rtx-5070'), 'MSI GeForce RTX 5070 Ti 12GB'));
  assert.ok(matchesPart(part('d4-16'), 'GSKILL MEMORY F4-3200C16S-16GVK 16GB 3200 MHZ RIPJAWS V RAM DDR4'));
  assert.ok(!matchesPart(part('b760m'), 'MSI PRO B760M-P WIFI DDR4'));
  for (const p of searchableParts()) assert.ok(matchesPart(p, p.name), p.name);
});

test('matches real store titles, and rejects look-alikes', () => {
  const yes = [
    ['rtx-5070', 'MSI RTX 5070 SHADOW 2X OC 12GB GDDR7 GRAPHICS CARD (G5070-12S2C)'],
    ['rtx-5060ti', 'Gigabyte RTX 5060Ti 16G'],
    ['rx-9070xt', 'Sapphire Pulse RX9070XT 16GB'],
    ['p650', 'CORSAIR RME SERIES RM650E FULLY MODULAR LOW-NOISE ATX POWER SUPPLY'],
    ['p750', 'MSI MAG A750GL PCIE5 750W 80 PLUS GOLD ATX 3.1 FULLY MODULAR SMPS'],
    ['d5-32', 'GSKILL 32 GB DDR5 (16*2) FLARE X5 6000MHZ (CL30) RAM'],
    ['d5-16', 'Corsair Vengeance 16GB (2x8GB) DDR5 6000MHz'],
    ['d5-64', 'CORSAIR VENGEANCE DDR5 64GB (2x32GB) DDR5 5200MHz CL40'],
    ['ssd-2t', 'WESTERN DIGITAL BLACK SN7100 2TB M.2 Nvme Gen4 Solid State Drive'],
    ['aio360', 'ARCTIC LIQUID FREEZER III PRO 360 - AIO CPU COOLER'],
    ['r9-9900x', 'AMD RYZEN 9 9900X 12 CORES UPTO 5.6 GHZ AM5 PROCESSOR'],
    ['p1600', 'COOLER MASTER V PLATINUM 1600 WATT V2 ATX 3.1 FULLY MODULAR SMPS'],
    ['airflow', 'LIAN LI LANCOOL 216 RX MID-TOWER E-ATX CABINET BLACK'],
  ];
  const no = [
    ['rtx-5060ti', 'Gigabyte RTX 5060 Ti 8GB'],
    ['r5-8600g', 'AMD Ryzen 5 8600G OEM Processor'], // boxed version comes with a cooler
    ['ssd-500', 'KINGSTON NV3 2230 500GB M.2 NVME Gen4 Solid State Drive'],
    ['d5-16', 'CORSAIR Vengeance 16GB ( 16GB x 1 ) 6000Mhz DDR5 RAM ( Black ) ( CL36 )'],
    ['d5-16', 'Corsair Vengeance 16GB 6000MHz CL38 DDR5 RAM'], // does not say it is a pair
    ['rtx-5090', 'Zotac GeForce RTX 5090 Arcticstorm AIO 32Gb GDDR7 Graphics Card'],
    ['x870e', 'Gigabyte X870E EAGLE WIFI7 Motherboard'],
    ['b650m', 'MSI PRO B650M-E DDR5 M-ATX MOTHERBOARD'],
    ['airflow', 'COCONUT RAMPAGE 4000D GAMING CABINET BLACK'],
    ['silent', 'Fractal Design Define 7 Compact Dark Mid Tower Cabinet'],
    ['d4-16', 'Acer DDR4 Memory UD100 16GB 3200MHZ UDIMM CL22'],
    ['ssd-1t', 'CyberPowerPC Vista 730, Custom PC build 1TB WD Black SN7100'],
  ];
  for (const [id, title] of yes) assert.ok(matchesPart(part(id), title), title);
  for (const [id, title] of no) assert.ok(!matchesPart(part(id), title), title);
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
  // Rupee prices are converted when dollars are shown.
  assert.ok(buildReply(needs, { currency: 'USD' }, 'keywords', false, feed).liveCount > 0);
});

test('does nothing without a key', async () => {
  assert.match((await refreshPrices({ config: settings({}) })).skipped, /SERPAPI_KEY/);
});
