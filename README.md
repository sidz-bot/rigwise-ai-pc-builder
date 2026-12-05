# RigWise — AI PC Builder

Describe what you need a PC for and get a compatible parts list, from office machines to AI workstations.

**Live site:** https://sidz-bot.github.io/rigwise-ai-pc-builder/ (prices updated every morning)

## Features

- **Describe it in plain words.** Claude reads the description; plain code then picks the parts, so nothing is guessed.
- **Fit checks** for socket, memory type and size, power supply headroom, cooler and case clearance.
- **Three options** (save money, recommended, step up) with a budget meter and side-by-side comparison.
- **Swap any part.** Only parts that keep the build compatible are offered, and the total updates at once.
- **Performance profile** for gaming, multi-core work and AI, with notes when parts are unbalanced.
- **Peripherals:** monitor, keyboard, mouse and headset matched to the use and paid from the same budget.
- **Live store prices** read daily from four Indian PC stores, with stock status and a link to each listing; the cheapest in-stock price is used.
- **Save, share, copy and print** builds; shared links rebuild the same parts, including swaps.
- Light and dark themes, phone layout with swipe-down part sheets, reduced-motion support.
- No framework or build step: plain HTML, CSS and JavaScript on Node.js.

## Run

```
npm start
```

Open http://localhost:3000. Tests: `npm test`. Needs Node 22.9 or newer. After copying the project, run `npm install` once.

## One-file demo

`npm run demo` creates `demo/RigWise-demo.html`, which opens with a double-click. It uses keyword matching, not AI, and sample prices.

## Part photos

Each part shows a drawn illustration. To use a real photo, put it in `public/parts/` named after the part id in `lib/catalog.js`, for example `rtx-5070.jpg` (jpg, png or webp). Add a photo of the retail box as `<id>-box.jpg`; it appears beside the part in the detail view.
Use only photos you have the right to use.
Part information is in `lib/details.js`.

## Peripherals

Monitor, keyboard, mouse and headset models are in `lib/catalog.js`; the rules that pick them are in `lib/peripherals.js`.
A budget the user enters covers them too.

## Daily price update and website

`.github/workflows/daily-prices.yml` runs every day at 06:00 India time. To update prices right away, open the Actions tab, choose **Daily store prices and website** and press **Run workflow**. It:

1. reads current prices from Vishal Peripherals, EliteHubs, Viper PC and Computer Hut,
2. stops without changing the site if no store could be read,
3. rebuilds the one-file site and saves it with the prices (`prices/store-prices.json`) in the repository,
4. publishes it on GitHub Pages.

The published site uses keyword matching, not AI, since it has no server.

## Store prices

`npm start` reads prices from the websites of Vishal Peripherals, EliteHubs, MD Computers, Viper PC and Computer Hut
when the server starts and again once a store's prices are a day old. `npm run store-prices` checks them once (it takes several minutes).

- Only addresses allowed by each store's `robots.txt` are read, one request every 3 seconds per store, with the name `RigWise-price-check`.
- A store that refuses (403 or 429) is left alone until the next day. Nothing tries to get around a refusal.
- Prices are saved in `data/store-prices.json`; visitors never cause requests to the stores.
- Each part uses the cheapest in-stock listing that names that exact model.
- A part no store has in stock shows an estimate: its sample price scaled by how far real store prices sit from the sample prices for that kind of part.

Settings in `.env`: `STORE_PRICES=off` turns this off, `STORES=vishal,mdcomputers` limits it to some stores,
`STORE_PRICE_HOURS` sets how often each store is read again, `STORE_GAP_MS` sets the pause between requests.

Check each store's terms before running this publicly, and ask stores for permission or a price feed where you can.

## Google Shopping prices (optional)

1. Create an account at serpapi.com and put its key in `.env` as `SERPAPI_KEY=`.
2. `npm run prices` fetches once. `npm start` also refreshes due prices at start and hourly.

Prices are saved in `data/prices.json`; visitors never trigger searches. The defaults suit the free plan
(250 searches a month): each part is re-checked about every 10 days. For daily prices use a paid plan and set
`PRICE_MAX_AGE_HOURS=24` and `PRICE_MONTHLY_LIMIT` to match it. Set `PRICE_COUNTRY=us` for dollars.
Parts with no trustworthy listing keep their sample price. Check SerpApi's terms before going public.

## How it works

1. The user describes their use in a text box.
2. **AI reads it** (`lib/ai.js`) and returns structured requirements: uses, budget, memory needs, preferences.
3. **Code picks the parts** (`lib/builder.js`) from the catalog, checking socket, memory type, power, cooling and case fit.

The AI never picks parts or prices, so it can't invent hardware or suggest parts that don't fit.
Without AI set up, `lib/keywords.js` reads the description instead (demo mode).

## Turn on AI

1. Sign in with `ant auth login`. Without the `ant` tool, copy `.env.example` to `.env` and put your API key in it.
2. `npm start`

API use is billed. The default model is `claude-opus-5-5`; set `CLAUDE_MODEL` to change it.
If the model declines a request, the API may retry it on a fallback model.

## Roadmap

- [x] Description box, recommendations, three price options
- [x] Compatibility checks and tests
- [ ] Connect and test the AI step with real credentials
- [ ] Real prices from a database or retailer feed
- [x] Swap individual parts
- [ ] Follow-up questions in a chat ("make it quieter")
- [ ] Accounts, saved and shareable builds
- [ ] Deploy (add rate limiting first, since each AI request costs money)

## Data warning

`lib/catalog.js` holds sample prices and relative performance scores. Replace them before real use.
