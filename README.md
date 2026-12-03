# Divvy Wrapped 2026

Unofficial fan-made prototype · not affiliated with DivvyBet.

A "Wrapped"-style recap of someone's 2026 betting year. Paste a wallet and get a short, shareable story (slides, images and a video export), plus a leaderboard.

- `/` single-sportsbook wrap · `/all` blended wrap · `/all/leaderboard` · `/leaderboard` · `/battle`

## Run locally

```bash
npm install
npm run dev            # http://localhost:3210
```

Optional environment variables (set them in your shell or in Netlify, never in the repo):

- `HELIUS_API_KEY`: Solana RPC key
- `DATABASE_URL`: a Postgres URL for local development (on Netlify the database is provided automatically)

Without a database the app falls back to local JSON files under `wrap-cache/` (gitignored).

## Database

Postgres via Netlify Database. Migrations live in `netlify/database/migrations/` and are applied automatically on deploy.

## Deploy

```bash
netlify deploy --build --prod
```
