import { illustration } from './art.js';
import { swappable, findPart, swapOptions, buildPerformance, buildWatts, catalogSize } from './lib/swap.js';
import { details } from './lib/details.js';

const $ = (id) => document.getElementById(id);
let data;
let selected;
let asked; // the answers that produced the current result

function el(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

function button(label, onClick, className) {
  const node = el('button', label, className);
  node.type = 'button';
  node.onclick = onClick;
  return node;
}

// Browser memory can be blocked (private windows, some file previews), so never rely on it.
const memory = {};
function recall(key, fallback) {
  try { return JSON.parse(localStorage.getItem(`rigwise.${key}`)) ?? fallback; } catch { return memory[key] ?? fallback; }
}
function remember(key, value) {
  memory[key] = value;
  try { localStorage.setItem(`rigwise.${key}`, JSON.stringify(value)); } catch { /* kept for this visit only */ }
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const goTo = (node) => node.scrollIntoView({ behavior: still() ? 'auto' : 'smooth', block: 'start' });

function money(usd) {
  const inr = data.currency === 'INR';
  // Estimates are rounded to ₹100; real store prices are shown exactly.
  const step = data.liveCount ? 1 : 100;
  return new Intl.NumberFormat(inr ? 'en-IN' : 'en-US', {
    style: 'currency', currency: data.currency, maximumFractionDigits: 0,
  }).format(inr ? Math.round((usd * data.rate) / step) * step : usd);
}

const priceLabel = (part) => (part.price ? money(part.price) : 'Included');
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const source = (part) => {
  if (!part.price) return '';
  if (!part.live) return part.estimate ? 'Estimate' : 'Sample price';
  const count = data.offers?.[part.id]?.filter((o) => o.inStock).length ?? 0;
  return `${part.live.store} · ${day(part.live.checkedAt)}${count > 1 ? ` · ${count} stores` : ''}`;
};

// ---------- Messages ----------
let toastTimer;
function toast(message, undo) {
  $('toast-text').textContent = message;
  $('toast-undo').hidden = !undo;
  $('toast-undo').onclick = () => { undo(); $('toast').classList.remove('show'); };
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), undo ? 6000 : 2500);
}

let redrawSky = () => {};

// ---------- Theme ----------
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
}
setTheme(recall('theme', matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
$('theme').onclick = () => {
  const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  setTheme(next);
  remember('theme', next);
  redrawSky();
};

// ---------- Form ----------
const budgets = { INR: [60000, 100000, 150000, 250000, 400000], USD: [600, 1000, 1500, 2500, 4000] };
const short = (n, currency) => (currency === 'INR'
  ? (n >= 100000 ? `₹${n / 100000} lakh` : `₹${n / 1000}k`)
  : `$${n.toLocaleString('en-US')}`);

function markBudget() {
  for (const chip of $('budget-chips').children) chip.setAttribute('aria-pressed', String(chip.dataset.value === $('budget').value));
}
function showBudgetChips() {
  const currency = $('currency').value;
  $('budget-chips').replaceChildren(...budgets[currency].map((n) => {
    const chip = button(short(n, currency), () => { $('budget').value = n; markBudget(); });
    chip.dataset.value = String(n);
    return chip;
  }));
  markBudget();
}
$('currency').value = recall('currency', 'INR');
showBudgetChips();
$('currency').onchange = () => {
  $('budget').value = '';
  remember('currency', $('currency').value);
  showBudgetChips();
};
$('budget').oninput = markBudget;

const examples = [...document.querySelectorAll('[data-example]')];
function markExample() {
  for (const card of examples) card.setAttribute('aria-pressed', String(card.dataset.example === $('description').value));
}
for (const card of examples) {
  card.onclick = () => {
    $('description').value = card.dataset.example;
    markExample();
  };
}
markExample();
$('description').oninput = markExample;
// Ctrl+Enter (or Cmd+Enter) builds without leaving the keyboard.
$('description').onkeydown = (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) $('form').requestSubmit();
};

$('form').addEventListener('reset', (event) => {
  event.preventDefault();
  $('description').value = '';
  $('budget').value = '';
  for (const box of document.querySelectorAll('[name="pref"], [name="extra"]')) box.checked = false;
  $('result').hidden = true;
  $('error').hidden = true;
  updateDock();
  markExample();
  markBudget();
});

const answers = () => ({
  description: $('description').value.trim(),
  budget: $('budget').value,
  currency: $('currency').value,
  prefs: [...document.querySelectorAll('[name="pref"]:checked')].map((box) => box.value),
  extras: [...document.querySelectorAll('[name="extra"]:checked')].map((box) => box.value),
});

function fill(saved) {
  $('description').value = String(saved.description ?? '').slice(0, 1900);
  $('currency').value = saved.currency === 'USD' ? 'USD' : 'INR';
  showBudgetChips();
  $('budget').value = Number(saved.budget) > 0 ? Number(saved.budget) : '';
  for (const box of document.querySelectorAll('[name="pref"]')) box.checked = Boolean(saved.prefs?.includes?.(box.value));
  for (const box of document.querySelectorAll('[name="extra"]')) box.checked = Boolean(saved.extras?.includes?.(box.value));
  markExample();
  markBudget();
}

const wording = { quiet: 'It should be quiet.', compact: 'Small compact case.', wifi: 'Needs WiFi.' };

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

// A short checklist plays while the build is worked out.
async function showProgress() {
  const steps = [...$('progress').children];
  for (const step of steps) step.className = '';
  $('progress').hidden = false;
  if (still()) return;
  for (const step of steps) {
    step.className = 'active';
    await pause(210);
    step.className = 'done';
  }
}

async function build(request, tier = 'Recommended', edits = null) {
  $('submit').disabled = true;
  $('submit').textContent = 'Building…';
  $('error').hidden = true;
  try {
    const [response] = await Promise.all([fetch('/api/recommend', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        description: [request.description, ...request.prefs.map((p) => wording[p])].join(' '),
        budget: request.budget,
        currency: request.currency,
        peripherals: request.extras ?? [],
      }),
    }), showProgress()]);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error);
    data = body;
    asked = request;
    render(tier, edits);
  } catch (error) {
    $('result').hidden = true;
    $('error').textContent = error instanceof TypeError || error instanceof SyntaxError
      ? 'Could not reach the builder. Check your connection and try again.'
      : error.message;
    $('error').hidden = false;
    updateDock();
  } finally {
    $('submit').disabled = false;
    $('submit').textContent = 'Build my PC';
    $('progress').hidden = true;
  }
}

$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  build(answers());
});

// ---------- Results ----------
const pictureOf = (part) => data.photos?.[part.id] ?? illustration(part);

function picture(part, className) {
  const img = el('img', undefined, className);
  img.src = pictureOf(part);
  img.alt = data.photos?.[part.id] ? part.name : `Illustration of ${part.name}`;
  img.width = 200;
  img.height = 150;
  img.onerror = () => { img.onerror = null; img.src = illustration(part); };
  return img;
}

// The total counts from the old figure to the new one.
let shownTotal = 0;
let countFrame;
function countUp(usd) {
  cancelAnimationFrame(countFrame);
  const from = shownTotal;
  shownTotal = usd;
  if (still() || document.hidden) { $('total').textContent = money(usd); return; }
  const began = performance.now();
  const tick = (now) => {
    const t = Math.min(Math.max((now - began) / 600, 0), 1);
    $('total').textContent = money(t === 1 ? usd : from + (usd - from) * (1 - (1 - t) ** 3));
    if (t < 1) countFrame = requestAnimationFrame(tick);
  };
  countFrame = requestAnimationFrame(tick);
}

// entrance: animate the rows in. Used for a new result, not for switching options.
function showBuild(option, entrance = false) {
  selected = option;
  for (const tab of $('tabs').children) tab.setAttribute('aria-pressed', String(tab.dataset.tier === option.tier));
  const tabList = [...$('tabs').children];
  $('tabs').style.setProperty('--n', tabList.length);
  $('tabs').style.setProperty('--i', tabList.findIndex((tab) => tab.dataset.tier === option.tier));
  countUp(option.total);
  $('watts').textContent = `${option.peakWatts} W`;
  const bought = option.parts.filter((p) => p.price);
  $('live').textContent = data.liveCount ? `${bought.filter((p) => p.live).length} of ${bought.length} prices from stores` : '';

  const share = option.total / data.budgetUsd;
  $('meter').style.transform = `scaleX(${Math.min(share, 1)})`;
  $('meter').classList.toggle('over', share > 1.001);
  const gap = Math.abs(data.budgetUsd - option.total);
  const kind = data.budgetAssumed ? 'a typical budget' : 'your budget';
  $('meter-label').textContent = share > 1.001 ? `${money(gap)} over ${kind} of ${money(data.budgetUsd)}` : `${money(gap)} under ${kind} of ${money(data.budgetUsd)}`;

  $('dock-tier').textContent = option.tier;
  $('dock-total').textContent = money(option.total);

  $('split').textContent = option.extrasTotal ? `PC ${money(option.total - option.extrasTotal)} + peripherals ${money(option.extrasTotal)}` : '';
  $('extras-title').hidden = !option.extrasTotal;
  const changed = Object.keys(option.edits ?? {}).length;
  $('edited').hidden = !changed;
  $('edited-text').textContent = changed === 1 ? 'You changed 1 part.' : `You changed ${changed} parts.`;
  showPerformance(option);
  const partRow = (part, i) => {
    const item = el('li');
    item.style.setProperty('--delay', `${[0, 50, 90, 125, 155, 180, 200, 215, 225][i] ?? 225}ms`);
    const row = button(undefined, (event) => openDetails(part, event.detail === 0), 'part');
    const info = el('span', undefined, 'info');
    info.append(el('span', part.category, 'cat'), el('strong', part.name),
      el('span', part.info.specs.slice(0, 3).map(([, value]) => value).join(' · '), 'why'));
    const end = el('span', undefined, 'end');
    end.append(el('span', priceLabel(part), 'price'), el('span', source(part), 'source'), el('span', 'Full details', 'more'));
    row.append(picture(part, 'thumb'), info, end);
    item.append(row);
    return item;
  };
  for (const [id, extra] of [['parts', false], ['extras', true]]) {
    $(id).classList.toggle('enter', entrance);
    $(id).replaceChildren(...option.parts.filter((p) => Boolean(p.extra) === extra).map(partRow));
  }
  // Switching options: a quick fade so the change is noticed.
  if (!entrance && !still()) $('build').animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
}

function showComparison(options) {
  const table = $('compare-table');
  const row = (label, values, mark) => {
    const tr = el('tr');
    const head = el('th', label);
    head.scope = 'row';
    tr.append(head, ...values.map((v) => el('td', v, mark && new Set(values).size > 1 ? 'differs' : '')));
    return tr;
  };
  const header = el('tr');
  header.append(el('td'), ...options.map((o) => el('th', o.tier)));
  const categories = [...new Set(options.flatMap((o) => o.parts.map((p) => p.category)))];
  table.replaceChildren(header,
    row('Total', options.map((o) => money(o.total))),
    ...categories.map((c) => row(c, options.map((o) => o.parts.find((p) => p.category === c)?.name ?? '—'), true)));
}

function render(tier, edits) {
  const { understood, warnings = [], options = [] } = data;
  $('summary').textContent = understood.summary || `A PC for: ${understood.useCases.join(', ')}.`;
  const names = { quiet: 'Quiet', compact: 'Small size', wifi: 'WiFi' };
  $('tags').replaceChildren(...[...understood.useCases, ...understood.preferences.map((p) => names[p])].map((t) => el('span', t)));
  $('warnings').replaceChildren(...(data.ok ? warnings : [data.message]).map((w) => el('li', w)));

  $('tabs').hidden = $('build').hidden = !data.ok;
  $('tabs').replaceChildren(...options.map((option) => {
    const tab = button(option.tier, () => showBuild(option));
    tab.dataset.tier = option.tier;
    tab.append(el('small', money(option.total)));
    return tab;
  }));
  $('compare').hidden = options.length < 2;
  $('result').hidden = false;
  if (data.ok) {
    const option = options.find((o) => o.tier === tier) ?? options.find((o) => o.tier === 'Recommended');
    if (edits) applyEdits(option, edits);
    showComparison(options);
    refreshTabs();
    showBuild(option, true);
  }

  const reader = data.engine === 'ai' ? 'Description read by AI.'
    : data.aiFailed ? 'The AI couldn’t be reached, so basic keyword matching read your description.'
    : 'Demo mode: basic keyword matching read your description (AI not connected).';
  const rate = data.currency === 'INR' ? ` Sample prices are converted at ₹${data.rate} per dollar.`
    : data.liveCount ? ` Store prices are in rupees and are converted at ₹${INR_RATE} per dollar.` : '';
  const other = data.priceCurrency && data.priceCurrency !== data.currency ? ` Switch to ${data.priceCurrency} to see store prices.` : '';
  const prices = data.liveCount
    ? `Prices with a store name were read from that store’s website on the date shown, using the lowest in-stock price. Parts marked “Estimate” aren’t in stock at these stores, so their price is scaled from current store prices for that kind of part.${rate}`
    : `Prices are sample estimates, not live quotes.${rate}${other}`;
  $('note').textContent = `${reader} ${prices} Check current prices and compatibility before buying.`;

  updateDock();
  goTo($('result'));
}

$('edit').onclick = () => { goTo($('build-form')); $('description').focus({ preventScroll: true }); };

// ---------- Performance ----------
function showPerformance(option) {
  const perf = buildPerformance(partsOf(option));
  const bars = perf.bars.map(([label, value]) => {
    const row = el('div', undefined, 'perf-bar');
    const track = el('span', undefined, 'bar-track');
    const fill = el('span', undefined, 'bar-fill');
    fill.style.setProperty('--v', Math.max(value, 2) / 100);
    track.append(fill);
    row.append(el('span', label, 'label'), track, el('span', String(value), 'value'));
    return row;
  });
  const facts = el('div', undefined, 'facts');
  facts.append(...perf.facts.map(([label, value]) => el('span', `${label}: ${value}`)));
  const notes = el('ul');
  notes.append(...perf.notes.map((note) => el('li', note)));
  $('perf').replaceChildren(el('h3', 'Performance profile'), ...bars, facts, ...(perf.notes.length ? [notes] : []),
    el('p', 'Scores out of 100, compared with the fastest parts in this list.', 'hint'));
}

// ---------- Swapping parts ----------
const priceOf = (part) => data.prices?.[part.id] ?? part.price;
const partsOf = (option) => Object.fromEntries(option.parts.map((p) => [p.category, findPart(p.category, p.id)]));

function recount(option) {
  option.total = option.parts.reduce((sum, p) => sum + p.price, 0);
  option.extrasTotal = option.parts.filter((p) => p.extra).reduce((sum, p) => sum + p.price, 0);
  const parts = partsOf(option);
  option.peakWatts = buildWatts(parts.Processor, parts['Graphics card']);
}

// A WiFi card is only needed when WiFi was asked for and the board has none.
function syncWifi(option) {
  const board = findPart('Motherboard', option.parts.find((p) => p.category === 'Motherboard').id);
  const at = option.parts.findIndex((p) => p.category === 'Wireless');
  const need = data.rules.wifi && !board.wifi;
  if (!need && at >= 0) option.parts.splice(at, 1);
  if (need && at < 0) {
    const card = findPart('Wireless', 'wifi');
    const firstExtra = option.parts.findIndex((p) => p.extra);
    option.parts.splice(firstExtra < 0 ? option.parts.length : firstExtra, 0, {
      category: 'Wireless', id: card.id, name: card.name, price: priceOf(card), why: 'Added because this motherboard has no built-in WiFi.',
      info: details[card.id], live: data.livePrices?.[card.id] ?? null,
    });
  }
}

function restoreOriginal(option) {
  if (!option.original) return;
  Object.assign(option, option.original);
  delete option.original;
  delete option.edits;
}

function swapPart(option, category, id) {
  option.original ??= { parts: option.parts.map((p) => ({ ...p })), total: option.total, extrasTotal: option.extrasTotal, peakWatts: option.peakWatts };
  const at = option.parts.findIndex((p) => p.category === category);
  const before = option.original.parts.find((p) => p.category === category);
  const fresh = findPart(category, id);
  option.parts[at] = before?.id === id ? { ...before } : {
    category, id, name: fresh.name, price: priceOf(fresh), why: 'You picked this part, and it still fits the rest of the build.',
    info: details[id], live: data.livePrices?.[id] ?? null, estimate: Boolean(data.estimated?.includes(id)), extra: option.parts[at].extra,
  };
  option.edits = { ...option.edits, [category]: id };
  if (before?.id === id) delete option.edits[category];
  if (category === 'Motherboard') syncWifi(option);
  recount(option);
  if (!Object.keys(option.edits).length) restoreOriginal(option);
}

// Edits from a saved build or shared link are checked again before use.
function applyEdits(option, edits) {
  if (typeof edits !== 'object') return;
  for (const [category, id] of Object.entries(edits)) {
    if (!swappable(category) || typeof id !== 'string') continue;
    if (swapOptions(partsOf(option), category, data.rules).some((p) => p.id === id)) swapPart(option, category, id);
  }
}

function refreshTabs() {
  for (const tab of $('tabs').children) {
    const option = data.options.find((o) => o.tier === tab.dataset.tier);
    tab.querySelector('small').textContent = money(option.total) + (option.edits ? ' · edited' : '');
  }
}

function afterChange() {
  showBuild(selected);
  refreshTabs();
  showComparison(data.options);
}

$('undo-edits').onclick = () => {
  restoreOriginal(selected);
  afterChange();
  toast('Original build restored');
};

function renderSwaps(part) {
  const choices = data?.ok && selected && swappable(part.category)
    ? swapOptions(partsOf(selected), part.category, data.rules).sort((a, b) => priceOf(a) - priceOf(b))
    : [];
  $('d-swap').hidden = !choices.length;
  // Explain why bigger upgrades may be missing from the list.
  $('d-swap-hint').textContent = ['Processor', 'Graphics card'].includes(part.category)
    ? 'Only parts that still fit the rest of this build are listed. For a bigger upgrade, swap the power supply or cooler first.'
    : 'Only parts that still fit the rest of this build are listed.';
  $('d-swap-list').replaceChildren(...choices.map((alt) => {
    const diff = priceOf(alt) - part.price;
    const label = Math.abs(diff) < 0.5 ? 'Same price' : `${diff > 0 ? '+' : '−'}${money(Math.abs(diff))}`;
    const choice = button(undefined, () => {
      const option = selected;
      const previous = part.id;
      swapPart(option, part.category, alt.id);
      afterChange();
      openDetails(option.parts.find((p) => p.category === part.category), false);
      toast(`Swapped to ${alt.name}`, () => {
        swapPart(option, part.category, previous);
        afterChange();
        if (dialog.open) openDetails(option.parts.find((p) => p.category === part.category), false);
      });
    }, 'swap');
    choice.append(el('span', alt.name, 'swap-name'),
      el('span', details[alt.id]?.specs.slice(0, 2).map(([, value]) => value).join(' · ') ?? '', 'why'),
      el('span', label, diff > 0.5 ? 'delta up' : 'delta down'));
    return choice;
  }));
}

// ---------- Copy, share, print ----------
async function copy(content, done) {
  try {
    await navigator.clipboard.writeText(content);
    toast(done);
  } catch {
    toast('Copying is blocked in this browser.');
  }
}
const listText = () => [
  ...selected.parts.map((p) => `${p.category}: ${p.name} — ${priceLabel(p)}`),
  `Total: ${money(selected.total)}`,
].join('\n');
const copyList = () => copy(listText(), 'Parts list copied');
$('copy').onclick = copyList;
$('dock-copy').onclick = copyList;
$('print').onclick = () => print();

// A web address can rebuild the same answers. The one-file demo has no address, so it shares the list.
$('share').onclick = async () => {
  const online = location.protocol.startsWith('http');
  const content = online
    ? { title: 'My PC build', url: `${location.origin}${location.pathname}#build=${encodeURIComponent(JSON.stringify({ ...asked, tier: selected.tier, edits: selected.edits ?? null }))}` }
    : { title: 'My PC build', text: listText() };
  if (navigator.share) {
    try { await navigator.share(content); return; } catch (error) { if (error.name === 'AbortError') return; }
  }
  copy(content.url ?? content.text, online ? 'Link copied' : 'Parts list copied');
};

// ---------- Saved builds ----------
let savedBuilds = recall('saved', []);
if (!Array.isArray(savedBuilds)) savedBuilds = [];

function storeSaved(list) {
  savedBuilds = list;
  remember('saved', list);
  showSaved();
}

function showSaved() {
  $('saved-empty').hidden = savedBuilds.length > 0;
  $('saved-count').hidden = !savedBuilds.length;
  $('saved-count').textContent = savedBuilds.length;
  $('saved-list').replaceChildren(...savedBuilds.map((entry) => {
    const item = el('li');
    const about = el('div');
    about.append(el('strong', entry.title), el('small', `${entry.tier}${entry.edits ? ' (edited)' : ''} · ${entry.total} · saved ${day(entry.at)}`));
    item.append(about,
      button('Open', () => { fill(entry.request); build(entry.request, entry.tier, entry.edits); }, 'primary'),
      button('Remove', () => {
        const before = savedBuilds;
        storeSaved(savedBuilds.filter((other) => other !== entry));
        toast('Build removed', () => storeSaved(before));
      }));
    return item;
  }));
}

function save(event) {
  const title = data.understood.useCases.join(', ');
  const entry = { title, tier: selected.tier, total: money(selected.total), at: new Date().toISOString(), request: asked, edits: selected.edits ?? null };
  const same = (other) => other.tier === entry.tier && JSON.stringify(other.request) === JSON.stringify(entry.request)
    && JSON.stringify(other.edits ?? null) === JSON.stringify(entry.edits);
  storeSaved([entry, ...savedBuilds.filter((other) => !same(other))].slice(0, 20));
  toast('Saved on this device');
  if (event?.currentTarget) burst(event.currentTarget);
}
$('save').onclick = save;
$('dock-save').onclick = save;
showSaved();

// ---------- Phone action bar ----------
let resultOnScreen = false;
function updateDock() {
  $('dock').hidden = !(resultOnScreen && data?.ok && !$('result').hidden);
}
new IntersectionObserver(([entry]) => {
  resultOnScreen = entry.isIntersecting;
  updateDock();
}).observe($('result'));

const INR_RATE = 90; // matches INR_PER_USD on the server

// ---------- Part details ----------
// Only Viper PC's own search address has been checked; the rest go through Google.
const viaGoogle = (site) => (term) => `https://www.google.com/search?q=site%3A${site}+${term}`;
const shopSearches = [
  ['Vishal Peripherals', viaGoogle('vishalperipherals.com')],
  ['EliteHubs', viaGoogle('elitehubs.com')],
  ['MD Computers', viaGoogle('mdcomputers.in')],
  ['Viper PC', viaGoogle('viperpc.in')],
  ['Computer Hut', viaGoogle('computerhut.in')],
];

function link(text, href) {
  const node = el('a', text);
  node.href = href;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  return node;
}

// One row per store: its price and stock for this part, or a search link when it wasn't found.
function showStorePrices(part) {
  const offers = data.offers?.[part.id] ?? [];
  const rows = shopSearches.map(([label, search]) => {
    const offer = offers.find((o) => o.storeName === label);
    const row = el('li', undefined, offer ? (offer === offers.find((o) => o.inStock) ? 'best' : '') : 'missing');
    const about = el('span', undefined, 'store-about');
    about.append(el('strong', label), el('small', offer ? offer.title : 'Not found in this store’s list'));
    if (!offer) {
      row.append(about, link('Search ↗', search(encodeURIComponent(part.name))));
      return [Infinity, row];
    }
    row.append(about,
      el('span', new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(offer.amount), 'store-price'),
      el('span', offer.inStock ? 'In stock' : 'Out of stock', offer.inStock ? 'stock in' : 'stock out'),
      link('View ↗', offer.url));
    return [offer.inStock ? offer.amount : offer.amount + 1e9, row];
  });
  $('d-store-list').replaceChildren(...rows.sort((a, b) => a[0] - b[0]).map(([, row]) => row));
  const checked = offers.map((o) => o.checkedAt).sort().pop();
  $('d-store-hint').textContent = checked && data.currency !== 'INR'
    ? `Read from each store’s website, last checked ${day(checked)}. Stores charge in rupees; your total converts them at ₹${INR_RATE} per dollar.`
    : checked ? `Read from each store’s website, last checked ${day(checked)}. The lowest in-stock price is used in your total.`
    : 'No store listing was found for this exact part yet. Search links open a Google search of that store.';
}
const dialog = $('detail');

function openDetails(part, fromKeyboard) {
  // Keyboard users get the box immediately.
  dialog.classList.toggle('instant', fromKeyboard);
  const pictures = [picture(part, 'd-img')];
  const boxPhoto = data.photos?.[`${part.id}-box`];
  if (boxPhoto) {
    const retail = el('img', undefined, 'd-img');
    retail.src = boxPhoto;
    retail.alt = `Retail box of ${part.name}`;
    retail.onerror = () => retail.remove();
    pictures.push(retail);
  }
  $('d-picture').replaceChildren(...pictures);
  $('d-caption').textContent = data.photos?.[part.id] ? '' : 'Illustration, not a product photo';
  $('d-category').textContent = [part.category, part.info.brand].join(' · ');
  $('d-name').textContent = part.name;
  $('d-price').textContent = !part.price ? 'Included'
    : part.live ? `${money(part.price)} at ${part.live.store}, checked ${day(part.live.checkedAt)}`
    : part.estimate ? `${money(part.price)} (estimate based on current store prices)`
    : `${money(part.price)} (sample price)`;
  const offer = $('d-offer');
  // The store list below already links to every store listing.
  offer.hidden = !part.live?.url?.startsWith('https://') || Boolean(data.offers?.[part.id]?.length);
  if (!offer.hidden) offer.href = part.live.url;
  $('d-about').textContent = part.info.about;
  $('d-why').textContent = part.why;
  $('d-specs').replaceChildren(...part.info.specs.map(([key, value]) => {
    const row = el('tr');
    const head = el('th', key);
    head.scope = 'row';
    row.append(head, el('td', value));
    return row;
  }));
  const search = $('d-search');
  search.hidden = part.id === 'none' || part.id === 'stock';
  search.href = `https://www.google.com/search?q=${encodeURIComponent(part.name)}`;
  $('d-stores').hidden = search.hidden;
  showStorePrices(part);
  renderSwaps(part);
  dialog.style.transform = '';
  if (!dialog.open) dialog.showModal();
  $('d-scroll').scrollTop = 0;
}

$('d-close').onclick = () => dialog.close();
// A click on the dimmed area outside the box closes it.
dialog.onclick = (event) => { if (event.target === dialog) dialog.close(); };
dialog.oncancel = () => dialog.classList.add('instant');
dialog.onclose = () => { dialog.style.transform = ''; dialog.classList.remove('dragging'); };

// Phones: drag the handle down to close the sheet.
let drag = null;
$('grab').onpointerdown = (event) => {
  if (drag) return; // ignore a second finger
  $('grab').setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, start: event.clientY, y: event.clientY, time: event.timeStamp, speed: 0 };
  dialog.classList.remove('instant');
  dialog.classList.add('dragging');
};
$('grab').onpointermove = (event) => {
  if (event.pointerId !== drag?.id) return;
  const moved = event.clientY - drag.start;
  drag.speed = (event.clientY - drag.y) / Math.max(event.timeStamp - drag.time, 1);
  drag.y = event.clientY;
  drag.time = event.timeStamp;
  // Pulling upwards meets resistance.
  dialog.style.transform = `translateY(${moved > 0 ? moved : moved / 6}px)`;
};
function release(event) {
  if (event.pointerId !== drag?.id) return;
  const moved = event.clientY - drag.start;
  // A quick flick closes it too, unless the finger had paused.
  const flick = drag.speed > 0.5 && event.timeStamp - drag.time < 100 && moved > 20;
  drag = null;
  dialog.classList.remove('dragging');
  dialog.style.transform = '';
  if (event.type === 'pointerup' && (flick || moved > dialog.offsetHeight * 0.35)) dialog.close();
}
$('grab').onpointerup = release;
$('grab').onpointercancel = release;

// ---------- Shared links ----------
function openSharedLink() {
  if (!location.hash.startsWith('#build=')) return;
  try {
    const shared = JSON.parse(decodeURIComponent(location.hash.slice(7)));
    fill(shared);
    const request = answers();
    if (request.description.length >= 3) build(request, typeof shared.tier === 'string' ? shared.tier : 'Recommended', shared.edits ?? null);
  } catch {
    toast('That shared link is incomplete.');
  }
}
addEventListener('hashchange', openSharedLink);
openSharedLink();

// ---------- Page effects ----------
// Sections below the fold fade up when first reached.
if ('IntersectionObserver' in window && !still()) {
  const arrivals = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove('waiting');
      arrivals.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const part of document.querySelectorAll('.reveal')) {
    if (part.getBoundingClientRect().top < innerHeight) continue;
    part.classList.add('waiting');
    arrivals.observe(part);
  }
}
// The soft light on cards follows the mouse.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('pointermove', (event) => {
    const card = event.target.closest?.('.glowable');
    if (!card) return;
    const edge = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${event.clientX - edge.left}px`);
    card.style.setProperty('--my', `${event.clientY - edge.top}px`);
  }, { passive: true });
}

// ---------- Showpiece effects ----------
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// A few sparks fly out of the Save button.
function burst(from) {
  if (still()) return;
  const box = from.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const spark = el('span', undefined, 'spark');
    spark.style.left = `${box.left + box.width / 2}px`;
    spark.style.top = `${box.top + box.height / 2}px`;
    document.body.append(spark);
    const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
    const reach = 36 + Math.random() * 44;
    spark.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * reach}px), calc(-50% + ${Math.sin(angle) * reach}px)) scale(0.2)`, opacity: 0 },
    ], { duration: 650, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }).onfinish = () => spark.remove();
  }
}

// "Your PC." decodes from random symbols on arrival.
(function scramble(node) {
  if (!node || still()) return;
  const final = node.textContent;
  const symbols = '01<>/{}[]#%&*+=';
  let began;
  const tick = (now) => {
    began ??= now;
    const t = (now - began) / 900;
    node.textContent = [...final].map((ch, i) => (ch === ' ' || i < t * final.length ? ch : symbols[Math.floor(Math.random() * symbols.length)])).join('');
    if (t < 1) requestAnimationFrame(tick);
    else node.textContent = final;
  };
  setTimeout(() => requestAnimationFrame(tick), 300);
}($('scramble')));

// A slow network of dots drifts behind the headline and moves aside for the pointer.
(function startSky() {
  const canvas = $('sky');
  const context = canvas?.getContext('2d');
  if (!context) return;
  const pointer = { x: -1e4, y: -1e4 };
  let points = [];
  let width = 0;
  let height = 0;
  let running = false;
  let visible = true;
  let frame;
  function size() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const count = Math.round(Math.min(70, (width * height) / 12000));
    points = Array.from({ length: count }, () => ({ x: Math.random() * width, y: Math.random() * height, vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3 }));
  }
  function draw() {
    const tint = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    context.clearRect(0, 0, width, height);
    context.fillStyle = tint;
    context.strokeStyle = tint;
    for (const p of points) {
      if (!running) break;
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < 120 && d > 0) { p.x += (dx / d) * 0.8; p.y += (dy / d) * 0.8; }
    }
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const d = Math.hypot(points[i].x - points[j].x, points[i].y - points[j].y);
        if (d > 110) continue;
        context.globalAlpha = (1 - d / 110) * 0.35;
        context.beginPath();
        context.moveTo(points[i].x, points[i].y);
        context.lineTo(points[j].x, points[j].y);
        context.stroke();
      }
    }
    context.globalAlpha = 0.7;
    for (const p of points) {
      context.beginPath();
      context.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    if (running) frame = requestAnimationFrame(draw);
  }
  const update = () => {
    const on = visible && !document.hidden && !still();
    if (on === running) return;
    running = on;
    cancelAnimationFrame(frame);
    if (on) frame = requestAnimationFrame(draw);
  };
  size();
  draw();
  redrawSky = () => { if (!running) draw(); };
  let resizeTimer;
  addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { size(); draw(); }, 150); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(canvas);
  document.addEventListener('visibilitychange', update);
  if (finePointer) {
    const hero = canvas.parentElement;
    hero.addEventListener('pointermove', (event) => {
      const box = canvas.getBoundingClientRect();
      pointer.x = event.clientX - box.left;
      pointer.y = event.clientY - box.top;
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1e4; });
  }
}());

if (finePointer && !still()) {
  // The PC drawing tilts towards the pointer.
  const hero = document.querySelector('.hero');
  const rig = document.querySelector('.rig-wrap');
  hero.addEventListener('pointermove', (event) => {
    const box = hero.getBoundingClientRect();
    rig.style.setProperty('--ry', `${((event.clientX - box.left) / box.width - 0.5) * 18}deg`);
    rig.style.setProperty('--rx', `${((event.clientY - box.top) / box.height - 0.5) * -14}deg`);
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { rig.style.setProperty('--rx', '0deg'); rig.style.setProperty('--ry', '0deg'); });

  // Main buttons lean towards the pointer.
  for (const node of document.querySelectorAll('.magnetic')) {
    node.addEventListener('pointermove', (event) => {
      const box = node.getBoundingClientRect();
      node.style.translate = `${(event.clientX - box.left - box.width / 2) * 0.15}px ${(event.clientY - box.top - box.height / 2) * 0.25}px`;
    });
    node.addEventListener('pointerleave', () => { node.style.translate = ''; });
  }
}

// Numbers count up when the stats come into view.
(function countStats() {
  const goals = { parts: catalogSize() };
  const numbers = [...document.querySelectorAll('[data-count]')];
  const goalOf = (node) => Number(goals[node.dataset.count] ?? node.dataset.count);
  if (still() || !('IntersectionObserver' in window)) {
    for (const node of numbers) node.textContent = goalOf(node);
    return;
  }
  const watcher = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watcher.disconnect();
    let began;
    const tick = (now) => {
      began ??= now;
      const t = Math.min((now - began) / 1100, 1);
      for (const node of numbers) node.textContent = Math.round(goalOf(node) * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  watcher.observe(document.querySelector('.stats'));
}());
