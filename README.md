# Monad

One personal app for everything, on laptop and phone.

- `npm run dev` starts it at http://localhost:3000
- MCP endpoint: `/api/mcp`

To add a section, add it to `src/lib/sections.ts` and create `src/app/<name>/page.tsx`.

## Database

Neon Postgres, using Drizzle. `.env.local` points at the `dev` branch.

After changing `src/db/schema.ts`:

1. `npm run db:generate` writes the migration.
2. `npm run db:migrate` applies it to `dev`.
