// SAMPLE DATA. Prices are rough USD estimates for building and testing the site,
// not live quotes. Performance numbers are relative scores (higher is faster).

export const cpus = [
  { id: 'r5-5600g', name: 'AMD Ryzen 5 5600G', price: 120, socket: 'AM4', game: 45, multi: 35, igpu: true, peakW: 88, stockCooler: true },
  { id: 'i5-12400', name: 'Intel Core i5-12400', price: 140, socket: 'LGA1700', game: 55, multi: 38, igpu: true, peakW: 117, stockCooler: true },
  { id: 'r5-8600g', name: 'AMD Ryzen 5 8600G', price: 180, socket: 'AM5', game: 58, multi: 45, igpu: true, peakW: 88, stockCooler: true },
  { id: 'r5-7600', name: 'AMD Ryzen 5 7600', price: 190, socket: 'AM5', game: 68, multi: 46, igpu: true, peakW: 88, stockCooler: true },
  { id: 'r7-7700', name: 'AMD Ryzen 7 7700', price: 270, socket: 'AM5', game: 72, multi: 60, igpu: true, peakW: 88, stockCooler: true },
  { id: 'u7-265k', name: 'Intel Core Ultra 7 265K', price: 300, socket: 'LGA1851', game: 70, multi: 85, igpu: true, peakW: 250, stockCooler: false },
  { id: 'r7-7800x3d', name: 'AMD Ryzen 7 7800X3D', price: 360, socket: 'AM5', game: 92, multi: 58, igpu: true, peakW: 120, stockCooler: false },
  { id: 'r9-9900x', name: 'AMD Ryzen 9 9900X', price: 380, socket: 'AM5', game: 78, multi: 82, igpu: true, peakW: 162, stockCooler: false },
  { id: 'r7-9800x3d', name: 'AMD Ryzen 7 9800X3D', price: 460, socket: 'AM5', game: 100, multi: 68, igpu: true, peakW: 162, stockCooler: false },
  { id: 'r9-9950x', name: 'AMD Ryzen 9 9950X', price: 540, socket: 'AM5', game: 82, multi: 100, igpu: true, peakW: 230, stockCooler: false },
];

export const gpus = [
  { id: 'none', name: 'Integrated graphics (no separate card)', price: 0, game: 6, ai: 0, vram: 0, watts: 0, length: 0, cuda: false },
  { id: 'rtx-5050', name: 'NVIDIA GeForce RTX 5050 8GB', price: 260, game: 24, ai: 8, vram: 8, watts: 130, length: 240, cuda: true },
  { id: 'arc-b580', name: 'Intel Arc B580 12GB', price: 270, game: 28, ai: 8, vram: 12, watts: 190, length: 272, cuda: false },
  { id: 'rtx-5060', name: 'NVIDIA GeForce RTX 5060 8GB', price: 320, game: 32, ai: 11, vram: 8, watts: 145, length: 250, cuda: true },
  { id: 'rx-9060xt', name: 'AMD Radeon RX 9060 XT 16GB', price: 400, game: 38, ai: 12, vram: 16, watts: 160, length: 280, cuda: false },
  { id: 'rtx-5060ti', name: 'NVIDIA GeForce RTX 5060 Ti 16GB', price: 480, game: 40, ai: 15, vram: 16, watts: 180, length: 280, cuda: true },
  { id: 'rtx-5070', name: 'NVIDIA GeForce RTX 5070 12GB', price: 580, game: 52, ai: 22, vram: 12, watts: 250, length: 300, cuda: true },
  { id: 'rx-9070xt', name: 'AMD Radeon RX 9070 XT 16GB', price: 640, game: 64, ai: 22, vram: 16, watts: 304, length: 320, cuda: false },
  { id: 'rtx-5070ti', name: 'NVIDIA GeForce RTX 5070 Ti 16GB', price: 850, game: 66, ai: 30, vram: 16, watts: 300, length: 320, cuda: true },
  { id: 'rtx-5080', name: 'NVIDIA GeForce RTX 5080 16GB', price: 1200, game: 76, ai: 38, vram: 16, watts: 360, length: 340, cuda: true },
  { id: 'rtx-5090', name: 'NVIDIA GeForce RTX 5090 32GB', price: 2800, game: 100, ai: 75, vram: 32, watts: 575, length: 340, cuda: true },
  { id: 'pro-5000', name: 'NVIDIA RTX PRO 5000 Blackwell 48GB', price: 4800, game: 72, ai: 65, vram: 48, watts: 300, length: 270, cuda: true },
  { id: 'pro-6000', name: 'NVIDIA RTX PRO 6000 Blackwell 96GB', price: 9000, game: 100, ai: 100, vram: 96, watts: 600, length: 304, cuda: true },
];

export const motherboards = [
  { id: 'b550m', name: 'ASUS PRIME B550M-A', price: 90, socket: 'AM4', ramType: 'DDR4', form: 'mATX', maxRam: 128, maxCpuW: 150, wifi: false },
  { id: 'b760m', name: 'MSI PRO B760M-P DDR4', price: 105, socket: 'LGA1700', ramType: 'DDR4', form: 'mATX', maxRam: 128, maxCpuW: 150, wifi: false },
  { id: 'a620m', name: 'Gigabyte A620M GAMING X', price: 90, socket: 'AM5', ramType: 'DDR5', form: 'mATX', maxRam: 96, maxCpuW: 90, wifi: false },
  { id: 'b650m', name: 'MSI PRO B650M-A WIFI', price: 135, socket: 'AM5', ramType: 'DDR5', form: 'mATX', maxRam: 192, maxCpuW: 170, wifi: true },
  { id: 'b650i', name: 'ASUS ROG STRIX B650E-I GAMING WIFI', price: 200, socket: 'AM5', ramType: 'DDR5', form: 'ITX', maxRam: 96, maxCpuW: 170, wifi: true },
  { id: 'b850', name: 'Gigabyte B850 AORUS ELITE WIFI7', price: 195, socket: 'AM5', ramType: 'DDR5', form: 'ATX', maxRam: 256, maxCpuW: 230, wifi: true },
  { id: 'x870e', name: 'MSI MAG X870E TOMAHAWK WIFI', price: 330, socket: 'AM5', ramType: 'DDR5', form: 'ATX', maxRam: 256, maxCpuW: 250, wifi: true },
  { id: 'b860', name: 'MSI PRO B860-P WIFI', price: 185, socket: 'LGA1851', ramType: 'DDR5', form: 'ATX', maxRam: 256, maxCpuW: 250, wifi: true },
];

export const rams = [
  { id: 'd4-16', name: 'Corsair Vengeance LPX 16GB (2x8GB) DDR4-3200', price: 70, type: 'DDR4', gb: 16 },
  { id: 'd4-32', name: 'Corsair Vengeance LPX 32GB (2x16GB) DDR4-3200', price: 135, type: 'DDR4', gb: 32 },
  { id: 'd5-16', name: 'Corsair Vengeance 16GB (2x8GB) DDR5-6000', price: 130, type: 'DDR5', gb: 16 },
  { id: 'd5-32', name: 'G.Skill Flare X5 32GB (2x16GB) DDR5-6000', price: 260, type: 'DDR5', gb: 32 },
  { id: 'd5-64', name: 'G.Skill Flare X5 64GB (2x32GB) DDR5-6000', price: 520, type: 'DDR5', gb: 64 },
  { id: 'd5-96', name: 'Corsair Vengeance 96GB (2x48GB) DDR5-6000', price: 800, type: 'DDR5', gb: 96 },
  { id: 'd5-128', name: 'Corsair Vengeance 128GB (2x64GB) DDR5-5600', price: 1100, type: 'DDR5', gb: 128 },
  { id: 'd5-192', name: 'Corsair Vengeance 192GB (4x48GB) DDR5-5200', price: 1700, type: 'DDR5', gb: 192 },
];

export const storage = [
  { id: 'ssd-500', name: 'Crucial P3 Plus 500GB NVMe SSD', price: 60, gb: 500 },
  { id: 'ssd-1t', name: 'WD_BLACK SN7100 1TB NVMe SSD', price: 100, gb: 1000 },
  { id: 'ssd-2t', name: 'WD_BLACK SN7100 2TB NVMe SSD', price: 185, gb: 2000 },
  { id: 'ssd-4t', name: 'Samsung 990 PRO 4TB NVMe SSD', price: 360, gb: 4000 },
  { id: 'ssd-8t', name: '2x Samsung 990 PRO 4TB (8TB total)', price: 720, gb: 8000 },
];

export const coolers = [
  { id: 'stock', name: 'Stock cooler (included with CPU)', price: 0, maxW: 90, height: 70, radiator: 0, quiet: false },
  { id: 'pa120', name: 'Thermalright Peerless Assassin 120 SE', price: 40, maxW: 200, height: 155, radiator: 0, quiet: true },
  { id: 'nhd15', name: 'Noctua NH-D15 G2', price: 150, maxW: 250, height: 168, radiator: 0, quiet: true },
  { id: 'aio360', name: 'ARCTIC Liquid Freezer III Pro 360', price: 130, maxW: 300, height: 55, radiator: 360, quiet: false },
];

export const psus = [
  { id: 'p550', name: 'MSI MAG A550BN 550W', price: 65, watts: 550 },
  { id: 'p650', name: 'Corsair RM650e 650W', price: 85, watts: 650 },
  { id: 'p750', name: 'Corsair RM750e 750W', price: 105, watts: 750 },
  { id: 'p850', name: 'Corsair RM850x 850W', price: 130, watts: 850 },
  { id: 'p1000', name: 'Corsair RM1000x 1000W', price: 180, watts: 1000 },
  { id: 'p1200', name: 'Corsair HX1200i 1200W', price: 260, watts: 1200 },
  { id: 'p1600', name: 'be quiet! Dark Power Pro 13 1600W', price: 480, watts: 1600 },
];

export const cases = [
  { id: 'budget-m', name: 'Cooler Master MasterBox Q300L', price: 60, forms: ['mATX', 'ITX'], maxGpu: 360, maxCooler: 159, maxRadiator: 240, quiet: false, compact: false },
  { id: 'airflow', name: 'Corsair 4000D Airflow', price: 100, forms: ['ATX', 'mATX', 'ITX'], maxGpu: 360, maxCooler: 170, maxRadiator: 360, quiet: false, compact: false },
  { id: 'silent', name: 'Fractal Design Define 7', not: ['xl', 'compact', 'mini', 'nano'], price: 160, forms: ['ATX', 'mATX', 'ITX'], maxGpu: 440, maxCooler: 185, maxRadiator: 360, quiet: true, compact: false },
  { id: 'sff', name: 'Cooler Master NR200P', price: 150, forms: ['ITX'], maxGpu: 330, maxCooler: 155, maxRadiator: 280, quiet: false, compact: true },
];

export const wifiCard = { id: 'wifi', name: 'TP-Link Archer TXE72E WiFi 6E card', price: 35 };

// Peripherals. "exact" makes price search require every word of the name.
export const monitors = [
  { id: 'mon-fhd', name: 'LG 24MR400', price: 90, exact: true },
  { id: 'mon-qhd', name: 'LG UltraGear 27GS75Q', price: 220, exact: true },
  { id: 'mon-4k', name: 'Dell UltraSharp U2723QE', price: 480, exact: true },
];

export const keyboards = [
  { id: 'kb-k120', name: 'Logitech K120', price: 13, exact: true },
  { id: 'kb-k552', name: 'Redragon K552 Kumara', price: 35, exact: true },
  { id: 'kb-k8', name: 'Keychron K8 Pro', price: 100, exact: true },
  { id: 'kb-mxs', name: 'Logitech MX Keys S', price: 110, exact: true },
];

export const mice = [
  { id: 'ms-b100', name: 'Logitech B100', price: 7, exact: true },
  { id: 'ms-g304', name: 'Logitech G304 Lightspeed', price: 35, exact: true },
  { id: 'ms-mx3s', name: 'Logitech MX Master 3S', price: 95, exact: true },
  { id: 'ms-gpx2', name: 'Logitech G Pro X Superlight 2', price: 140, exact: true, not: ['dex', 'se', '2c'] },
];

export const headsets = [
  { id: 'hs-stinger2', name: 'HyperX Cloud Stinger 2', price: 40, exact: true, not: ['wireless', 'core'] },
  { id: 'hs-cloud3', name: 'HyperX Cloud III', price: 90, exact: true, not: ['wireless'] },
  { id: 'hs-m50x', name: 'Audio-Technica ATH-M50x', price: 150, exact: true, not: ['wireless'] },
];
