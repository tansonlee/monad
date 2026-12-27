@AGENTS.md

# Monad

One personal app for one person: todos, money and a journal. Used on a laptop and as an iPhone PWA, with an MCP server so agents can work with the same data.

## Principles

- Simple and concise wins: fewest files, dependencies and lines that do the job properly.
- UI: minimal and sleek, with a little whimsy. It must work at phone width, and in light and dark mode.
- Whimsy means one playful touch on an otherwise quiet screen, like Mo, the creature at the top of each page.
- Docs are declarative and high level. If a page needs explaining, it's too complicated.

## Working with the owner

- For a new feature, ask about the product decisions that matter before designing it.
- Let them try it locally first, or on their phone by pushing to `staging` (see `README.md`). Commit and push, to either branch, only when they say so.
- Give setup instructions as plain, numbered steps.

## Documentation is part of the work

A change isn't finished until the docs match it. Update them in the same commit.

| File | Covers | Update when |
| --- | --- | --- |
| `docs/architecture.html` | One simple picture of how the live app works, with its main flows. No dev setup, deploys or settings | A part, connection, flow or outside service changes |
| `docs/<feature>.html` | How one feature works and what it's meant to do | That feature's behaviour changes |
| `README.md` | Setup and everyday commands | Setup or commands change |
| `CLAUDE.md` | These rules | A convention changes |

- Every fully built feature gets its own `docs/<feature>.html`. Use `docs/todos.html` as the model, and link it from `docs/architecture.html`.
- Pages say how things behave. Leave out database tables and lists of files, because the code already shows them.
- Pages are concise, interactive and self-contained apart from the shared `docs/docs.css`: no build step, no libraries, no network requests. They must open straight from disk.
- Keep each page's content in plain data at the top of its script, so updates are small edits.
- Check every claim against the code. Describe what exists, not what's planned.
- The repo is public: no secrets, email addresses, or account and project IDs.

## How the code is organised

- `src/db/schema.ts`: all tables. `src/lib/<feature>.ts`: queries and zod schemas, shared by the web app and MCP.
- Everything works offline. Pages are static and hold no data: components read it from `src/components/store.ts`, and save by calling `change()`. A new kind of change starts with its schema in `src/lib/sync.ts`; the build then fails until you say how it's saved, how it looks and which part it belongs to. It also has to be safe to send twice, which only its test checks. Server actions are only for what needs a connection, such as banks.
- Devices keep a copy from before your change. New code has to work with it, and with changes still waiting to be sent.
- `src/lib/changes.ts`, `items.ts`, `sorting.ts` and others without a database import also run in the browser. Keep it that way.
- `src/app/<feature>/`: page and components. Todos is the home page, so its page is `src/app/page.tsx`. Sections in the nav come from `src/lib/sections.ts`.
- `src/components/`: what features share. Every page starts with a `Scene`. The app is one garden, day or night: use the colours in `globals.css`, and let new things grow, bloom or be gathered like the rest.
- `src/app/api/mcp/<feature>.ts`: a feature's MCP tools, registered in `route.ts`.

## Tests

- `tests/` checks what you'd notice or lose: data, totals, days and privacy. Never test wording, looks or how the code is written.
- Add as few as possible, and only for something that would hurt if it broke. A new kind of change goes in the list in `tests/changes.test.mts`.
- Tests reach the app only through `tests/app.mts`, which makes up every setting and refuses the internet. Keep it that way.
- A test marked `todo` is a known issue. It fails without failing `npm test`.

## Security

- `src/proxy.ts` makes everything private by default. Anything exempted there must do its own check.
- The proxy isn't enough: server actions can be called through public pages. Every action, and every component that loads private data, calls `requireUser()` first. Routes for signed-in devices, like `/sync`, check `getUser()`.
- Routes for machines check a bearer key with `hasBearer()`, which refuses everything if the key isn't set.
- Pages are kept on the device, so never put private data in one.
- Never commit secrets. Add new env vars to `.env.example` with blank values.

## Database

- There's one set of real data. The live app, staging and localhost all use it: `.env.local` points at Neon's `production` branch.
- Never test on it. `npm test` makes its own empty database in memory. To try things by hand, use the `dev` branch: load `.env.test.local` after `.env.local`. Read real data only when needed, and never change it yourself unless the owner asks.
- Schema changes reach the live app at once, before its code does. So only add things, and remove old ones after the new code is live.
- After editing the schema:
  1. `npm run db:generate`
  2. `npm run db:migrate:test`, then run the tests.
  3. `npm run db:migrate` changes the real database. Ask the owner first.
  4. `neon branches schema-diff production dev` should show no differences.

## Before calling something done

- `npm test`, `npm run build` and `npm run lint` pass.
- Try it in a real browser at phone and laptop sizes, and look at the result. Also try it with the server stopped.
- When testing that something is blocked, also show that the same request works when it's allowed.
