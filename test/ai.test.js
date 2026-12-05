// Runs the real SDK against a pretend API on this computer: no account, no cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { parseWithAi } from '../lib/ai.js';

test('AI step sends the description and reads the structured reply', async (t) => {
  let seen;
  const answer = {
    useCases: ['ai'], budgetAmount: 250000, budgetCurrency: 'INR', minRamGb: 64, minVramGb: 500,
    storageGb: 2000, needsCuda: true, quiet: true, compact: false, wifi: false, summary: 'A quiet AI PC.',
  };
  let stopReason = 'end_turn';
  const fake = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    seen = { url: req.url, headers: req.headers, body: JSON.parse(body) };
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-opus-5-5',
      content: [{ type: 'text', text: JSON.stringify(answer) }],
      stop_reason: stopReason, usage: { input_tokens: 1, output_tokens: 1 },
    }));
  });
  fake.listen(0, '127.0.0.1');
  await once(fake, 'listening');
  t.after(() => fake.close());
  process.env.RIGWISE_API_URL =`http://127.0.0.1:${fake.address().port}`;
  process.env.ANTHROPIC_API_KEY = 'dummy-test-value';

  const result = await parseWithAi('quiet AI box');

  assert.match(seen.url, /^\/v1\/messages/);
  assert.match(seen.headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.equal(seen.body.model, 'claude-opus-5-5');
  assert.equal(seen.body.fallbacks, 'default');
  assert.equal(seen.body.output_config.format.type, 'json_schema');
  assert.equal(seen.body.messages[0].content, 'quiet AI box');
  assert.deepEqual(result.budget, { amount: 250000, currency: 'INR' });
  assert.equal(result.minVramGb, 96); // out-of-range values are capped
  assert.equal(result.summary, 'A quiet AI PC.');

  stopReason = 'refusal';
  await assert.rejects(parseWithAi('anything'), /refusal/);
});
