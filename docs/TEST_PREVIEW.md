# LUXCHINA isolated TEST preview

This setup is deliberately separate from the Production Worker.

## Safety boundaries

- TEST Worker name: `luxchina-test`
- Production Worker name: `luxchina`
- This configuration does not change the existing `wrangler.jsonc`.
- Do not merge TEST-only settings into the Production deployment configuration.
- Never put a Supabase `service_role` key in a `VITE_*` variable. Vite embeds `VITE_*` values into public browser assets.

## Create the separate Cloudflare Worker

Create a **new Worker project** named `luxchina-test`, connected to branch
`test/isolated-worker-preview`. Do not change the existing `luxchina` project.

Use these build settings:

- Build command: `npm run build`
- Deploy command: `npx wrangler deploy --config wrangler.test.jsonc`
- Build output: `dist` (if the dashboard asks for an output directory)
- Node version: `22`

Set these as **build-time** variables for the TEST project only:

- `VITE_SUPABASE_URL=https://vieywnwltygfvjliaqdc.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<TEST project's anon/publishable key>`

The TEST key must come from Supabase TEST project
`vieywnwltygfvjliaqdc` → Project Settings → API. Do not copy the Production key.
Do not commit either key into this repository.

## Verify before testing

1. Confirm the Cloudflare project is named `luxchina-test`.
2. Confirm its connected branch is `test/isolated-worker-preview`.
3. Confirm its deploy command includes `--config wrangler.test.jsonc`.
4. Confirm both build-time Supabase variables point to TEST, not Production.
5. Deploy and open the generated `workers.dev` URL.
6. In browser developer tools → Network, verify Supabase requests go to
   `vieywnwltygfvjliaqdc.supabase.co`.

Do not test by deploying this branch to the existing `luxchina` Worker.
No Production database migration or Production deployment is part of this procedure.
