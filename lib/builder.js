// Picks parts. No AI here on purpose: compatibility and prices must never be guessed.
import * as c from './catalog.js';
import { profiles } from './profiles.js';
import { holdsBack } from './swap.js';

const cheapest = (list) => list.reduce((best, x) => (!best || x.price < best.price ? x : best), null);

export function peakWatts(cpu, gpu) {
  return cpu.peakW + gpu.watts + 80; // 80W for board, drives and fans
}

// Combine several uses: strictest minimum, highest target, averaged weights.
function mergeNeeds(req) {
  const list = req.useCases.map((id) => profiles[id]);
  const min = { ramGb: 0, vramGb: 0, storageGb: 0 };
  const target = {};
  const weight = {};
  for (const p of list) {
    for (const k in min) min[k] = Math.max(min[k], p.min[k]);
    for (const k in p.target) target[k] = Math.max(target[k] ?? 0, p.target[k]);
    for (const k in p.weight) weight[k] = (weight[k] ?? 0) + p.weight[k] / list.length;
  }
  min.ramGb = Math.max(min.ramGb, req.minRamGb ?? 0);
  min.vramGb = Math.max(min.vramGb, req.minVramGb ?? 0);
  min.storageGb = Math.max(min.storageGb, req.storageGb ?? 0);
  if (min.vramGb >= 48) min.ramGb = Math.max(min.ramGb, 64); // system memory should keep up with a large model
  return {
    min, target, weight,
    cuda: Boolean(req.needsCuda) || list.some((p) => p.cuda),
    defaultBudget: Math.max(...list.map((p) => p.budget)),
  };
}

function score(needs, cpu, gpu, ram, disk) {
  const have = {
    cpuGame: cpu.game, cpuMulti: cpu.multi, gpuGame: gpu.game, gpuAi: gpu.ai,
    vramGb: gpu.vram, ramGb: ram.gb, storageGb: disk.gb,
  };
  // Weighted geometric mean, so one weak part (a bottleneck) drags the score down.
  let sum = 0;
  let total = 0;
  for (const k in needs.weight) {
    const ratio = Math.min(1, have[k] / needs.target[k]);
    sum += needs.weight[k] * Math.log(Math.max(ratio, 0.03));
    total += needs.weight[k];
  }
  return Math.exp(sum / total);
}

// Cheapest compatible board, cooler, case and PSU for a CPU + GPU + RAM choice.
function supportingParts(c, req, cpu, gpu, ram) {
  const watts = peakWatts(cpu, gpu);
  const psu = cheapest(c.psus.filter((p) => p.watts >= watts * 1.3));
  if (!psu) return null;
  const boards = c.motherboards.filter((b) =>
    b.socket === cpu.socket && b.ramType === ram.type && b.maxRam >= ram.gb && b.maxCpuW >= cpu.peakW);
  const coolers = c.coolers.filter((k) =>
    k.maxW >= cpu.peakW &&
    (k.id !== 'stock' || (cpu.stockCooler && !req.quiet)) &&
    (!req.quiet || k.quiet));

  let best = null;
  for (const board of boards) {
    const wifi = req.wifi && !board.wifi ? c.wifiCard : null;
    for (const cooler of coolers) {
      for (const box of c.cases) {
        if (!box.forms.includes(board.form)) continue;
        if (gpu.length > box.maxGpu || cooler.height > box.maxCooler || cooler.radiator > box.maxRadiator) continue;
        if (req.compact && !box.compact) continue;
        if (req.quiet && !req.compact && !box.quiet) continue;
        const price = board.price + cooler.price + box.price + psu.price + (wifi?.price ?? 0);
        if (!best || price < best.price) best = { board, cooler, box, psu, wifi, price };
      }
    }
  }
  return best;
}

function allBuilds(c, req, needs) {
  const builds = [];
  for (const cpu of c.cpus) {
    for (const gpu of c.gpus) {
      if (gpu.id === 'none' && !cpu.igpu) continue;
      if (gpu.vram < needs.min.vramGb) continue;
      if (needs.cuda && !gpu.cuda) continue;
      for (const ram of c.rams) {
        if (ram.gb < needs.min.ramGb) continue;
        const rest = supportingParts(c, req, cpu, gpu, ram);
        if (!rest) continue;
        for (const disk of c.storage) {
          if (disk.gb < needs.min.storageGb) continue;
          const price = cpu.price + gpu.price + ram.price + disk.price + rest.price;
          builds.push({ cpu, gpu, ram, disk, ...rest, price, score: score(needs, cpu, gpu, ram, disk) });
        }
      }
    }
  }
  return builds;
}

// Best score within budget, with a small nudge against paying for no benefit.
function pickBest(builds, budget) {
  let best = null;
  let bestValue = -Infinity;
  for (const b of builds) {
    if (b.price > budget) continue;
    const value = b.score - 0.03 * (b.price / budget);
    if (value > bestValue) { best = b; bestValue = value; }
  }
  return best;
}

function describe(b, needs) {
  const watts = peakWatts(b.cpu, b.gpu);
  const parts = [
    ['Processor', b.cpu, `${b.cpu.socket} platform, relative multi-core score ${b.cpu.multi}/100.`],
    ['Graphics card', b.gpu, b.gpu.id === 'none'
      ? 'The processor’s built-in graphics is enough for this use.'
      : `${b.gpu.vram}GB video memory${needs.cuda ? ', CUDA support for AI frameworks' : ''}.`],
    ['Motherboard', b.board, `Matches the ${b.cpu.socket} socket and ${b.ram.type} memory.`],
    ['Memory', b.ram, `${b.ram.gb}GB for a requirement of at least ${needs.min.ramGb}GB.`],
    ['Storage', b.disk, 'Fast NVMe drive for the system, apps and projects.'],
    ['CPU cooler', b.cooler, `Rated for ${b.cooler.maxW}W; this CPU peaks around ${b.cpu.peakW}W.`],
    ['Power supply', b.psu, `Estimated peak draw ${watts}W, leaving safe headroom.`],
    ['Case', b.box, `Fits the ${b.board.form} board${b.gpu.length ? ` and a ${b.gpu.length}mm graphics card` : ''}.`],
  ];
  if (b.wifi) parts.push(['Wireless', b.wifi, 'Added because this motherboard has no built-in WiFi.']);
  return {
    parts: parts.map(([category, part, why]) => ({ category, id: part.id, name: part.name, price: part.price, why })),
    total: b.price,
    peakWatts: watts,
    fit: Math.round(b.score * 100),
  };
}

// The catalog with any live prices (in USD) swapped in for the sample ones.
function priced(prices) {
  const swap = (part) => (prices[part.id] ? { ...part, price: prices[part.id] } : part);
  const lists = Object.fromEntries(['cpus', 'gpus', 'motherboards', 'rams', 'storage', 'coolers', 'psus', 'cases']
    .map((key) => [key, c[key].map(swap)]));
  return { ...lists, wifiCard: swap(c.wifiCard) };
}

export function recommend(req, prices = {}) {
  const needs = mergeNeeds(req);
  const budget = req.budgetUsd ?? needs.defaultBudget;
  const all = allBuilds(priced(prices), req, needs);
  // Where game speed matters, never suggest a processor that holds the graphics card back,
  // unless the requirements leave nothing else.
  const matched = needs.weight.cpuGame ? all.filter((b) => !holdsBack(b.cpu, b.gpu)) : all;
  const builds = matched.length ? matched : all;
  if (!builds.length) {
    return { ok: false, message: 'No combination in the current parts list meets all of these requirements. Try less memory or storage, or drop the small/quiet preference.' };
  }
  const warnings = [];
  let main = pickBest(builds, budget);
  if (!main) {
    // Allow a little above the absolute cheapest, so the build isn't badly lopsided.
    main = pickBest(builds, cheapest(builds).price * 1.15);
    const lead = req.budgetUsd == null ? 'These needs cost more than the usual budget for this kind of PC.' : 'Your budget is too low for these needs.';
    warnings.push(`${lead} This is a lean build that meets them, about $${Math.round(main.price - budget)} over.`);
  }
  if (req.useCases.includes('ai') && main.gpu.vram < 24) {
    warnings.push(`With ${main.gpu.vram}GB of video memory, large language models will need to be small or heavily quantized.`);
  }

  const options = [{ tier: 'Recommended', ...describe(main, needs) }];
  const saver = pickBest(builds, Math.min(budget, main.price) * 0.8);
  if (saver) options.unshift({ tier: 'Save money', ...describe(saver, needs) });
  const upgrade = pickBest(builds, Math.max(budget, main.price) * 1.3);
  if (upgrade && upgrade.price > main.price && upgrade.score > main.score + 0.02) {
    options.push({ tier: 'Step up', ...describe(upgrade, needs) });
  }
  return { ok: true, budgetUsd: budget, budgetAssumed: req.budgetUsd == null, needs: needs.min, cuda: needs.cuda, warnings, options };
}
