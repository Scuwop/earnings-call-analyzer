# Deploy

The app is a Next.js App Router project for Vercel’s free tier on Node.js 22.x. There is no database.

## Vercel

1. Import the repository. Framework preset: Next.js. Node.js version: 22.x.
2. Leave `AI_GATEWAY_API_KEY` unset in production. Vercel AI Gateway authenticates the deployment with OIDC (`VERCEL_OIDC_TOKEN`), which the platform injects. You do not create or store a provider key.
3. Set `CRON_SECRET` to a long random string. Vercel Cron calls `GET /api/cron/refresh` with `Authorization: Bearer <CRON_SECRET>`. The schedule is daily at 22:00 UTC (`vercel.json`). The route checks for new Item 2.02 filings and scores at most one new exhibit per run.
4. Optional: set `AI_GATEWAY_MODEL`. The default is `google/gemini-2.5-flash-lite`.
5. Optional: set `SEC_USER_AGENT` to a string that includes a contact email, per the [SEC fair-access policy](https://www.sec.gov/os/webmaster-faq#developers). The default identifies this educational project and Julian’s site.

Deploy. The committed seed in `data/seed/bundle.json` is what visitors see. A page view never calls the model.

## Why there is no database

Each filing is analyzed once and stored as JSON.

- The seed is committed, so production works with the gateway offline and with zero ongoing model cost.
- A page read is a JSON lookup plus, if present, a runtime cache file. It does not recompute a score.
- New analyses from the daily cron are written to `/tmp/earnings-cache` on that function instance. Vercel’s filesystem is ephemeral, so those files do not survive a cold start and are not shared across instances. That is acceptable: the product the recruiter opens is the committed seed, and publishing a new quarter is `npm run seed` followed by a deploy.
- A database would only matter if cron-discovered filings had to stay durable without a redeploy. They do not, for this version.

## Local AI

```bash
cp .env.example .env.local
# set AI_GATEWAY_API_KEY
npm run seed
```

`npm run seed` calls the gateway when `AI_GATEWAY_API_KEY` or `VERCEL_OIDC_TOKEN` is present, checks the structured response with zod, recomputes the overall score from the rubric, and drops any quote that is not in the filing. If the call fails, that filing is marked `deterministic-fallback` and the seed still completes.

The fallback scorer is the same rubric implemented with the release’s own percents, guidance verbs, tone words, hedge counts, and capital-return phrases. Rows it writes have `"method": "deterministic-fallback"` and `"model": null`. The UI says so.

To rebuild every company: `npm run seed`. To rebuild a few: `SEED_TICKERS=JPM,GS npm run seed`. The script merges those tickers into the existing bundle.

## Cron behavior

`GET /api/cron/refresh` reads SEC submissions (including older submission pages), compares accessions to the seed and the runtime cache, and analyzes at most one new exhibit. It does not run during a page view. Without `CRON_SECRET` the route is open, which is fine locally and not fine in production — set the secret before deploying.

## Free tier notes

- Hobby cron runs once per day. The schedule is a single daily expression.
- The function runtime is Node.js, not Edge.
- Seed JSON is traced into the serverless bundle via `outputFileTracingIncludes` in `next.config.ts`.
