// Part swapping and performance figures. Runs in the browser as well as on the server,
// so a visitor can change a part instantly and the fit rules are still checked.
import * as c from './catalog.js';

const categoryLists = {
  Processor: 'cpus', 'Graphics card': 'gpus', Motherboard: 'motherboards', Memory: 'rams', Storage: 'storage',
  'CPU cooler': 'coolers', 'Power supply': 'psus', Case: 'cases',
  Monitor: 'monitors', Keyboard: 'keyboards', Mouse: 'mice', Headset: 'headsets',
};

export const swappable = (category) => Object.hasOwn(categoryLists, category);

export function findPart(category, id) {
  if (category === 'Wireless') return id === c.wifiCard.id ? c.wifiCard : null;
  return c[categoryLists[category]]?.find((p) => p.id === id) ?? null;
}

export const buildWatts = (cpu, gpu) => cpu.peakW + gpu.watts + 80;

// parts: category -> catalog part. rules: what the visitor asked for.
export function fits(parts, rules) {
  const { Processor: cpu, 'Graphics card': gpu, Motherboard: board, Memory: ram, Storage: disk, 'CPU cooler': cooler, 'Power supply': psu, Case: box } = parts;
  return cpu.socket === board.socket
    && ram.type === board.ramType && ram.gb <= board.maxRam && cpu.peakW <= board.maxCpuW
    && cooler.maxW >= cpu.peakW && (cooler.id !== 'stock' || (cpu.stockCooler && !rules.quiet)) && (!rules.quiet || cooler.quiet)
    && psu.watts >= buildWatts(cpu, gpu) * 1.3
    && box.forms.includes(board.form) && gpu.length <= box.maxGpu && cooler.height <= box.maxCooler && cooler.radiator <= box.maxRadiator
    && (!rules.compact || box.compact) && (!rules.quiet || rules.compact || box.quiet)
    && (gpu.id !== 'none' || cpu.igpu)
    && gpu.vram >= (rules.minVramGb ?? 0) && (!rules.cuda || gpu.cuda)
    && ram.gb >= (rules.minRamGb ?? 0) && disk.gb >= (rules.minStorageGb ?? 0);
}

// Every other part of this kind that keeps the whole build working.
export function swapOptions(parts, category, rules) {
  const list = c[categoryLists[category]] ?? [];
  return list.filter((p) => p.id !== parts[category]?.id && fits({ ...parts, [category]: p }, rules));
}

// How many real parts the list holds (not counting "no card" or the boxed cooler).
export const catalogSize = () => Object.values(c).flat().filter((p) => p?.id && p.id !== 'none' && p.id !== 'stock').length;

// A processor this far behind the graphics card holds it back in fast-paced games.
export function holdsBack(cpu, gpu) {
  return gpu.id !== 'none' && gpu.game > cpu.game * 1.35;
}

// Relative scores out of 100, against the fastest parts in the list.
// (Not named "performance", which would hide the browser's own performance timer in the demo.)
export function buildPerformance(parts) {
  const cpu = parts.Processor;
  const gpu = parts['Graphics card'];
  const notes = [];
  if (holdsBack(cpu, gpu)) notes.push('The processor may hold this graphics card back in some fast-paced games.');
  if (gpu.id !== 'none' && cpu.game > gpu.game * 2.2) notes.push('The graphics card is the limit for games; the processor has room to spare.');
  return {
    bars: [
      ['Gaming', Math.round(0.25 * cpu.game + 0.75 * gpu.game)],
      ['Multi-core work', cpu.multi],
      ['AI and GPU compute', gpu.ai],
    ],
    facts: [
      ['Video memory', gpu.vram ? `${gpu.vram} GB` : 'Shared'],
      ['System memory', `${parts.Memory.gb} GB`],
      ['Storage', parts.Storage.gb >= 1000 ? `${parts.Storage.gb / 1000} TB` : `${parts.Storage.gb} GB`],
    ],
    notes,
  };
}
