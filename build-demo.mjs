// Packs the site into one HTML file that opens with a double-click (no server, no AI).
// Run again after any change: npm run demo
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const inline = (path) => read(path).replace(/^import .*\n/gm, '').replace(/^export /gm, '');

// Embed any part photos so the demo stays a single file.
const photoDir = new URL('./public/parts/', import.meta.url);
const photos = {};
for (const name of existsSync(photoDir) ? readdirSync(photoDir) : []) {
  const match = name.match(/^(.+)\.(jpe?g|png|webp)$/i);
  if (!match) continue;
  const type = match[2].toLowerCase().replace('jpg', 'jpeg');
  photos[match[1]] = `data:image/${type};base64,${readFileSync(new URL(encodeURIComponent(name), photoDir)).toString('base64')}`;
}

// The demo carries a snapshot of the saved prices; it cannot fetch new ones.
const feedFile = new URL('./data/prices.json', import.meta.url);
const feed = existsSync(feedFile) ? JSON.parse(readFileSync(feedFile, 'utf8')) : null;
const storeFile = process.env.STORE_PRICE_FILE
  ? pathToFileURL(resolve(process.env.STORE_PRICE_FILE))
  : new URL('./data/store-prices.json', import.meta.url);
const storeFeed = existsSync(storeFile) ? JSON.parse(readFileSync(storeFile, 'utf8')) : null;

const script = [
  inline('./lib/catalog.js'),
  'const c = { cpus, gpus, motherboards, rams, storage, coolers, psus, cases, wifiCard, monitors, keyboards, mice, headsets };',
  inline('./lib/profiles.js'),
  inline('./lib/keywords.js'),
  inline('./lib/builder.js'),
  inline('./lib/details.js'),
  inline('./lib/swap.js'),
  'const catalog = { cpus, gpus, motherboards, rams, storage, coolers, psus, cases, wifiCard: [wifiCard], monitors, keyboards, mice, headsets };',
  inline('./lib/match.js'),
  inline('./lib/prices.js'),
  inline('./lib/peripherals.js'),
  inline('./lib/respond.js'),
  inline('./public/art.js'),
  `const demoPhotos = ${JSON.stringify(photos)};`,
  `const demoFeed = ${JSON.stringify(feed).replace(/</g, '\\u003c')};`,
  `const demoStoreFeed = ${JSON.stringify(storeFeed).replace(/</g, '\\u003c')};`,
  // Stands in for the server.
  `window.fetch = async (url, options) => {
  const input = JSON.parse(options.body);
  const reply = buildReply(parseWithKeywords(input.description.trim()), input, 'keywords', false, demoFeed, demoStoreFeed);
  return { ok: true, json: async () => ({ ...reply, photos: demoPhotos }) };
};`,
  inline('./public/app.js'),
].join('\n');

// Replacer functions keep "$" in the code from being treated as a pattern.
const html = read('./public/index.html')
  .replace('<link rel="stylesheet" href="/style.css">', () => `<style>\n${read('./public/style.css')}</style>`)
  .replace('<script src="/app.js" type="module"></script>', () => `<script type="module">\n${script}</script>`);

mkdirSync(new URL('./demo/', import.meta.url), { recursive: true });
writeFileSync(new URL('./demo/RigWise-demo.html', import.meta.url), html);
console.log('Created demo/RigWise-demo.html');
