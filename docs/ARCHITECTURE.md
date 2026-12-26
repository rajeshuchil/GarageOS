# Architecture

## Overview

```mermaid
flowchart LR
  Browser["Browser"] -->|pages| Web["Next.js<br/>apps/web :3000"]
  Browser -->|"JSON over REST"| API["Express API<br/>apps/api :4000"]
  API -->|"SQL through Drizzle"| DB[("PostgreSQL + pgvector<br/>:5433")]
  API -->|"HTTP, optional"| AI["FastAPI<br/>services/ai :8000"]
```

| Part       | Responsible for                              | Must not                                                       |
| ---------- | -------------------------------------------- | -------------------------------------------------------------- |
| Next.js    | Pages, forms, showing data                   | Contain business rules or query the database                   |
| Express    | Business rules, permissions, all data access | Trust totals or garage IDs sent by the browser                 |
| FastAPI    | AI work (later phases)                       | Be called by the browser, or be required for daily garage work |
| PostgreSQL | The only permanent store of business data    |                                                                |

`packages/shared` holds Zod schemas used by both the web app and the API, so they always agree on the shape of data. `packages/database` holds tables, migrations and the connection pool. Dependencies go one way: apps use packages, never the reverse.

## Request flow: the status screen

1. The browser loads the page from Next.js.
2. TanStack Query calls `GET /api/v1/health/services` on Express.
3. Express assigns a request ID, then checks PostgreSQL (`select 1`) and FastAPI (`/health`) at the same time, waiting at most 3 seconds.
4. Express answers in the standard format. The browser validates it with the shared schema and displays it.

## Frontend (Phase 2)

| Folder in `apps/web/src` | Holds                                                               |
| ------------------------ | ------------------------------------------------------------------- |
| `app/`                   | Routes. `(app)/` pages share one layout: sidebar and top bar        |
| `components/ui/`         | Basic controls (button, dialog, menu, field), Shadcn style on Radix |
| `components/shared/`     | GarageOS pieces: panel, page header, empty state, status badge      |
| `components/layout/`     | App shell, sidebar, header menus, `Ctrl+K` search                   |
| `features/`              | One folder per feature: dashboard, garage, job cards, search        |
| `demo/`                  | Invented records                                                    |
| `lib/`                   | Formatting (rupees, dates, plates), preferences, API client         |

`/` redirects to `/dashboard`. The Phase 1 status screen is at `/system-status` and still calls the real API.

### Data flow

```text
demo/snapshot.ts -> GarageProvider -> selectors.ts -> components
```

- A **snapshot** holds the raw records. Every total is calculated from it in `features/garage/selectors.ts`, so figures cannot contradict each other.
- Money is stored as whole paise. Days are `YYYY-MM-DD` in IST.
- The data is generated from a fixed seed and date, so the server and browser render the same thing.
- **Moving to the real API:** `GarageProvider` will load these shapes with TanStack Query. The dashboard will need loading and error states then. Totals that affect money will be calculated on the server, not in the browser.

### State and preferences

- Shared UI state (open job, open dialogs, demo view) lives in React context. Search text, filters and date range stay in the component that uses them.
- Sidebar and demo view are stored in cookies, so the server renders them correctly the first time. `lib/preferences.ts` must not be a `'use client'` file, because the server imports its values.
- The theme is handled by `next-themes`: it follows the device until you choose.

## API conventions

```json
{ "success": true, "data": {}, "requestId": "..." }
{ "success": false, "error": { "code": "NOT_READY", "message": "..." }, "requestId": "..." }
```

| Endpoint                      | Meaning                                               | Codes    |
| ----------------------------- | ----------------------------------------------------- | -------- |
| `GET /api/v1/health`          | The process is running (liveness)                     | 200      |
| `GET /api/v1/health/ready`    | It can do real work: the database answers (readiness) | 200, 503 |
| `GET /api/v1/health/services` | Status of each service, for the status screen         | 200      |

Failure reasons go to the server log only. The `requestId` in a response matches the log line.

### Inside `apps/api/src`

- `server.ts` starts and stops the process; `app.ts` builds the Express app, so tests can use it without opening a port.
- `config/` validates settings; `middleware/` handles logging and errors.
- `modules/<feature>/` holds one feature each. New features split into routes (HTTP), service (rules) and database queries.

## Decisions

| Decision                                         | Reason                                                                                                                  |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| pnpm workspaces, no Turborepo or Nx              | Five small packages do not need a build system                                                                          |
| No `packages/config`                             | One root config plus one for Next.js is enough                                                                          |
| Shared packages export TypeScript source         | No build step while developing; `tsup` bundles them into the API for production                                         |
| One root `.env` loaded by `scripts/with-env.mjs` | One place to look for settings                                                                                          |
| TypeScript 6.0 and ESLint 9, not the newest      | `typescript-eslint` does not support TypeScript 7, and the React lint plugin used by Next.js does not support ESLint 10 |
| PostgreSQL in a Docker volume                    | PostgreSQL cannot store data on an NTFS drive                                                                           |
| Local servers listen on 127.0.0.1 only           | Others on the same Wi-Fi cannot connect                                                                                 |

## Authentication (selected for Phase 3, not implemented)

**Better Auth**, running inside Express.

|                        | Better Auth             | Auth.js                                                  |
| ---------------------- | ----------------------- | -------------------------------------------------------- |
| Express 5 support      | Documented Node handler | `@auth/express`, still at version 0.x                    |
| Drizzle                | Official adapter        | Official adapter                                         |
| Garage teams and roles | Organization plugin     | Must be built by hand                                    |
| Project status         | Active                  | v5 still in beta; now maintained by the Better Auth team |

Things to remember in Phase 3: mount its handler **before** `express.json()`, allow credentials in CORS, add rate limiting, and decide how its "organization" maps to our `garages` table.

## Future extension points

- **Business features:** new folders in `apps/api/src/modules`, new tables in `packages/database`.
- **Background jobs (Phase 9):** Redis and BullMQ, with a worker using the same packages.
- **AI (Phases 10 and 11):** new FastAPI routes called by Express, which checks permissions first.
- **Hosting:** Neon can replace local PostgreSQL by changing `DATABASE_URL`.
