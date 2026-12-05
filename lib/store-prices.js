// Reads current prices straight from Indian PC stores' own websites, politely:
// - only addresses each store's robots.txt allows,
// - one request at a time per store, with a pause between requests,
// - a plain bot name, and no retrying or working around a store that refuses.
// Results are saved to a file; visitors never cause requests to the stores.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { matchesPart, searchableParts, normalize } from './price-feed.js';

// STORE_PRICE_FILE lets the daily GitHub job keep its prices in the repository.
const DEFAULT_FILE = process.env.STORE_PRICE_FILE
  ? pathToFileURL(resolve(process.env.STORE_PRICE_FILE))
  : new URL('../data/store-prices.json', import.meta.url);
const AGENT = 'RigWise-price-check/0.1';

export const stores = [
  { id: 'vishal', name: 'Vishal Peripherals', kind: 'shopify', base: 'https://vishalperipherals.com' },
  { id: 'elitehubs', name: 'EliteHubs', kind: 'shopify', base: 'https://elitehubs.com' },
  { id: 'mdcomputers', name: 'MD Computers', kind: 'sitemap', base: 'https://mdcomputers.in', sitemap: '/feed_products.xml' },
  { id: 'viperpc', name: 'Viper PC', kind: 'sitemap', base: 'https://viperpc.in', sitemap: '/sitemap.xml' },
  { id: 'computerhut', name: 'Computer Hut', kind: 'listing', base: 'https://computerhut.in', listing: '/api/store/products' },
];

export function storeSettings(env = process.env) {
  const chosen = (env.STORES || '').split(',').map((s) => s.trim()).filter(Boolean);
  return {
    enabled: env.STORE_PRICES !== 'off',
    stores: chosen.length ? stores.filter((s) => chosen.includes(s.id)) : stores,
    maxAgeHours: Number(env.STORE_PRICE_HOURS) || 24,
    gapMs: Number(env.STORE_GAP_MS) || 3000,
  };
}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

class Refused extends Error {}

// ---------- robots.txt ----------
export function robotsRules(text) {
  const rules = [];
  let applies = false;
  let inAgents = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line.includes(':')) continue;
    const key = line.slice(0, line.indexOf(':')).trim().toLowerCase();
    const value = line.slice(line.indexOf(':') + 1).trim();
    if (key === 'user-agent') {
      applies = (inAgents && applies) || value === '*';
      inAgents = true;
      continue;
    }
    inAgents = false;
    if (applies && (key === 'allow' || key === 'disallow') && value) rules.push({ allow: key === 'allow', pattern: value });
  }
  return rules;
}

// The longest matching rule wins; Allow wins a tie.
export function allowedByRobots(rules, path) {
  let best = null;
  for (const rule of rules) {
    const anchored = rule.pattern.endsWith('$');
    const body = (anchored ? rule.pattern.slice(0, -1) : rule.pattern)
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    if (!new RegExp(`^${body}${anchored ? '$' : ''}`).test(path)) continue;
    if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) best = rule;
  }
  return !best || best.allow;
}

// ---------- Matching ----------
// Model words a product address must contain before its page is worth opening.
function keyWords(part) {
  const words = normalize(part.name).split(' ');
  if (part.exact) return words;
  return words.filter((w) => /\d/.test(w) && !/^\d$/.test(w) && !/^\d+(gb|tb|w|mhz)$/.test(w) && !/^ddr\d$/.test(w) && !/^\dx\d+gb$/.test(w));
}

const slugText = (url) => normalize(decodeURIComponent(url.split('/').pop().replace(/[-_]+/g, ' ')));

function bestOffer(offers) {
  return [...offers].sort((a, b) => (b.inStock - a.inStock) || a.amount - b.amount)[0];
}

// Product details a store publishes for search engines (schema.org Product).
export function readProductPage(html) {
  for (const match of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(match[1].trim()); } catch { continue; }
    const items = [].concat(data?.['@graph'] ?? data);
    const product = items.find((x) => [].concat(x?.['@type']).includes('Product'));
    if (!product) continue;
    const offer = [].concat(product.offers ?? []).find((o) => o?.price ?? o?.lowPrice);
    if (!offer) continue;
    const currency = offer.priceCurrency ?? 'INR';
    if (currency !== 'INR') return null;
    return {
      title: String(product.name ?? ''),
      amount: Number(offer.price ?? offer.lowPrice),
      inStock: /InStock|LimitedAvailability|PreOrder/i.test(String(offer.availability ?? '')),
    };
  }
  return null;
}

// ---------- Store readers ----------
function politeGetter(fetchImpl, gapMs) {
  let last = 0;
  return async (url, as = 'text') => {
    const wait = last + gapMs - Date.now();
    if (wait > 0) await pause(wait);
    last = Date.now();
    const response = await fetchImpl(url, {
      headers: { 'user-agent': AGENT, accept: as === 'json' ? 'application/json' : 'text/html,application/xml;q=0.9,*/*;q=0.8' },
      signal: AbortSignal.timeout(30_000),
    });
    // A store that refuses or asks us to slow down is left alone for this run.
    if (response.status === 401 || response.status === 403 || response.status === 429) throw new Refused(`answered ${response.status}`);
    if (!response.ok) return null;
    return as === 'json' ? response.json() : response.text();
  };
}

const searchTerm = (part) => part.search ?? part.name.replace(/\([^)]*\)/g, ' ').replace(/\b(NVMe SSD|card)\b/gi, ' ').replace(/\s+/g, ' ').trim();

async function readShopify(store, parts, get, allowed) {
  const found = {};
  for (const part of parts) {
    const path = `/search/suggest.json?q=${encodeURIComponent(searchTerm(part))}&resources%5Btype%5D=product&resources%5Blimit%5D=10`;
    if (!allowed(path)) throw new Refused('robots.txt does not allow its search');
    const body = await get(store.base + path, 'json');
    const offers = (body?.resources?.results?.products ?? [])
      .filter((p) => matchesPart(part, String(p.title ?? '')))
      .map((p) => ({ title: String(p.title), amount: Number(p.price), inStock: Boolean(p.available), url: store.base + String(p.url).split('?')[0] }));
    if (offers.length) found[part.id] = bestOffer(offers);
  }
  return found;
}

async function readSitemap(store, parts, get, allowed) {
  if (!allowed(store.sitemap)) throw new Refused('robots.txt does not allow its product list');
  const xml = await get(store.base + store.sitemap);
  if (!xml) throw new Error('product list not found');
  const urls = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/g)]
    .map((m) => m[1].replace(/&amp;/g, '&'))
    .filter((u) => u.startsWith(store.base) && /\/products?\//.test(u) && allowed(new URL(u).pathname));
  const slugs = urls.map((url) => ({ url, words: ` ${slugText(url)} ` }));
  const found = {};
  for (const part of parts) {
    const needed = keyWords(part);
    if (!needed.length) continue;
    const candidates = slugs.filter((s) => needed.every((w) => s.words.includes(` ${w} `)))
      .sort((a, b) => a.url.length - b.url.length).slice(0, 3);
    const offers = [];
    for (const { url } of candidates) {
      const page = await get(url);
      const product = page && readProductPage(page);
      if (product?.amount > 0 && matchesPart(part, product.title)) offers.push({ ...product, url });
    }
    if (offers.length) found[part.id] = bestOffer(offers);
  }
  return found;
}

async function readListing(store, parts, get, allowed) {
  if (!allowed(store.listing)) throw new Refused('robots.txt does not allow its product list');
  const items = [];
  for (let page = 1; page <= 20; page++) {
    const body = await get(`${store.base}${store.listing}?page=${page}`, 'json');
    items.push(...(body?.items ?? []));
    if (!body || page >= (body.pages ?? 1)) break;
  }
  const found = {};
  for (const part of parts) {
    const offers = items
      .filter((p) => p.active !== false && Number(p.price) > 0 && matchesPart(part, String(p.name ?? '')))
      .map((p) => ({ title: String(p.name), amount: Number(p.price), inStock: Number(p.stock) > 0, url: `${store.base}/shop/product/${encodeURIComponent(p.slug)}` }));
    if (offers.length) found[part.id] = bestOffer(offers);
  }
  return found;
}

const readers = { shopify: readShopify, sitemap: readSitemap, listing: readListing };

async function readStore(store, parts, { fetchImpl, gapMs }) {
  const get = politeGetter(fetchImpl, gapMs);
  const robots = await get(`${store.base}/robots.txt`);
  const rules = robots ? robotsRules(robots) : [];
  return readers[store.kind](store, parts, get, (path) => allowedByRobots(rules, path));
}

// ---------- Saved file ----------
export async function loadStoreFeed(file = DEFAULT_FILE) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

async function saveStoreFeed(feed, file) {
  await mkdir(new URL('./', file), { recursive: true });
  const temp = new URL(`${file.href}.tmp`);
  await writeFile(temp, JSON.stringify(feed, null, 2));
  await rename(temp, file);
}

// Checks every store whose prices are older than maxAgeHours. Stores run side by side;
// each store's own requests run one at a time.
export async function refreshStorePrices({ config = storeSettings(), file = DEFAULT_FILE, now = new Date(), fetchImpl = fetch, parts = searchableParts(), log = () => {} } = {}) {
  if (!config.enabled) return { skipped: 'Store prices are turned off.' };
  const feed = (await loadStoreFeed(file)) ?? { currency: 'INR', stores: {}, items: {} };
  const due = config.stores.filter((s) => now - (Date.parse(feed.stores[s.id]?.triedAt) || 0) >= config.maxAgeHours * 3_600_000);
  const summary = {};
  await Promise.all(due.map(async (store) => {
    const triedAt = new Date().toISOString();
    try {
      const found = await readStore(store, parts, { fetchImpl, gapMs: config.gapMs });
      const checkedAt = new Date().toISOString();
      for (const list of Object.values(feed.items)) {
        const at = list.findIndex((o) => o.store === store.id);
        if (at >= 0) list.splice(at, 1); // forget listings the store no longer has
      }
      for (const [id, offer] of Object.entries(found)) {
        (feed.items[id] ??= []).push({ store: store.id, storeName: store.name, ...offer, checkedAt });
      }
      feed.stores[store.id] = { name: store.name, ok: true, found: Object.keys(found).length, checkedAt, triedAt };
      summary[store.id] = Object.keys(found).length;
      log(`${store.name}: ${Object.keys(found).length} parts found`);
    } catch (error) {
      feed.stores[store.id] = { ...feed.stores[store.id], name: store.name, ok: false, error: error.message, triedAt };
      summary[store.id] = `skipped: ${error.message}`;
      log(`${store.name}: skipped (${error.message})`);
    }
  }));
  for (const [id, list] of Object.entries(feed.items)) if (!list.length) delete feed.items[id];
  if (due.length) await saveStoreFeed(feed, file);
  return summary;
}
