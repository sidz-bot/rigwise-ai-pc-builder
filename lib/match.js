// Decides whether a shop listing's title is clearly the exact part. No network or files,
// so it also works inside the one-file demo.
import * as catalog from './catalog.js';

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
const memoryIds = new Set(catalog.rams.map((p) => p.id));
const gpuIds = new Set(catalog.gpus.map((p) => p.id));
const generic = new Set(['nvme', 'ssd']); // words a store may leave out of a title

// How many memory sticks a title says it holds ("2x16GB", "16GB x 1", "(16*2)"), or null.
export function stickCount(title) {
  const t = String(title).toLowerCase();
  const m = t.match(/\b([1-8])\s*[x*]\s*\d+\s*gb\b/) ?? t.match(/\d+\s*gb\s*[x*]\s*([1-8])\b/) ?? t.match(/\(\s*\d{1,3}\s*[x*]\s*([1-8])\s*\)/);
  return m ? Number(m[1]) : null;
}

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
  // A memory kit must say it has that many sticks; a single stick must not claim more.
  if (memoryIds.has(part.id)) {
    const wanted = Number(part.name.match(/\((\d)x\d+GB\)/)?.[1] ?? 1);
    const stated = stickCount(title);
    if (wanted > 1 ? stated !== wanted : stated > 1) return false;
  }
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
