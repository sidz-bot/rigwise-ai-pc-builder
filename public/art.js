// Drawn illustrations for parts that don't have a photo yet.

const accents = {
  AMD: '#b9786b', Intel: '#7f9bb0', NVIDIA: '#93a878', ASUS: '#9d93ad', MSI: '#b9786b', Gigabyte: '#c0936a',
  Corsair: '#8fb0d3', 'G.Skill': '#b9786b', Crucial: '#7f9bb0', 'Western Digital': '#9d93ad', Samsung: '#8495ab',
  Thermalright: '#9ba8ba', Noctua: '#a98467', ARCTIC: '#86aab0', 'be quiet!': '#c0936a', 'TP-Link': '#86aab0',
  'Cooler Master': '#a08fa6', 'Fractal Design': '#c8d0dc',
};

const rect = (x, y, w, h, fill, r = 4, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const text = (x, y, value, size = 11, fill = '#e6e9ee') => `<text x="${x}" y="${y}" font-family="Segoe UI, sans-serif" font-size="${size}" font-weight="600" text-anchor="middle" fill="${fill}">${value}</text>`;
const many = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');

function fan(x, y, r, accent) {
  const blades = many(7, (i) => `<path d="M${x} ${y} q ${r * 0.55} ${-r * 0.25} ${r * 0.3} ${-r * 0.82} q ${-r * 0.4} ${r * 0.15} ${-r * 0.3} ${r * 0.82}" fill="#4b5564" transform="rotate(${(i * 360) / 7} ${x} ${y})"/>`);
  return circle(x, y, r, '#0e1116', `stroke="#3b4452" stroke-width="2"`) + blades + circle(x, y, r * 0.24, accent);
}

const drawings = {
  Processor: (p, a) => many(9, (i) => rect(55 + i * 10.5, 14, 4, 8, '#b99d62', 1) + rect(55 + i * 10.5, 128, 4, 8, '#b99d62', 1))
    + rect(45, 20, 110, 110, '#3d5763', 8) + rect(60, 35, 80, 80, '#b7bfcb', 10) + rect(66, 41, 68, 68, '#d5dbe4', 7)
    + text(100, 72, p.brand, 14, '#232a36') + rect(78, 83, 44, 4, a, 2),
  'Graphics card': (p, a) => {
    if (p.id === 'none') return rect(55, 30, 90, 90, '#272e3a', 10) + text(100, 72, 'Built-in', 14) + text(100, 90, 'graphics', 14);
    const fans = ['rtx-5050', 'rtx-5060', 'arc-b580', 'rtx-5060ti', 'rx-9060xt', 'pro-5000'].includes(p.id) ? 2 : 3;
    const r = fans === 2 ? 27 : 21;
    return rect(14, 40, 174, 70, '#2c3441', 10) + rect(10, 34, 6, 94, '#aab3c1', 2) + rect(36, 110, 90, 9, '#b99d62', 1)
      + many(fans, (i) => fan(fans === 2 ? 62 + i * 76 : 47 + i * 54, 75, r, a)) + rect(20, 43, 160, 3, a, 1);
  },
  Motherboard: (p, a) => {
    const w = p.id.endsWith('i') ? 100 : 120;
    const h = p.id.endsWith('i') ? 100 : ['b850', 'x870e', 'b860'].includes(p.id) ? 140 : 118;
    const x = 100 - w / 2;
    const y = 75 - h / 2;
    const slots = p.id === 'b650i' ? 2 : 4;
    return rect(x, y, w, h, '#1e2430', 6, 'stroke="#3f4959"') + rect(x + 6, y + 6, 12, h * 0.45, '#5d6879', 2)
      + rect(x + 28, y + 14, 38, 38, '#aab3c1', 3) + rect(x + 35, y + 21, 24, 24, '#2d3542', 2)
      + many(slots, (i) => rect(x + w - 34 + i * 7, y + 8, 4, h * 0.52, i % 2 ? '#5d6879' : a, 1))
      + rect(x + 10, y + h - 40, w * 0.65, 6, '#8d97a8', 2) + rect(x + w - 40, y + h - 28, 28, 18, a, 3)
      + (h > 105 ? rect(x + 10, y + h - 20, w * 0.5, 5, '#5d6879', 2) : '');
  },
  Memory: (p, a) => {
    const sticks = p.id === 'd5-192' ? 4 : 2;
    return many(sticks, (i) => {
      const y = 75 - (sticks * 30) / 2 + i * 30;
      return rect(25, y, 150, 22, '#2c3441', 3) + rect(25, y, 150, 5, a, 2) + rect(32, y + 22, 136, 4, '#b99d62', 0) + rect(96, y + 22, 5, 4, '#181c23', 0);
    }) + text(100, 142, p.name.match(/\d+GB/)?.[0] ?? '', 11);
  },
  Storage: (p, a) => rect(24, 55, 152, 40, '#222c3a', 4) + rect(170, 60, 12, 30, '#b99d62', 1) + circle(30, 75, 4, '#aab3c1')
    + rect(44, 61, 74, 28, '#d5dbe4', 3) + rect(44, 61, 8, 28, a, 2) + text(86, 80, p.name.match(/\d+(TB|GB)( total)?/)?.[0].replace(' total', '') ?? '', 13, '#232a36')
    + rect(126, 63, 34, 24, '#0e1116', 2),
  'CPU cooler': (p, a) => {
    if (p.id === 'stock') return rect(55, 30, 90, 90, '#5d6879', 14) + fan(100, 75, 38, a);
    if (p.id === 'aio360') return rect(14, 22, 172, 62, '#272e3a', 6) + many(3, (i) => fan(43 + i * 57, 53, 25, a))
      + '<path d="M55 84 C55 115 75 118 86 120 M145 84 C145 115 125 118 114 120" stroke="#5d6879" stroke-width="7" fill="none"/>' + circle(100, 120, 20, '#2c3441', `stroke="${a}" stroke-width="3"`);
    return many(14, (i) => rect(38, 22 + i * 7.5, 124, 4, '#aab3c1', 1)) + fan(100, 74, 40, a) + rect(70, 128, 60, 10, '#a98467', 2);
  },
  'Power supply': (p, a) => rect(35, 28, 130, 94, '#242b37', 8, 'stroke="#3f4959"') + fan(84, 75, 36, a)
    + rect(128, 52, 30, 46, '#0e1116', 3) + text(143, 79, p.name.match(/\d+W/)?.[0] ?? '', 9),
  Case: (p, a) => {
    const small = p.id === 'sff';
    const w = small ? 80 : p.id === 'budget-m' ? 82 : 92;
    const h = small ? 92 : p.id === 'budget-m' ? 112 : 134;
    const x = 100 - w / 2;
    const y = 75 - h / 2;
    const front = p.id === 'silent' ? rect(x + 8, y + 14, w - 16, h - 28, '#354051', 3)
      : p.id === 'airflow' ? many(8, (i) => many(Math.floor((h - 24) / 11), (j) => circle(x + 12 + i * ((w - 24) / 7), y + 16 + j * 11, 2.5, '#4b5564')))
      : fan(100, y + h / 2, w * 0.3, a);
    return rect(x, y, w, h, '#242b37', 7, 'stroke="#5d6879" stroke-width="2"') + front + rect(x + 10, y + 5, w * 0.3, 4, a, 2)
      + rect(x + 8, y + h, 12, 5, '#5d6879', 1) + rect(x + w - 20, y + h, 12, 5, '#5d6879', 1);
  },
  Monitor: (p, a) => rect(20, 18, 160, 96, '#2c3441', 6, 'stroke="#5d6879" stroke-width="2"') + rect(26, 24, 148, 80, '#1e2430', 3)
    + `<path d="M26 90 L72 58 L104 80 L132 50 L174 82 V104 H26 Z" fill="${a}" opacity=".55"/>` + circle(54, 44, 8, a)
    + rect(92, 114, 16, 18, '#5d6879', 1) + rect(66, 130, 68, 7, '#aab3c1', 3),
  Keyboard: (p, a) => rect(14, 42, 172, 68, '#2c3441', 8, 'stroke="#5d6879" stroke-width="2"')
    + many(3, (row) => many(11, (i) => rect(22 + i * 14.6, 50 + row * 13, 11, 10, row === 0 && i === 0 ? a : '#8d97a8', 2)))
    + rect(22, 89, 24, 12, '#8d97a8', 2) + rect(50, 89, 88, 12, '#aab3c1', 2) + rect(142, 89, 36, 12, a, 2),
  Mouse: (p, a) => rect(66, 18, 68, 114, '#2c3441', 34, 'stroke="#5d6879" stroke-width="2"') + '<path d="M100 19 V68 M67 68 H133" stroke="#5d6879" stroke-width="2" fill="none"/>'
    + rect(94, 32, 12, 24, a, 6) + rect(84, 104, 32, 5, a, 2),
  Headset: (p, a) => '<path d="M52 88 V70 a48 48 0 0 1 96 0 V88" stroke="#aab3c1" stroke-width="10" fill="none" stroke-linecap="round"/>'
    + rect(38, 76, 30, 52, '#2c3441', 13, 'stroke="#5d6879" stroke-width="2"') + rect(132, 76, 30, 52, '#2c3441', 13, 'stroke="#5d6879" stroke-width="2"')
    + rect(60, 86, 8, 32, a, 4) + rect(132, 86, 8, 32, a, 4)
    + (p.id === 'hs-m50x' ? '' : '<path d="M52 124 C54 142 76 142 92 136" stroke="#5d6879" stroke-width="5" fill="none"/>' + rect(88, 130, 18, 11, a, 5)),
  Wireless: (p, a) => rect(45, 62, 110, 56, '#222c3a', 4) + rect(40, 52, 7, 80, '#aab3c1', 2) + rect(65, 118, 55, 8, '#b99d62', 1)
    + rect(80, 74, 52, 32, '#5d6879', 3) + `<path d="M40 66 L18 22 M40 96 L14 60" stroke="${a}" stroke-width="5" stroke-linecap="round"/>`,
};

export function illustration(part) {
  const info = { ...part, brand: part.info?.brand ?? '' };
  const body = drawings[part.category](info, accents[info.brand] ?? '#8fb0d3');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
