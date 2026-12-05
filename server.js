import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { parseWithAi } from './lib/ai.js';
import { parseWithKeywords } from './lib/keywords.js';
import { buildReply } from './lib/respond.js';
import { loadFeed, refreshPrices, settings } from './lib/price-feed.js';
import { loadStoreFeed, refreshStorePrices, storeSettings } from './lib/store-prices.js';

const PORT = Number(process.env.PORT) || 3000;

const files = {
  '/': ['index.html', 'text/html'],
  '/style.css': ['style.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
  '/art.js': ['art.js', 'text/javascript'],
  // Shared with the browser so part swaps use the same fit rules.
  '/lib/swap.js': ['../lib/swap.js', 'text/javascript'],
  '/lib/catalog.js': ['../lib/catalog.js', 'text/javascript'],
  '/lib/details.js': ['../lib/details.js', 'text/javascript'],
};

const photoTypes = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const photoDir = new URL('./public/parts/', import.meta.url);

// Maps a part id to its photo file in public/parts.
async function listPhotos() {
  const names = await readdir(photoDir).catch(() => []);
  return Object.fromEntries(names
    .filter((n) => Object.hasOwn(photoTypes, n.split('.').pop().toLowerCase()))
    .map((n) => [n.slice(0, n.lastIndexOf('.')), n]));
}

function send(res, status, body, type = 'application/json') {
  const charset = type.startsWith('image/') ? '' : '; charset=utf-8';
  res.writeHead(status, { 'content-type': type + charset, 'x-content-type-options': 'nosniff' });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 10_000) throw new Error('too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function handleRecommend(req, res) {
  let input;
  try {
    input = await readBody(req);
  } catch {
    return send(res, 400, { error: 'Invalid request.' });
  }
  const description = typeof input?.description === 'string' ? input.description.trim() : '';
  if (description.length < 3 || description.length > 2000) {
    return send(res, 400, { error: 'Describe your use in 3 to 2000 characters.' });
  }

  let needs = null;
  let aiFailed = false;
  try {
    needs = await parseWithAi(description);
  } catch (error) {
    // No key or sign-in yet is normal demo mode, not a failure.
    if (!/authentication method|api[ _-]?key/i.test(error.message)) {
      aiFailed = true;
      console.error('AI step failed, using keyword rules:', error.message);
    }
  }
  const engine = needs ? 'ai' : 'keywords';
  needs ??= parseWithKeywords(description);

  const photos = Object.fromEntries(Object.entries(await listPhotos()).map(([id, n]) => [id, `/parts/${encodeURIComponent(n)}`]));
  send(res, 200, { ...buildReply(needs, input, engine, aiFailed, await loadFeed(), await loadStoreFeed()), photos });
}

// Refresh due prices at start and then hourly, when a price key is set.
let refreshing = false;
async function keepPricesFresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const result = await refreshPrices();
    if (result.searched || result.error) console.log('Price refresh:', result);
  } catch (error) {
    console.error('Price refresh failed:', error.message);
  } finally {
    refreshing = false;
  }
}
if (settings().key) {
  keepPricesFresh();
  setInterval(keepPricesFresh, 3_600_000).unref();
}

// Store prices: each store is read again once its prices are a day old (STORE_PRICE_HOURS).
let readingStores = false;
async function keepStorePricesFresh() {
  if (readingStores) return;
  readingStores = true;
  try {
    const result = await refreshStorePrices({ log: (line) => console.log('Store prices:', line) });
    if (result.skipped) console.log('Store prices:', result.skipped);
  } catch (error) {
    console.error('Store price check failed:', error.message);
  } finally {
    readingStores = false;
  }
}
if (storeSettings().enabled) {
  keepStorePricesFresh();
  setInterval(keepStorePricesFresh, 3_600_000).unref();
}

createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'POST' && path === '/api/recommend') return await handleRecommend(req, res);
    if (req.method === 'GET' && Object.hasOwn(files, path)) {
      const [name, type] = files[path];
      return send(res, 200, await readFile(new URL(`./public/${name}`, import.meta.url)), type);
    }
    if (req.method === 'GET' && path.startsWith('/parts/')) {
      // Only names that really are in the folder are served.
      const name = Object.values(await listPhotos()).find((n) => path === `/parts/${encodeURIComponent(n)}`);
      if (name) return send(res, 200, await readFile(new URL(encodeURIComponent(name), photoDir)), photoTypes[name.split('.').pop().toLowerCase()]);
    }
    send(res, 404, { error: 'Not found' });
  } catch (error) {
    console.error(error);
    send(res, 500, { error: 'Something went wrong.' });
  }
}).listen(PORT, '127.0.0.1', () => console.log(`AI PC Builder running at http://localhost:${PORT}`));
