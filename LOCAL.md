# Running locally

Local runs use a local D1 database (stored in `workers/.wrangler/`). They don't touch the deployed Worker or its data.

## One-time setup

1. Install Node.js 20.19 or newer.
2. From the repo root:

```powershell
npm install
npm install --prefix workers
npm install --prefix frontend
```

3. Create the local secrets file and keep the test values:

```powershell
Copy-Item workers/.dev.vars.example workers/.dev.vars
```

4. Create the local tables and the first Administrator (run from `workers/`):

```powershell
cd workers
npm run db:migrate
npm run db:seed
cd ..
```

## Every time

```powershell
npm run dev
```

Open http://localhost:5173 and log in as `admin` / the `SEED_ADMIN_PASSWORD` from `workers/.dev.vars` (`administratorpassword` in the example file).

- The Worker runs on http://localhost:3001 (`wrangler dev`) and the frontend on http://localhost:5173. The frontend reads `VITE_API_URL` from `frontend/.env.development`.
- To reset the local data, stop everything and delete `workers/.wrangler/state/`, then run the setup step 4 again.

## Polling and screens (optional)

- `VITE_POLL_INTERVAL_MS` (default 30000) is how often a signed-in dashboard asks `/api/sync` for changes; `VITE_GUEST_POLL_INTERVAL_MS` (default 120000) is the same for QR guest sessions. Set them in `frontend/.env.development` (or in the environment of `npm run deploy`). Keep them high: the free plan allows 100,000 requests a day.
- To try a display screen locally, open http://localhost:5173/#display in a private window, then approve the code as `admin` under Settings > Displays.

## User icons (optional)

Icons live in an R2 bucket. Without it, the icon endpoints answer 501 and everything else works. To turn them on, create the bucket (R2 must be enabled in the Cloudflare dashboard, which may ask for a payment method even on the free plan), then remove the `//` in front of the `r2_buckets` lines in `workers/wrangler.jsonc`:

```powershell
cd workers
npx wrangler r2 bucket create coefficient-icons
```

## Deploying

```powershell
cd workers
npx wrangler secret put JWT_SECRET
npx wrangler secret put PASSWORD_PEPPER
npm run db:migrate:remote
$env:SEED_ADMIN_PASSWORD = "a-real-password-of-12+-chars"
$env:PASSWORD_PEPPER = "<same value as the Worker secret>"
npm run db:seed:remote
npm run deploy
```

Never commit `.dev.vars` or real passwords: the repository is public.
