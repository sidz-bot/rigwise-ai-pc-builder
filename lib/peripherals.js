// Picks a monitor, keyboard, mouse and headset to go with a build. Fixed rules, no AI.
import * as c from './catalog.js';

export const peripheralKinds = ['monitor', 'keyboard', 'mouse', 'headset'];

// Each rule lists the model for a small, medium and large budget.
const picks = {
  monitor: {
    list: () => c.monitors, label: 'Monitor',
    play: ['mon-fhd', 'mon-qhd', 'mon-qhd'],
    create: ['mon-fhd', 'mon-qhd', 'mon-4k'],
    work: ['mon-fhd', 'mon-fhd', 'mon-4k'],
  },
  keyboard: {
    list: () => c.keyboards, label: 'Keyboard',
    play: ['kb-k552', 'kb-k552', 'kb-k8'],
    create: ['kb-k120', 'kb-k120', 'kb-mxs'],
    work: ['kb-k120', 'kb-k120', 'kb-mxs'],
    code: ['kb-k120', 'kb-k552', 'kb-k8'],
  },
  mouse: {
    list: () => c.mice, label: 'Mouse',
    play: ['ms-g304', 'ms-g304', 'ms-gpx2'],
    create: ['ms-b100', 'ms-g304', 'ms-mx3s'],
    work: ['ms-b100', 'ms-g304', 'ms-mx3s'],
  },
  headset: {
    list: () => c.headsets, label: 'Headset',
    play: ['hs-stinger2', 'hs-cloud3', 'hs-cloud3'],
    create: ['hs-stinger2', 'hs-cloud3', 'hs-m50x'],
    work: ['hs-stinger2', 'hs-stinger2', 'hs-cloud3'],
  },
};

const reasons = {
  play: 'Chosen for gaming.',
  create: 'Chosen for creative work.',
  work: 'Chosen for everyday work.',
  code: 'Chosen for long typing sessions.',
};

function styleFor(useCases) {
  if (useCases.includes('gaming') || useCases.includes('streaming')) return 'play';
  if (useCases.includes('video') || useCases.includes('render')) return 'create';
  if (useCases.includes('programming') || useCases.includes('ai')) return 'code';
  return 'work';
}

// Keeps only known kinds, once each, in a steady order.
export const wantedPeripherals = (list) => peripheralKinds.filter((kind) => Array.isArray(list) && list.includes(kind));

// budgetUsd is the whole budget. Peripherals aim to take no more than about a third of it.
export function pickPeripherals(kinds, useCases, budgetUsd, prices = {}) {
  const style = styleFor(useCases);
  const at = (level) => kinds.map((kind) => {
    const rule = picks[kind];
    const used = rule[style] ? style : 'work';
    const item = rule.list().find((x) => x.id === rule[used][level]);
    return { category: rule.label, id: item.id, name: item.name, price: prices[item.id] ?? item.price, why: reasons[used], extra: true };
  });
  const cost = (items) => items.reduce((sum, x) => sum + x.price, 0);
  let level = budgetUsd < 900 ? 0 : budgetUsd < 2200 ? 1 : 2;
  while (level > 0 && cost(at(level)) > budgetUsd * 0.35) level--;
  const items = at(level);
  return { items, cost: cost(items) };
}
