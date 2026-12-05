// Offline fallback: reads the description with simple keyword rules.

const patterns = {
  office: /\b(office|excel|word|spreadsheets?|email|browsing|accounting|billing|everyday|home use|student|school|online class(es)?|zoom)\b/,
  programming: /\b(programming|coding|developer|development|software|docker|virtual machines?|vms?|compil\w*|android studio)\b/,
  gaming: /\b(gam(e|es|ing)|valorant|fortnite|gta|cyberpunk|minecraft|fps|1440p|esports?)\b/,
  streaming: /\b(stream(ing|er)?|obs|twitch|content creat\w*)\b/,
  video: /\b(video edit\w*|editing videos?|premiere|davinci|resolve|after effects|youtube)\b/,
  render: /\b(3d|blender|render\w*|maya|cinema 4d|cad|autocad|solidworks|revit|unreal)\b/,
  ai: /\b(ai|a\.i\.|machine learning|deep learning|ml|llms?|llama|stable diffusion|comfyui|pytorch|tensorflow|train(ing)? (a )?models?|fine[- ]?tun\w*|data science)\b/,
};

export function parseBudget(text) {
  const t = text.toLowerCase().replace(/(\d),(?=\d)/g, '$1');
  const unit = '(k|lakhs?|lacs?)?\\b';
  const money = [
    [new RegExp(`(?:\\$|usd\\s*)\\s*(\\d+(?:\\.\\d+)?)\\s*${unit}`), 'USD'],
    [new RegExp(`(?:₹|\\brs\\.?|\\binr)\\s*(\\d+(?:\\.\\d+)?)\\s*${unit}`), 'INR'],
    [new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}\\s*(?:dollars?|usd)\\b`), 'USD'],
    [new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}\\s*(?:rupees?|inr)\\b`), 'INR'],
    [/(\d+(?:\.\d+)?)\s*(lakhs?|lacs?)\b/, 'INR'],
    [new RegExp(`(?:budget|under|around|upto|up to)(?:\\s+(?:of|is|:))?\\s*(\\d+(?:\\.\\d+)?)\\s*${unit}`), null],
  ];
  for (const [re, currency] of money) {
    const m = t.match(re);
    if (!m) continue;
    let amount = Number(m[1]);
    if (m[2] === 'k') amount *= 1000;
    else if (m[2]) amount *= 100000;
    if (amount < 100) continue;
    return { amount, currency };
  }
  return null;
}

function vramFor(t) {
  if (/\b(65|70)\s?b\b/.test(t)) return 48;
  if (/\b(1[0-9]{2}|[4-9]05)\s?b\b/.test(t)) return 96;
  if (/\b(2[4-9]|3[0-4])\s?b\b|fine[- ]?tun|train/.test(t)) return 24;
  if (/\b(12|13|14|20)\s?b\b|stable diffusion|comfyui|image generation/.test(t)) return 16;
  return 0;
}

export function parseWithKeywords(description) {
  const t = description.toLowerCase();
  const useCases = Object.keys(patterns).filter((id) => patterns[id].test(t));
  const guessed = useCases.length === 0;
  if (guessed) useCases.push('office');
  const ram = t.match(/(\d{2,3})\s?gb\s+(of\s+)?(ram|memory)/);
  const disk = t.match(/(\d{1,2})\s?tb/);
  return {
    useCases,
    budget: parseBudget(description),
    minRamGb: ram ? Number(ram[1]) : 0,
    minVramGb: useCases.includes('ai') ? vramFor(t) : 0,
    storageGb: disk ? Number(disk[1]) * 1000 : 0,
    needsCuda: useCases.includes('ai'),
    quiet: /\b(quiet|silent|noise|noiseless)\b/.test(t),
    compact: /\b(compact|small (pc|case|form)|mini[- ]?itx|sff|portable)\b/.test(t),
    wifi: /\b(wi-?fi|wireless|bluetooth)\b/.test(t),
    summary: guessed
      ? 'I couldn’t tell the main use from your description, so this is a general-purpose build. Mention what you will run on it for a better match.'
      : '',
  };
}
