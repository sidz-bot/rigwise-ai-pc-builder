// AI step: turns the user's own words into structured requirements.
// The AI never chooses parts or prices; lib/builder.js does that.
import { useCaseIds } from './profiles.js';

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['useCases', 'budgetAmount', 'budgetCurrency', 'minRamGb', 'minVramGb', 'storageGb', 'needsCuda', 'quiet', 'compact', 'wifi', 'summary'],
  properties: {
    useCases: { type: 'array', items: { type: 'string', enum: useCaseIds } },
    budgetAmount: { type: ['number', 'null'] },
    budgetCurrency: { type: ['string', 'null'], enum: ['USD', 'INR', null] },
    minRamGb: { type: 'integer' },
    minVramGb: { type: 'integer' },
    storageGb: { type: 'integer' },
    needsCuda: { type: 'boolean' },
    quiet: { type: 'boolean' },
    compact: { type: 'boolean' },
    wifi: { type: 'boolean' },
    summary: { type: 'string' },
  },
};

const system = `You read a person's description of what they will use a desktop PC for and extract their requirements.
- useCases: every category that applies, most important first. At least one.
- budgetAmount / budgetCurrency: only if they state a budget, otherwise null.
- minRamGb, minVramGb, storageGb: set from the software and workloads they name (for example, the video memory a local AI model of that size needs). Use 0 when nothing specific is implied.
- needsCuda: true when their software needs an NVIDIA GPU.
- quiet, compact, wifi: true only if they ask for it or clearly imply it.
- summary: one or two plain sentences, addressed to the user, saying what you understood.
Do not recommend specific parts or prices.`;

let client;

async function getClient() {
  if (client === undefined) {
    try {
      const { default: Anthropic } = await import('@anthropic-ai/sdk');
      // The address is set here so a stray ANTHROPIC_BASE_URL can't redirect the key.
      const baseURL = process.env.RIGWISE_API_URL || 'https://api.anthropic.com';
      client = new Anthropic({ baseURL, timeout: 30_000, maxRetries: 1 });
    } catch {
      client = null; // SDK not installed
    }
  }
  return client;
}

const clamp = (n, max) => Math.min(Math.max(Number(n) || 0, 0), max);

// Returns requirements, or null if AI isn't set up. Throws if the request fails.
export async function parseWithAi(description) {
  const anthropic = await getClient();
  if (!anthropic) return null;

  const response = await anthropic.beta.messages.create({
    model: process.env.CLAUDE_MODEL || 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system,
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    messages: [{ role: 'user', content: description }],
  });

  if (response.stop_reason !== 'end_turn') throw new Error(`AI stopped early: ${response.stop_reason}`);
  const text = response.content.find((b) => b.type === 'text')?.text;
  const out = JSON.parse(text);
  const useCases = [...new Set(out.useCases)].filter((id) => useCaseIds.includes(id));
  return {
    useCases: useCases.length ? useCases : ['office'],
    budget: out.budgetAmount > 0 ? { amount: out.budgetAmount, currency: out.budgetCurrency } : null,
    minRamGb: clamp(out.minRamGb, 192),
    minVramGb: clamp(out.minVramGb, 96),
    storageGb: clamp(out.storageGb, 8000),
    needsCuda: out.needsCuda,
    quiet: out.quiet,
    compact: out.compact,
    wifi: out.wifi,
    summary: out.summary,
  };
}
