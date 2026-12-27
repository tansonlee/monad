# Monad

One personal app for everything, on laptop and phone.

- `npm run dev` starts it at http://localhost:3000
- `npm test` checks the behaviour that matters most. It needs Google Chrome, and never touches real data.
- MCP endpoint: `/api/mcp`

## How it works

Open these in a browser:

- `docs/architecture.html`: how the live app works
- `docs/todos.html`: how Todos works
- `docs/money.html`: how Money works
- `docs/journal.html`: how the Journal works
- `docs/trips.html`: how Trips works
- `docs/offline.html`: how it works without a connection
- `docs/lock.html`: how Face ID or Touch ID locks it

Each finished feature gets its own page. `CLAUDE.md` has the rules for keeping them current.

To add a section, add it to `src/lib/sections.ts` and create `src/app/<name>/page.tsx`. To make it work offline, add its data to `src/lib/sync.ts` and its page to `public/sw.js`.

## Database

Neon Postgres, using Drizzle. `.env.local` points at the `production` branch, so localhost and the live app share the same data. The `dev` branch, through `.env.test.local`, is for trying things out. `npm test` uses neither: it makes an empty database in memory from the migrations in `drizzle/`.

After changing `src/db/schema.ts`:

1. `npm run db:generate` writes the migration.
2. `npm run db:migrate:test` applies it to `dev`, for trying it out.
3. `npm run db:migrate` applies it to the real data.

## Staging

Push to the `staging` branch to try something on your phone before it goes live. It has its own address and Home Screen app, called Staging, with a purple Mo. It uses the real data, like localhost, so what you change there is changed for real.

1. `git push origin HEAD:staging` puts what you have on staging. Add `--force` if it held something you dropped.
2. Try it on your phone.
3. `git push origin main` makes it live.

Its settings are in Vercel, under Preview for the `staging` branch. Vercel doesn't run timers there, so reminders only come from the live app. Leave them off in Staging, or each one comes twice.

## Sign-in

Google only, and only for `ALLOWED_EMAIL`. Sessions live in an encrypted cookie for 90 days.

1. In [Google Cloud Console](https://console.cloud.google.com/auth/clients), create an OAuth client of type "Web application". If the app's publishing status is "Testing", add your email as a test user.
2. Add these authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://<your-production-domain>/api/auth/callback/google`, and the same for staging
3. Set the variables in `.env.example`: in `.env.local` for dev, and in Vercel for production. Use a different `BETTER_AUTH_SECRET` for each.

Changing `BETTER_AUTH_SECRET` signs out every device.

## Money

Money reads your banks through [Plaid](https://dashboard.plaid.com). It uses Plaid's Sandbox, which has fake banks, unless `PLAID_ENV` is `production`.

1. Copy your client ID and Sandbox secret from Plaid into `.env.local`.
2. Generate `PLAID_TOKEN_KEY` with `openssl rand -base64 32`, and keep a backup. Saved connections can't be read without it.
3. Open Money on a laptop and connect a bank. The username is `user_good` and the password is `pass_good`.

A Plaid Trial allows 10 real connections ever, and removing one doesn't free it. Never delete a real bank's row from `connections`. Fake and real banks can't share a database, so clear the fake ones before switching.

Balances and transactions update every day (see Reminders), and when you open Money, at most once an hour.

## MCP

Every request needs a key. Generate one with `openssl rand -hex 32` and set it as `MCP_API_KEY` in `.env.local` (and in Vercel). To connect Claude Code:

```sh
claude mcp add --transport http monad http://localhost:3000/api/mcp --header "Authorization: Bearer <key>"
```

To add a feature's tools, copy `src/app/api/mcp/todos.ts` and register it in `route.ts`.

## Reminders

Every half hour, Vercel calls `/api/reminders` (see `vercel.json`). Once a day, at the time picked in the app, it updates the banks, then sends one push notification if any todo is due or anything needs sorting. Checking more often would use up more of Neon's free hours.

Turn reminders on for each device in Reminders, behind the sun or moon at the top of the page. The number on the app's icon needs this too. On iPhone, that only works in the app added to the Home Screen.

Signing out turns them off on that device. If you lose a device, change `BETTER_AUTH_SECRET` in Vercel and redeploy to sign it out, then empty the `push_subscriptions` table. Its offline copy stays on it, so erase the device too.
