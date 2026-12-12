# Earnings desk

**Julian Menjivar** · finance at St. Edward’s University · AI/ML builder

A calendar of the largest US earnings reports, and a score of what management said in the filing they sent the SEC. The seed covers 56 companies and 440 filings.

![Home, desktop](docs/screenshots/home-1280.png)

Past dates are real Form 8-K Item 2.02 filings. Upcoming dates are marked **estimated**, from each company’s own cadence. Every scored report has a 0–100 number, five subscores, a plain-English summary, red and green flags with quotes, and a comparison to last quarter and the same quarter last year.

This is not investment advice.

## Look around

| | |
|---|---|
| Calendar | Month and year. Filter by company, sector, or banks. |
| Company | Quarter history, score trend, SEC companyfacts revenue. |
| Report | Rubric, quotes, what changed, and the exact exhibit that was read. |

Mobile:

![Home, phone](docs/screenshots/home-360.png)

## Where the words come from

The score reads the **EX-99.1 earnings press release**, plus **prepared remarks** when they are filed as another EX-99. It does not read a full earnings-call transcript. Those are usually paywalled, and the report page says so.

Data is free and legal: SEC [submissions](https://data.sec.gov/submissions/) and [companyfacts](https://data.sec.gov/api/xbrl/companyfacts/), with a User-Agent on every request. No paid API key.

## How a score is made

Weighted average, weights fixed in code:

| Piece | Weight | Higher means |
|---|---|---|
| Guidance direction | 25 | Raised, not cut or withdrawn |
| Tone and confidence | 20 | Specific and confident, not cautious |
| Results vs. prior period | 25 | Revenue or EPS up versus last year |
| Risks and hedging | 15 | Fewer unresolved risks outside the safe-harbor paragraph |
| Capital return | 15 | Dividend increase or buyback, not a cut |

The committed seed was scored by the **deterministic fallback** (the same rubric, from the filing’s own words) because this environment had no `AI_GATEWAY_API_KEY`. Each row is marked `deterministic-fallback`. With a key, `npm run seed` sends each filing **once** through the Vercel AI SDK and AI Gateway (`google/gemini-2.5-flash-lite` by default), checks the JSON with zod, and still recomputes the overall score from the weights. Opening a page never calls the model.

## Run

```bash
npm install
npm test
npm run dev
```

Node 22. Lint, types, and the production build:

```bash
npm run lint
npm run typecheck
npm run build
```

Deploy steps, OIDC, the daily cron, and why there is no database: [DEPLOY.md](DEPLOY.md).

## Screenshots

![Calendar, desktop](docs/screenshots/calendar-1280.png)

![Calendar, phone](docs/screenshots/calendar-360.png)

![A report, desktop](docs/screenshots/report-1280.png)

![A report, phone](docs/screenshots/report-360.png)
