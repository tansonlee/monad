# Monad

One personal app for everything, on laptop and phone.

- `npm run dev` starts it at http://localhost:3000
- MCP endpoint: `/api/mcp`

## How it works

Open these in a browser:

- `docs/architecture.html`: how everything connects
- `docs/todos.html`: how Todos works

Each finished feature gets its own page. `CLAUDE.md` has the rules for keeping them current.

To add a section, add it to `src/lib/sections.ts` and create `src/app/<name>/page.tsx`.

## Database

Neon Postgres, using Drizzle. `.env.local` points at the `dev` branch.

After changing `src/db/schema.ts`:

1. `npm run db:generate` writes the migration.
2. `npm run db:migrate` applies it to `dev`.

## Sign-in

Google only, and only for `ALLOWED_EMAIL`. Sessions live in an encrypted cookie for 90 days.

1. In [Google Cloud Console](https://console.cloud.google.com/auth/clients), create an OAuth client of type "Web application". If the app's publishing status is "Testing", add your email as a test user.
2. Add these authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://<your-production-domain>/api/auth/callback/google`
3. Set the variables in `.env.example`: in `.env.local` for dev, and in Vercel for production. Use a different `BETTER_AUTH_SECRET` for each.

Changing `BETTER_AUTH_SECRET` signs out every device.

## MCP

Every request needs a key. Generate one with `openssl rand -hex 32` and set it as `MCP_API_KEY` in `.env.local` (and in Vercel). To connect Claude Code:

```sh
claude mcp add --transport http monad http://localhost:3000/api/mcp --header "Authorization: Bearer <key>"
```

To add a feature's tools, copy `src/app/api/mcp/todos.ts` and register it in `route.ts`.

## Reminders

At 8pm Toronto time, Vercel calls `/api/reminders` (see `vercel.json`), which sends a push notification if any open todo is due that day or overdue. To change the time zone, edit both `vercel.json` and the route.

Turn reminders on at the bottom of Todos, on each device. On iPhone, that only works in the app added to the Home Screen.

Signing out turns them off on that device. If you lose a device, change `BETTER_AUTH_SECRET` in Vercel and redeploy to sign it out, then empty the `push_subscriptions` table.
