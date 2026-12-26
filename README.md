# GarageOS

Garage management software for Indian automobile garages, motorcycle workshops and service centres. It is planned as a multi-tenant SaaS product, meaning many garages share one application while their data stays separate.

**Objectives:** build a genuinely useful product, practise professional full-stack and applied AI engineering, and keep the code simple enough to explain in full.

## Current status

**Phases 1 (foundation), 2 (frontend), 3 (accounts), 4 (customers and vehicles) and 5 (job cards) are complete.**

| Working now                                                | Planned, not built                                  |
| ---------------------------------------------------------- | --------------------------------------------------- |
| Sign-up, sign-in, password recovery                        | Estimates, customer approval links, tracking portal |
| Garage setup, roles, invitations, settings                 | Inventory, invoices, payments, reminders            |
| Customers, vehicles and odometer history                   | Real email delivery                                 |
| Job cards: board, table, mechanics, tasks, service history | AI invoice reading, parts matching, semantic search |
| Search (`Ctrl+K`), dashboards, demo garage at `/demo`      |                                                     |

Details: [development progress](docs/DEVELOPMENT_PROGRESS.md).

## Technology

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, Shadcn/UI, TanStack Query
- **Backend:** Node.js 24, Express 5, Zod, Pino
- **Database:** PostgreSQL 16 with pgvector, Drizzle ORM
- **AI service:** Python 3.13, FastAPI, Pydantic
- **Tooling:** pnpm workspaces, Docker Compose, ESLint, Prettier, Vitest, Pytest, Ruff, Gitleaks, GitHub Actions

## Prerequisites

- [nvm](https://github.com/nvm-sh/nvm) with Node.js 24.15 or newer
- pnpm 10 (`corepack enable pnpm` provides it)
- [uv](https://docs.astral.sh/uv/), which manages Python and its packages
- Docker with Docker Compose

## First-time setup

```bash
cd /media/rajesh/D/GarageOS
nvm install              # uses the version in .nvmrc
corepack enable pnpm     # once per Node.js version
cp .env.example .env     # local settings, ignored by Git
pnpm setup:project       # installs packages and creates your sign-in secret
pnpm db:up               # starts PostgreSQL
pnpm db:migrate          # creates the tables
```

## Daily use

```bash
nvm use
pnpm db:up
pnpm dev                 # website, API and AI service together
```

Open <http://localhost:3000> and create an account. Emails are not sent; read them at <http://localhost:3000/dev/emails>. To stop, press `Ctrl+C`, then run `pnpm db:down`. Your data is kept. pnpm prints "Command failed" after `Ctrl+C`; this is harmless.

> `docker compose down -v` **deletes the database**. Do not add `-v` unless you want that.

## Commands

| Command                                  | What it does                                              |
| ---------------------------------------- | --------------------------------------------------------- |
| `pnpm dev:web`, `dev:api`, `dev:ai`      | Start one part only                                       |
| `pnpm db:generate`                       | Create a migration after changing the schema              |
| `pnpm db:migrate`                        | Apply new migrations                                      |
| `pnpm db:studio`                         | Browse the database in the browser                        |
| `pnpm setup:secrets`                     | Create the sign-in secret, if it is missing               |
| `pnpm lint`, `typecheck`, `format:check` | Check code quality                                        |
| `pnpm format`                            | Fix formatting                                            |
| `pnpm test`                              | Unit tests; needs no running services                     |
| `pnpm test:integration`                  | Tests against real PostgreSQL; needs `pnpm db:up`         |
| `pnpm test:e2e`                          | Browser tests; see [testing](docs/TESTING.md)             |
| `pnpm build`                             | Production build                                          |
| `pnpm secrets:staged`                    | Look for secrets in staged files; run before every commit |
| `pnpm secrets:history`                   | Look for secrets in all commits                           |

## Configuration

Settings live in one `.env` file in the project root; [`.env.example`](.env.example) explains each one. The sign-in secret is kept outside the project, in `~/.config/garageos/secrets.env`.

- **Never put a real key in `.env.example`.** It is committed to Git; `.env` is not.
- If a port is taken, change it in `.env`, along with the addresses that mention it. The comments say which.
- PostgreSQL uses port **5433** to avoid a PostgreSQL installed directly on Ubuntu (5432).

## Folders

```text
apps/web            Next.js website (what the user sees)
apps/api            Express API (business rules)
services/ai         FastAPI service (AI features, later)
packages/database   Tables, migrations, database connection
packages/shared     Types and validation used by both web and API
scripts             Small development helpers
docs                Documentation
```

## Documentation

[User guide](docs/USER_GUIDE.md) · [Sign-in and permissions](docs/AUTHENTICATION.md) · [API](docs/API.md) · [Testing](docs/TESTING.md) · [UI and UX](docs/UI_UX_PLAN.md) · [Architecture](docs/ARCHITECTURE.md) · [Database](docs/DATABASE.md) · [Progress](docs/DEVELOPMENT_PROGRESS.md) · [Interview preparation](docs/INTERVIEW_PREP.md)
