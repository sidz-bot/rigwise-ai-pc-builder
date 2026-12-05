// Information shown about each part. Check against the maker's page before launch.

const cpu = (brand, cores, clock, cache, power, graphics, cooler, about) => ({
  brand, about,
  specs: [['Cores / threads', cores], ['Base / boost clock', clock], ['L3 cache', cache], ['Rated power', power], ['Built-in graphics', graphics], ['Cooler in box', cooler]],
});
const gpu = (brand, memory, bus, cores, power, about) => ({
  brand, about,
  specs: [['Video memory', memory], ['Memory bus', bus], ['Processing units', cores], ['Board power', power], ['Card size', 'Varies by card maker']],
});
const board = (brand, socket, chipset, size, memory, slots, wifi, about) => ({
  brand, about,
  specs: [['Socket', socket], ['Chipset', chipset], ['Size', size], ['Memory type', memory], ['Memory slots', slots], ['WiFi built in', wifi]],
});
const ram = (brand, capacity, kit, type, speed, about) => ({
  brand, about,
  specs: [['Capacity', capacity], ['Kit', kit], ['Type', type], ['Rated speed', speed]],
});
const ssd = (brand, capacity, link, read, write, about) => ({
  brand, about,
  specs: [['Capacity', capacity], ['Interface', link], ['Sequential read', read], ['Sequential write', write], ['Form factor', 'M.2 2280']],
});
const psu = (brand, watts, rating, cabling, about) => ({
  brand, about,
  specs: [['Output', watts], ['Efficiency rating', rating], ['Cables', cabling]],
});
const box = (brand, type, boards, gpuLength, coolerHeight, radiator, about) => ({
  brand, about,
  specs: [['Type', type], ['Motherboard sizes', boards], ['Max graphics card length', gpuLength], ['Max CPU cooler height', coolerHeight], ['Largest radiator', radiator]],
});

export const details = {
  'r5-5600g': cpu('AMD', '6 / 12', '3.9 / 4.4 GHz', '16 MB', '65 W', 'Radeon Vega 7', 'Yes', 'A low-cost chip with usable built-in graphics, on the older AM4 platform.'),
  'i5-12400': cpu('Intel', '6 / 12', '2.5 / 4.4 GHz', '18 MB', '65 W', 'UHD Graphics 730', 'Yes', 'A dependable budget processor for office work and mid-range gaming.'),
  'r5-8600g': cpu('AMD', '6 / 12', '4.3 / 5.0 GHz', '16 MB', '65 W', 'Radeon 760M', 'Yes', 'Strong built-in graphics, enough for light gaming without a separate card.'),
  'r5-7600': cpu('AMD', '6 / 12', '3.8 / 5.1 GHz', '32 MB', '65 W', 'Radeon Graphics (basic)', 'Yes', 'A good-value AM5 processor that leaves room for later upgrades.'),
  'r7-7700': cpu('AMD', '8 / 16', '3.8 / 5.3 GHz', '32 MB', '65 W', 'Radeon Graphics (basic)', 'Yes', 'Eight efficient cores for development, editing and gaming.'),
  'u7-265k': cpu('Intel', '20 / 20 (8 fast + 12 efficient)', 'Up to 5.5 GHz boost', '30 MB', '125 W base, 250 W turbo', 'Intel Graphics', 'No', 'Many cores for rendering and editing; needs a strong cooler.'),
  'r7-7800x3d': cpu('AMD', '8 / 16', '4.2 / 5.0 GHz', '96 MB', '120 W', 'Radeon Graphics (basic)', 'No', 'Large 3D V-Cache makes it excellent for games.'),
  'r9-9900x': cpu('AMD', '12 / 24', '4.4 / 5.6 GHz', '64 MB', '120 W', 'Radeon Graphics (basic)', 'No', 'Twelve cores for heavy multitasking and content creation.'),
  'r7-9800x3d': cpu('AMD', '8 / 16', '4.7 / 5.2 GHz', '96 MB', '120 W', 'Radeon Graphics (basic)', 'No', 'A top gaming processor with 3D V-Cache.'),
  'r9-9950x': cpu('AMD', '16 / 32', '4.3 / 5.7 GHz', '64 MB', '170 W', 'Radeon Graphics (basic)', 'No', 'Sixteen cores for rendering, compiling and workstation loads.'),

  none: { brand: 'Built in', about: 'Uses the graphics inside the processor. You can add a graphics card later.', specs: [['Video memory', 'Shared with system memory'], ['Extra power', 'None']] },
  'rtx-5050': gpu('NVIDIA', '8 GB GDDR6', '128-bit', '2,560 CUDA cores', '130 W', 'Entry-level card for 1080p gaming.'),
  'arc-b580': gpu('Intel', '12 GB GDDR6', '192-bit', '20 Xe cores', '190 W', 'Plenty of memory for its price; good for 1080p and 1440p.'),
  'rtx-5060': gpu('NVIDIA', '8 GB GDDR7', '128-bit', '3,840 CUDA cores', '145 W', 'Mainstream 1080p gaming with DLSS.'),
  'rx-9060xt': gpu('AMD', '16 GB GDDR6', '128-bit', '2,304 stream processors', '160 W', '16 GB of memory at a moderate price.'),
  'rtx-5060ti': gpu('NVIDIA', '16 GB GDDR7', '128-bit', '4,608 CUDA cores', '180 W', 'An affordable 16 GB card for local AI and 1440p.'),
  'rtx-5070': gpu('NVIDIA', '12 GB GDDR7', '192-bit', '6,144 CUDA cores', '250 W', 'Fast 1440p gaming and creative work.'),
  'rx-9070xt': gpu('AMD', '16 GB GDDR6', '256-bit', '4,096 stream processors', '304 W', 'High frame rates at 1440p and capable at 4K.'),
  'rtx-5070ti': gpu('NVIDIA', '16 GB GDDR7', '256-bit', '8,960 CUDA cores', '300 W', 'Strong all-rounder for gaming, editing and AI.'),
  'rtx-5080': gpu('NVIDIA', '16 GB GDDR7', '256-bit', '10,752 CUDA cores', '360 W', 'High-end 4K gaming and fast rendering.'),
  'rtx-5090': gpu('NVIDIA', '32 GB GDDR7', '512-bit', '21,760 CUDA cores', '575 W', 'The flagship GeForce card, with 32 GB for larger AI models.'),
  'pro-5000': gpu('NVIDIA', '48 GB GDDR7 ECC', '384-bit', '14,080 CUDA cores', '300 W', 'Professional card with large error-correcting memory.'),
  'pro-6000': gpu('NVIDIA', '96 GB GDDR7 ECC', '512-bit', '24,064 CUDA cores', '600 W', 'Workstation card for very large models and scenes.'),

  b550m: board('ASUS', 'AM4', 'AMD B550', 'Micro-ATX', 'DDR4', '4', 'No', 'A solid, affordable board for AM4 processors.'),
  b760m: board('MSI', 'LGA1700', 'Intel B760', 'Micro-ATX', 'DDR4', '4', 'No', 'Budget board for 12th to 14th generation Intel processors.'),
  a620m: board('Gigabyte', 'AM5', 'AMD A620', 'Micro-ATX', 'DDR5', '4', 'No', 'An entry AM5 board, best with 65 W processors.'),
  b650m: board('MSI', 'AM5', 'AMD B650', 'Micro-ATX', 'DDR5', '4', 'Yes', 'A well-rounded AM5 board with wireless built in.'),
  b650i: board('ASUS', 'AM5', 'AMD B650E', 'Mini-ITX', 'DDR5', '2', 'Yes', 'A compact board for small form factor builds.'),
  b850: board('Gigabyte', 'AM5', 'AMD B850', 'ATX', 'DDR5', '4', 'Yes (WiFi 7)', 'Full-size board with newer connectivity.'),
  x870e: board('MSI', 'AM5', 'AMD X870E', 'ATX', 'DDR5', '4', 'Yes (WiFi 7)', 'High-end board with strong power delivery and expansion.'),
  b860: board('MSI', 'LGA1851', 'Intel B860', 'ATX', 'DDR5', '4', 'Yes', 'Mainstream board for Intel Core Ultra processors.'),

  'd4-16': ram('Corsair', '16 GB', '2 x 8 GB', 'DDR4', '3200 MT/s', 'Low-profile memory that clears large coolers.'),
  'd4-32': ram('Corsair', '32 GB', '2 x 16 GB', 'DDR4', '3200 MT/s', 'Comfortable capacity for multitasking on DDR4 boards.'),
  'd5-16': ram('Corsair', '16 GB', '2 x 8 GB', 'DDR5', '6000 MT/s', 'Enough for everyday use and most games.'),
  'd5-32': ram('G.Skill', '32 GB', '2 x 16 GB', 'DDR5', '6000 MT/s', 'The sweet spot for gaming and creative work.'),
  'd5-64': ram('G.Skill', '64 GB', '2 x 32 GB', 'DDR5', '6000 MT/s', 'For video editing, virtual machines and AI work.'),
  'd5-96': ram('Corsair', '96 GB', '2 x 48 GB', 'DDR5', '6000 MT/s', 'Large capacity while using only two slots.'),
  'd5-128': ram('Corsair', '128 GB', '2 x 64 GB', 'DDR5', '5600 MT/s', 'Workstation capacity for big datasets and models.'),
  'd5-192': ram('Corsair', '192 GB', '4 x 48 GB', 'DDR5', '5200 MT/s', 'Fills all four slots for maximum capacity.'),

  'ssd-500': ssd('Crucial', '500 GB', 'PCIe 4.0 NVMe', 'Up to 4,700 MB/s', 'Up to 1,900 MB/s', 'A basic fast drive for the system and office files.'),
  'ssd-1t': ssd('Western Digital', '1 TB', 'PCIe 4.0 NVMe', 'Up to 7,250 MB/s', 'Up to 6,900 MB/s', 'Quick, efficient storage for system and games.'),
  'ssd-2t': ssd('Western Digital', '2 TB', 'PCIe 4.0 NVMe', 'Up to 7,250 MB/s', 'Up to 6,900 MB/s', 'Room for large game libraries and projects.'),
  'ssd-4t': ssd('Samsung', '4 TB', 'PCIe 4.0 NVMe', 'Up to 7,450 MB/s', 'Up to 6,900 MB/s', 'A high-performance drive for video footage and datasets.'),
  'ssd-8t': ssd('Samsung', '8 TB (two drives)', 'PCIe 4.0 NVMe', 'Up to 7,450 MB/s each', 'Up to 6,900 MB/s each', 'Two 4 TB drives; needs two free M.2 slots.'),

  stock: { brand: 'Included', about: 'The cooler that comes in the processor box. Fine for 65 W chips.', specs: [['Type', 'Small air cooler'], ['Extra cost', 'None']] },
  pa120: { brand: 'Thermalright', about: 'Excellent cooling for the money.', specs: [['Type', 'Dual-tower air cooler'], ['Fans', '2 x 120 mm'], ['Height', '155 mm'], ['Sockets', 'AM4, AM5, LGA1700, LGA1851']] },
  nhd15: { brand: 'Noctua', about: 'A premium, very quiet air cooler.', specs: [['Type', 'Dual-tower air cooler'], ['Fans', '2 x 140 mm'], ['Height', '168 mm']] },
  aio360: { brand: 'ARCTIC', about: 'Liquid cooling for high-power processors.', specs: [['Type', 'All-in-one liquid cooler'], ['Radiator', '360 mm'], ['Fans', '3 x 120 mm']] },

  p550: psu('MSI', '550 W', '80 PLUS Bronze', 'Fixed', 'Affordable supply for office and light builds.'),
  p650: psu('Corsair', '650 W', '80 PLUS Gold', 'Fully modular', 'Efficient supply for mid-range builds.'),
  p750: psu('Corsair', '750 W', '80 PLUS Gold', 'Fully modular', 'Comfortable headroom for gaming builds.'),
  p850: psu('Corsair', '850 W', '80 PLUS Gold', 'Fully modular', 'For high-end graphics cards.'),
  p1000: psu('Corsair', '1000 W', '80 PLUS Gold', 'Fully modular', 'For power-hungry workstations.'),
  p1200: psu('Corsair', '1200 W', '80 PLUS Platinum', 'Fully modular', 'Very high output with monitoring support.'),
  p1600: psu('be quiet!', '1600 W', '80 PLUS Titanium', 'Fully modular', 'Top-tier supply for extreme workstations.'),

  'budget-m': box('Cooler Master', 'Compact tower', 'Micro-ATX, Mini-ITX', '360 mm', '159 mm', '240 mm', 'A small, inexpensive case with good dust filtering.'),
  airflow: box('Corsair', 'Mid-tower, mesh front', 'ATX, Micro-ATX, Mini-ITX', '360 mm', '170 mm', '360 mm', 'A popular airflow case that is easy to build in.'),
  silent: box('Fractal Design', 'Mid-tower, sound-dampened', 'ATX, Micro-ATX, Mini-ITX', '440 mm or more, depending on drive layout', '185 mm', '360 mm', 'A quiet, understated case with lots of room.'),
  sff: box('Cooler Master', 'Small form factor', 'Mini-ITX', '330 mm', '155 mm', '280 mm', 'Fits a full-size graphics card in a very small box.'),

  'mon-fhd': { brand: 'LG', about: 'A simple, sharp 24-inch screen for everyday use.', specs: [['Screen size', '23.8 inches'], ['Resolution', '1920 x 1080'], ['Panel', 'IPS'], ['Refresh rate', '100 Hz']] },
  'mon-qhd': { brand: 'LG', about: 'A fast, sharp 27-inch screen well suited to games.', specs: [['Screen size', '27 inches'], ['Resolution', '2560 x 1440'], ['Panel', 'IPS'], ['Refresh rate', '180 Hz (200 Hz overclocked)']] },
  'mon-4k': { brand: 'Dell', about: 'A detailed 4K screen for editing, design and wide work areas.', specs: [['Screen size', '27 inches'], ['Resolution', '3840 x 2160'], ['Panel', 'IPS Black'], ['Refresh rate', '60 Hz'], ['USB-C', 'Yes, with laptop charging']] },
  'kb-k120': { brand: 'Logitech', about: 'A basic, dependable full-size keyboard.', specs: [['Size', 'Full size'], ['Keys', 'Membrane'], ['Connection', 'Wired USB']] },
  'kb-k552': { brand: 'Redragon', about: 'An inexpensive compact mechanical keyboard.', specs: [['Size', 'Tenkeyless'], ['Keys', 'Mechanical'], ['Connection', 'Wired USB'], ['Backlight', 'Yes']] },
  'kb-k8': { brand: 'Keychron', about: 'A mechanical keyboard that works wired or wireless.', specs: [['Size', 'Tenkeyless'], ['Keys', 'Mechanical'], ['Connection', 'Bluetooth or USB-C'], ['Systems', 'Windows and macOS']] },
  'kb-mxs': { brand: 'Logitech', about: 'A quiet, low-profile wireless keyboard for long work days.', specs: [['Size', 'Full size'], ['Keys', 'Low profile'], ['Connection', 'Wireless'], ['Battery', 'Rechargeable']] },
  'ms-b100': { brand: 'Logitech', about: 'A plain wired mouse for everyday tasks.', specs: [['Sensor', 'Optical'], ['Connection', 'Wired USB'], ['Buttons', '3 buttons']] },
  'ms-g304': { brand: 'Logitech', about: 'A popular, light wireless gaming mouse.', specs: [['Sensor', 'HERO, up to 12,000 DPI'], ['Connection', 'Lightspeed wireless'], ['Battery', 'One AA']] },
  'ms-mx3s': { brand: 'Logitech', about: 'A comfortable productivity mouse with quiet clicks.', specs: [['Sensor', 'Up to 8,000 DPI'], ['Connection', 'Wireless'], ['Battery', 'Rechargeable']] },
  'ms-gpx2': { brand: 'Logitech', about: 'A very light wireless mouse for competitive games.', specs: [['Weight', 'About 60 g'], ['Connection', 'Lightspeed wireless'], ['Battery', 'Rechargeable']] },
  'hs-stinger2': { brand: 'HyperX', about: 'A light, affordable wired headset.', specs: [['Type', 'Headset with microphone'], ['Drivers', '50 mm'], ['Connection', 'Wired 3.5 mm']] },
  'hs-cloud3': { brand: 'HyperX', about: 'A comfortable wired headset with a detachable microphone.', specs: [['Type', 'Headset with microphone'], ['Drivers', '53 mm'], ['Connection', 'Wired 3.5 mm or USB']] },
  'hs-m50x': { brand: 'Audio-Technica', about: 'Well-known studio headphones for editing sound.', specs: [['Type', 'Closed-back headphones'], ['Drivers', '45 mm'], ['Microphone', 'None built in'], ['Connection', 'Wired']] },

  wifi: { brand: 'TP-Link', about: 'Adds wireless networking and Bluetooth to a desktop.', specs: [['Standard', 'WiFi 6E (AXE5400)'], ['Bluetooth', 'Yes'], ['Slot', 'PCIe x1']] },
};
