// Fetches store prices through SerpApi's Google Shopping search and saves them.
// Visitors never trigger a search: they read the saved file, so cost stays predictable.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import * as catalog from './catalog.js';
import { plausible } from './prices.js';
import { INR_PER_USD } from './respond.js';

const DEFAULT_FILE = new URL('../data/prices.json', import.meta.url);
const markets = { in: { currency: 'INR', symbol: /₹|\bRs\.?|\bINR\b/ }, us: { currency: 'USD', symbol: /^\s*\$/ } };

export function settings(env = process.env) {
  const country = markets[env.PRICE_COUNTRY] ? env.PRICE_COUNTRY : 'in';
  return {
    key: env.SERPAPI_KEY || '',
    country,
    ...markets[country],
    // Defaults fit SerpApi's free plan (250 searches a month, 50 an hour).
    maxAgeHours: Number(env.PRICE_MAX_AGE_HOURS) || 240,
    perRun: Number(env.PRICE_MAX_PER_RUN) || 40,
    monthlyLimit: Number(env.PRICE_MONTHLY_LIMIT) || 240,
    url: env.RIGWISE_PRICE_URL || 'https://serpapi.com/search.json',
  };
}

export const searchableParts = () =>
  Object.values(catalog).flat().filter((p) => p.price > 0 && !p.pairOf);

export const normalize = (text) => text.toLowerCase()
  // Brands stores spell differently.
  .replace(/\bg\.?\s?-?skill\b/g, 'g skill')
  .replace(/\bwestern digital\b/g, 'wd')
  // "RX9070XT" reads as "rx 9070 xt", and "12G" as "12gb".
  .replace(/\b(rtx|gtx|rx|arc)\s?([a-z]?\d{3,4})(?:\s?(ti|xt|super))?\b/g, (m, a, b, c) => [a, b, c].filter(Boolean).join(' '))
  .replace(/\b(\d{1,3})\s?g\b/g, '$1gb')
  // Only memory kits are joined ("2 x 8GB" → "2x8gb"); "9900X 12 cores" must stay apart.
  .replace(/(\d)\s*x\s*(\d+)\s*gb\b/g, '$1x$2gb')
  .replace(/(\d+)\s*watts?\b/g, '$1w')
  .replace(/(\d)\s+(gb|tb|w)\b/g, '$1$2')
  .replace(/(ddr\d)[- ]?(\d{4})/g, '$1 $2')
  .replace(/(\d)\s*(mhz|mt\/s)/g, '$1 $2')
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const unwanted = /\b(used|refurbished|renewed|pre ?owned|open box|combo|bundle|pre ?built|laptop|gaming pc|desktop pc|custom pc|pc build|for parts|empty box|box only|bracket|backplate)\b/;
const variants = ['ti', 'xt', 'super', 'x3d', 'wifi'];

// Graphics cards and processors are matched on the chip, whoever made the card.
// For these parts the brand and series must match too, not just the model number.
const strictIds = new Set([catalog.motherboards, catalog.rams, catalog.storage, catalog.coolers, catalog.psus, catalog.cases, [catalog.wifiCard]]
  .flat().map((p) => p.id));
const gpuIds = new Set(catalog.gpus.map((p) => p.id));
const generic = new Set(['nvme', 'ssd']); // words a store may leave out of a title

// True only when a listing title is clearly this exact part.
export function matchesPart(part, title) {
  const name = normalize(part.name.replace(/ total\)|\bcard\b/g, ''));
  const found = ` ${normalize(title)} `;
  const has = (word) => found.includes(` ${word} `);
  if (unwanted.test(found) || (part.not ?? []).some(has)) return false;
  // A tray (OEM) processor has no cooler in the box, unlike the boxed one we plan around.
  if (part.stockCooler && /\b(oem|tray|mpk)\b/.test(found)) return false;
  // Liquid-cooled graphics cards need radiator room the fit check doesn't plan for.
  if (gpuIds.has(part.id) && /\b(aio|lc|liquid|hydro|water cooled|arcticstorm|waterforce)\b/.test(found)) return false;
  // Peripheral names have few numbers, so every word must appear.
  if (part.exact) return name.split(' ').every(has);
  // Every model number and size in our name must appear in the listing.
  // A wattage can be left out when the model name already carries it ("RM750e" for 750W).
  const words = name.split(' ');
  const optional = (w) => /^\dx\d+gb$/.test(w) || (/^\d+w$/.test(w) && words.some((o) => o !== w && o.includes(w.slice(0, -1))));
  if (!words.filter((w) => /\d/.test(w) && !optional(w)).every(has)) return false;
  if (strictIds.has(part.id) && !words.filter((w) => !/\d/.test(w) && !generic.has(w)).every(has)) return false;
  return variants.every((v) => {
    const ours = name.split(' ').some((w) => w.startsWith(v));
    const theirs = found.split(' ').some((w) => (v === 'wifi' ? w.startsWith(v) : w === v));
    return v === 'x3d' || ours === theirs || (v === 'wifi' && ours);
  });
}

// The middle-priced matching listing: avoids both bait prices and overpriced sellers.
export function chooseOffer(part, results, market) {
  const rate = market.currency === 'INR' ? INR_PER_USD : 1;
  const offers = (results ?? [])
    .filter((r) => !r.second_hand_condition && r.extracted_price > 0 && market.symbol.test(r.price ?? ''))
    .filter((r) => matchesPart(part, r.title ?? '') && plausible(part.id, r.extracted_price / rate))
    .sort((a, b) => a.extracted_price - b.extracted_price);
  const offer = offers[Math.floor((offers.length - 1) / 2)];
  if (!offer) return null;
  const link = offer.product_link ?? offer.link;
  return {
    amount: offer.extracted_price,
    store: String(offer.source ?? 'Online store').slice(0, 60),
    url: typeof link === 'string' && link.startsWith('https://') ? link : null,
  };
}

export async function loadFeed(file = DEFAULT_FILE) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

async function saveFeed(feed, file) {
  await mkdir(new URL('./', file), { recursive: true });
  const temp = new URL(`${file.href}.tmp`);
  await writeFile(temp, JSON.stringify(feed, null, 2));
  await rename(temp, file);
}

export async function refreshPrices({ config = settings(), file = DEFAULT_FILE, now = new Date() } = {}) {
  if (!config.key) return { skipped: 'No SERPAPI_KEY set.' };
  let feed = await loadFeed(file);
  if (!feed || feed.currency !== config.currency) feed = { currency: config.currency, items: {}, usage: feed?.usage };
  const month = now.toISOString().slice(0, 7);
  if (feed.usage?.month !== month) feed.usage = { month, searches: 0 };

  const tried = (p) => Date.parse(feed.items[p.id]?.triedAt) || 0;
  const due = searchableParts()
    .filter((p) => now - tried(p) >= config.maxAgeHours * 3_600_000)
    .sort((a, b) => tried(a) - tried(b))
    .slice(0, Math.max(0, Math.min(config.perRun, config.monthlyLimit - feed.usage.searches)));

  const summary = { searched: 0, updated: 0, notFound: [], error: null };
  for (const part of due) {
    const query = new URLSearchParams({ engine: 'google_shopping', q: part.name, gl: config.country, hl: 'en', api_key: config.key });
    if (config.country === 'in') query.set('google_domain', 'google.co.in');
    let body;
    try {
      const response = await fetch(`${config.url}?${query}`, { signal: AbortSignal.timeout(30_000) });
      // Stop at once on a bad key or rate limit. The address is never logged: it holds the key.
      if (!response.ok) throw new Error(`price service answered ${response.status}`);
      body = await response.json();
    } catch (error) {
      summary.error = error.message;
      break;
    }
    summary.searched++;
    feed.usage.searches++;
    const offer = chooseOffer(part, body.shopping_results, config);
    const triedAt = now.toISOString();
    if (offer) {
      feed.items[part.id] = { ...offer, checkedAt: triedAt, triedAt };
      summary.updated++;
    } else {
      feed.items[part.id] = { ...feed.items[part.id], triedAt };
      summary.notFound.push(part.id);
    }
    await saveFeed(feed, file);
  }
  return summary;
}
