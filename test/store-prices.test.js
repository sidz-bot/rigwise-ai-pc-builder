// Uses pretend stores: no requests leave this computer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as c from '../lib/catalog.js';
import { robotsRules, allowedByRobots, readProductPage, refreshStorePrices, loadStoreFeed, stores } from '../lib/store-prices.js';
import { buildReply } from '../lib/respond.js';
import { parseWithKeywords } from '../lib/keywords.js';

const part = (id) => Object.values(c).flat().find((p) => p.id === id);

test('follows robots.txt rules', () => {
  const rules = robotsRules('User-agent: Googlebot\nDisallow: /\n\nUser-agent: *\nDisallow: /search\nDisallow: /*?*sort=\nAllow: /search/ok$\n');
  assert.ok(allowedByRobots(rules, '/product/x'));
  assert.ok(!allowedByRobots(rules, '/search?q=1'));
  assert.ok(!allowedByRobots(rules, '/shop?page=2&sort=asc'));
  assert.ok(allowedByRobots(rules, '/search/ok'));
});

test('reads the price a product page publishes', () => {
  const html = '<script type="application/ld+json">{"@type":"Product","name":"AMD Ryzen 5 8600G","offers":{"@type":"Offer","priceCurrency":"INR","price":"21500.00","availability":"https://schema.org/InStock"}}</script>';
  assert.deepEqual(readProductPage(html), { title: 'AMD Ryzen 5 8600G', amount: 21500, inStock: true });
  assert.equal(readProductPage('<p>no data</p>'), null);
});

function fakeStores() {
  const requests = [];
  const respond = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, text: async () => body });
  const page = (name, price, stock) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Product', name, offers: { priceCurrency: 'INR', price, availability: `https://schema.org/${stock}` } })}</script>`;
  const fetchImpl = async (url) => {
    const { host, pathname, searchParams } = new URL(url);
    requests.push(url);
    if (pathname === '/robots.txt') return respond(host === 'viperpc.in' ? 'User-agent: *\nDisallow: /product/hidden\n' : 'User-agent: *\nAllow: /\n');
    if (host === 'elitehubs.com') return respond('', 403); // a store that refuses
    if (pathname === '/search/suggest.json') {
      const products = searchParams.get('q').includes('8600G')
        ? [{ title: 'AMD Ryzen 5 8600GX', price: '25000.00', available: true, url: '/products/x' },
          { title: 'AMD Ryzen 5 8600G Processor', price: '22000.00', available: true, url: '/products/r5-8600g?_pos=1' }]
        : [];
      return respond({ resources: { results: { products } } });
    }
    if (pathname === '/feed_products.xml') return respond('<urlset><url><loc><![CDATA[https://mdcomputers.in/product/amd-ryzen-5-8600g-box]]></loc></url></urlset>');
    if (pathname === '/product/amd-ryzen-5-8600g-box') return respond(page('AMD Ryzen 5 8600G Desktop Processor', '21000.00', 'InStock'));
    if (pathname === '/sitemap.xml') return respond('<urlset><url><loc>https://viperpc.in/product/hidden-ryzen-5-8600g</loc></url><url><loc>https://viperpc.in/product/amd-ryzen-5-8600g</loc></url></urlset>');
    if (pathname === '/product/amd-ryzen-5-8600g') return respond(page('AMD Ryzen 5 8600G', '20500.00', 'OutOfStock'));
    if (pathname === '/api/store/products') return respond({ items: [{ name: 'AMD Ryzen 5 8600G Box', slug: 'r7', price: 23000, stock: 4, active: true }], pages: 1 });
    return respond('', 404);
  };
  return { fetchImpl, requests };
}

test('reads stores, skips refusals, and the cheapest in-stock price wins', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'rigwise-stores-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = pathToFileURL(dir + sep + 'store-prices.json');
  const { fetchImpl, requests } = fakeStores();
  const config = { enabled: true, stores, maxAgeHours: 24, gapMs: 0 };

  const summary = await refreshStorePrices({ config, file, fetchImpl, parts: [part('r5-8600g')] });
  assert.match(String(summary.elitehubs), /403/);
  assert.equal(requests.filter((u) => u.includes('elitehubs')).length, 2); // robots.txt, then stopped at the refusal
  assert.ok(!requests.some((u) => u.includes('/product/hidden'))); // robots.txt respected

  const feed = await loadStoreFeed(file);
  const offers = feed.items['r5-8600g'];
  assert.deepEqual(offers.map((o) => o.store).sort(), ['computerhut', 'mdcomputers', 'viperpc', 'vishal']);
  assert.equal(offers.find((o) => o.store === 'vishal').url, 'https://vishalperipherals.com/products/r5-8600g');

  // Too soon to check again.
  assert.deepEqual(await refreshStorePrices({ config, file, fetchImpl, parts: [part('r5-8600g')] }), {});

  const reply = buildReply(parseWithKeywords('programming with docker'), { currency: 'INR', budget: 300000 }, 'keywords', false, null, feed);
  const best = reply.offers['r5-8600g'][0];
  assert.equal(best.store, 'mdcomputers'); // ₹21,000 in stock beats ₹20,500 out of stock
  assert.equal(reply.prices['r5-8600g'], 21000 / 90);
  const usd = buildReply(parseWithKeywords('programming with docker'), { currency: 'USD' }, 'keywords', false, null, feed);
  assert.ok(usd.liveCount > 0); // rupee store prices are converted for dollar view
  assert.equal(usd.prices['r5-8600g'], 21000 / 90);

  // Parts no store has get an estimate scaled from real store prices (here 21000 / 90 / 180 = 1.3 times).
  const scale = 21000 / 90 / part('r5-8600g').price;
  assert.ok(reply.estimated.includes('r9-9950x'));
  assert.ok(Math.abs(reply.prices['r9-9950x'] - part('r9-9950x').price * scale) < 2);
});

test('a pair of parts is priced as two of one', async () => {
  const { withPairOffers } = await import('../lib/prices.js');
  const one = { store: 'vishal', storeName: 'Vishal Peripherals', title: 'G.Skill Ripjaws V 16GB', amount: 12000, inStock: true };
  const both = withPairOffers({ 'd4-16': [one] });
  assert.equal(both['d4-32'][0].amount, 24000);
  assert.match(both['d4-32'][0].title, /^2 × /);
});
