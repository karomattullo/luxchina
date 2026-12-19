# LUXCHINA deployment environment

The frontend is built by Vite. These values are embedded into the browser bundle at build time; Cloudflare runtime Worker variables do not replace Vite build variables.

Configure each Cloudflare Worker independently in its Workers Builds build-environment settings.

## TEST Worker: `luxchina-test`

- `VITE_SUPABASE_URL=https://vieywnwltygfvjliaqdc.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<TEST project's public anon/publishable key>`

## Production Worker: `luxchina`

- `VITE_SUPABASE_URL=https://fbhoiffvepelmqcbexpc.supabase.co`
- `VITE_SUPABASE_ANON_KEY=<Production project's public anon/publishable key>`

Use only the public anon/publishable key in the frontend. Never put a `service_role` or secret key in any `VITE_*` variable, Git commit, or browser bundle.

After changing build variables, trigger a new build/deployment for that Worker. The application intentionally fails fast if either variable is missing or the URL is not an HTTPS Supabase project URL.

Before promoting this branch, confirm that the TEST Worker uses the TEST values and the Production Worker uses the Production values. Do not copy values between the two Workers.
