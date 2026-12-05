import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../lib/catalog.js';
import { details } from '../lib/details.js';
import { recommend, peakWatts } from '../lib/builder.js';
import { useCaseIds } from '../lib/profiles.js';
import { parseWithKeywords, parseBudget } from '../lib/keywords.js';
import { buildReply } from '../lib/respond.js';
import { fits, findPart, swapOptions, holdsBack } from '../lib/swap.js';

const find = (list, option, category) => list.find((x) => x.id === option.parts.find((p) => p.category === category).id);

test('every suggested build is compatible', () => {
  let checked = 0;
  for (const use of useCaseIds) {
    for (const budgetUsd of [null, 300, 800, 1500, 3000, 8000, 30000]) {
      for (const prefs of [{}, { quiet: true }, { compact: true }, { wifi: true }]) {
        const result = recommend({ useCases: [use], budgetUsd, ...prefs });
        if (!result.ok) continue;
        for (const o of result.options) {
          const cpu = find(c.cpus, o, 'Processor');
          const gpu = find(c.gpus, o, 'Graphics card');
          const board = find(c.motherboards, o, 'Motherboard');
          const ram = find(c.rams, o, 'Memory');
          const cooler = find(c.coolers, o, 'CPU cooler');
          const psu = find(c.psus, o, 'Power supply');
          const box = find(c.cases, o, 'Case');
          assert.equal(cpu.socket, board.socket);
          assert.equal(ram.type, board.ramType);
          assert.ok(ram.gb <= board.maxRam && cpu.peakW <= board.maxCpuW && cpu.peakW <= cooler.maxW);
          assert.ok(psu.watts >= peakWatts(cpu, gpu) * 1.3);
          assert.ok(box.forms.includes(board.form) && gpu.length <= box.maxGpu);
          assert.ok(cooler.height <= box.maxCooler && cooler.radiator <= box.maxRadiator);
          if (use === 'ai') assert.ok(gpu.cuda && gpu.vram >= 12);
          if (prefs.compact) assert.ok(box.compact);
          if (prefs.wifi) assert.ok(board.wifi || o.parts.some((p) => p.id === 'wifi'));
          assert.equal(o.total, o.parts.reduce((sum, p) => sum + p.price, 0));
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 200, `only ${checked} builds checked`);
});

test('every part has information to show', () => {
  const lists = [c.cpus, c.gpus, c.motherboards, c.rams, c.storage, c.coolers, c.psus, c.cases, [c.wifiCard], c.monitors, c.keyboards, c.mice, c.headsets];
  for (const part of lists.flat()) assert.ok(details[part.id]?.specs.length, part.id);
});

test('stays within an achievable budget', () => {
  for (const budgetUsd of [1500, 3000, 8000]) {
    const result = recommend({ useCases: ['gaming'], budgetUsd });
    assert.ok(result.options.find((o) => o.tier === 'Recommended').total <= budgetUsd);
  }
});

test('game builds never pair a card with a processor that holds it back', () => {
  // Prices that would otherwise make a slow processor with a fast card the best deal.
  const prices = { 'r5-5600g': 20, 'i5-12400': 400, 'r5-8600g': 450, 'r5-7600': 500 };
  for (const useCases of [['gaming'], ['streaming'], ['gaming', 'ai']]) {
    for (const budgetUsd of [800, 1200, 1700, 2200, 3000, 6000]) {
      for (const list of [{}, prices]) {
        const result = recommend({ useCases, budgetUsd }, list);
        for (const o of result.options) {
          const cpu = find(c.cpus, o, 'Processor');
          const gpu = find(c.gpus, o, 'Graphics card');
          assert.ok(!holdsBack(cpu, gpu), `${useCases} ${budgetUsd}: ${cpu.id} with ${gpu.id}`);
        }
      }
    }
  }
});

test('office PC does not waste money on a graphics card', () => {
  const result = recommend({ useCases: ['office'], budgetUsd: 3000 });
  const main = result.options.find((o) => o.tier === 'Recommended');
  assert.equal(find(c.gpus, main, 'Graphics card').id, 'none');
  assert.ok(main.total < 1000);
});

test('warns when the budget is too low', () => {
  assert.match(recommend({ useCases: ['ai'], budgetUsd: 300 }).warnings[0], /too low/);
});

test('reads uses, preferences and memory needs from text', () => {
  const r = parseWithKeywords('I want to run 70B LLMs locally, quiet, with wifi');
  assert.deepEqual(r.useCases, ['ai']);
  assert.equal(r.minVramGb, 48);
  assert.ok(r.quiet && r.wifi);
});

test('reads budgets', () => {
  assert.deepEqual(parseBudget('under $1,500'), { amount: 1500, currency: 'USD' });
  assert.deepEqual(parseBudget('budget ₹80,000'), { amount: 80000, currency: 'INR' });
  assert.deepEqual(parseBudget('about 1.5 lakh'), { amount: 150000, currency: 'INR' });
  assert.deepEqual(parseBudget('budget of 2k'), { amount: 2000, currency: null });
  assert.equal(parseBudget('I run 70B models for 3 users 5 days'), null);
});

test('peripherals are added and paid for out of the budget', () => {
  const needs = parseWithKeywords('gaming pc');
  const plain = buildReply(needs, { currency: 'USD', budget: 1500 }, 'keywords', false);
  const full = buildReply(needs, { currency: 'USD', budget: 1500, peripherals: ['mouse', 'monitor', 'keyboard', 'headset', 'nonsense'] }, 'keywords', false);
  assert.equal(full.budgetUsd, 1500);
  const main = full.options.find((o) => o.tier === 'Recommended');
  const extras = main.parts.filter((p) => p.extra);
  assert.deepEqual(extras.map((p) => p.category), ['Monitor', 'Keyboard', 'Mouse', 'Headset']);
  assert.ok(extras.every((p) => p.info.specs.length));
  assert.equal(main.total, main.parts.reduce((sum, p) => sum + p.price, 0));
  assert.ok(main.total <= 1500);
  assert.ok(main.total - main.extrasTotal < plain.options.find((o) => o.tier === 'Recommended').total);
  assert.equal(plain.options[0].parts.filter((p) => p.extra).length, 0);
});

test('without a budget, peripherals are added on top of the usual PC budget', () => {
  const needs = parseWithKeywords('office work');
  const plain = buildReply(needs, {}, 'keywords', false);
  const full = buildReply(needs, { peripherals: ['monitor'] }, 'keywords', false);
  assert.equal(full.budgetUsd, plain.budgetUsd + full.options[0].extrasTotal);
});

test('swap rules agree with the builder, and every offered swap still fits', () => {
  let checked = 0;
  for (const text of ['office work', 'gaming pc, quiet', 'video editing in a small compact case', 'run 70B llm locally', 'blender rendering with wifi', 'programming with docker']) {
    for (const budget of ['', 800, 3000]) {
      const reply = buildReply(parseWithKeywords(text), { currency: 'USD', budget, peripherals: ['monitor'] }, 'keywords', false);
      if (!reply.ok) continue;
      for (const o of reply.options) {
        const parts = Object.fromEntries(o.parts.map((p) => [p.category, findPart(p.category, p.id)]));
        assert.ok(fits(parts, reply.rules), `${text} ${o.tier}`);
        for (const category of ['Processor', 'Graphics card', 'Motherboard', 'Memory', 'Power supply', 'Case', 'CPU cooler']) {
          for (const alt of swapOptions(parts, category, reply.rules)) {
            assert.ok(fits({ ...parts, [category]: alt }, reply.rules));
            checked++;
          }
        }
      }
    }
  }
  assert.ok(checked > 50, `only ${checked} swaps checked`);
});
