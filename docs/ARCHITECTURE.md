# Architecture

## Overview

```mermaid
flowchart LR
  Browser["Browser"] -->|pages| Web["Next.js<br/>apps/web :3000"]
  Web -->|"forwards /api/*"| API["Express API<br/>apps/api :4000"]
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
| `app/`                   | Routes: `(auth)/` sign-in screens, `(app)/` your garage, `demo/`    |
| `components/ui/`         | Basic controls (button, dialog, menu, field), Shadcn style on Radix |
| `components/shared/`     | GarageOS pieces: panel, page header, empty state, status badge      |
| `components/layout/`     | App shell, sidebar, header menus, `Ctrl+K` search                   |
| `features/`              | One folder per feature: dashboard, garage, job cards, search        |
| `demo/`                  | Invented records                                                    |
| `lib/`                   | Formatting (rupees, dates, plates), preferences, API client         |

`/` redirects to `/dashboard`, which sends signed-out visitors to `/login`. The status screen is at `/system-status`.

### Data flow

```text
real:  session cookie -> GET /me -> (app)/layout -> GarageProvider with an empty snapshot
demo:  demo/snapshot.ts -> GarageProvider -> selectors.ts -> components
```

- A **snapshot** holds the raw records, and every total is calculated from it in `features/garage/selectors.ts`. A real garage has an empty one until later phases store customers and jobs, so it shows setup steps and no figures.
- Team and settings data are loaded with TanStack Query. Query keys include the garage ID.
- Signing out and switching garage load a new page, so nothing cached survives.
- Money is stored as whole paise. Days are `YYYY-MM-DD` in IST.

### State and preferences

- Shared UI state (open job, open dialogs, demo view) lives in React context. Search text, filters and date range stay in the component that uses them.
- Sidebar and demo view are stored in cookies, so the server renders them correctly the first time. `lib/preferences.ts` must not be a `'use client'` file, because the server imports its values.
- The theme is handled by `next-themes`: it follows the device until you choose.

## API conventions

Standard response format and every endpoint: [API.md](API.md).

### Inside `apps/api/src`

- `server.ts` starts and stops the process; `app.ts` builds the Express app, so tests can use it without opening a port.
- `config/` validates settings; `middleware/` handles logging and errors.
- `auth/` configures Better Auth; `middleware/access.ts` checks session, membership and permission.
- `modules/<feature>/` holds one feature each. Routes handle HTTP; services hold rules and database queries.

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

## Authentication and tenancy

Details and diagrams: [AUTHENTICATION.md](AUTHENTICATION.md).

| Decision                                              | Reason                                                              | Trade-off                                         |
| ----------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------- |
| Better Auth, not Auth.js                              | Documented Express handler, Drizzle adapter, ready-made invitations | The library shapes some table columns             |
| Its "organization" is our `garages` table             | One record per garage, no copies to keep in step                    | Better Auth's field names are mapped in `auth.ts` |
| Business details in `garage_profiles`, one per garage | They can be `NOT NULL` without affecting the library's inserts      | One join                                          |
| Website proxies `/api`                                | Same-origin cookies, no API address in the browser                  | One extra hop; see rate limiting limitation       |
| Garage ID in the URL, checked every request           | Explicit; two tabs cannot mix up garages                            | One membership query per request                  |
| Role change and removal written by us                 | Needs a lock so the last owner cannot be lost                       | Some code the plugin also offers                  |

## Customers and vehicles

`modules/records` holds them: one routes file, and a service each for customers, vehicles and odometer. Every service function takes the garage ID that `requireGarage` confirmed.

A walk-in (new customer, vehicle and first reading) is one request and one transaction:

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Express
  participant D as PostgreSQL
  B->>A: POST /garages/:id/vehicles (requestId, customer, vehicle, km)
  A->>A: session, membership, permission, Zod
  A->>D: BEGIN, lock the plate
  A->>D: already saved? plate taken? phone taken?
  A->>D: insert customer, vehicle, reading, activity
  A->>D: COMMIT (any failure rolls back everything)
  A-->>B: 201 { id }
  B->>A: refetch this garage's data
```

- **Fetching:** TanStack Query, with keys starting `['garage', garageId]`. After any save, `refresh()` marks all of them stale, so lists, profiles and dashboard counts update together.
- **Search:** the input waits briefly (debouncing) before asking; a newer query cancels the older one, so a slow answer cannot replace a newer one.
- **Pagination:** on the server, 20 rows a page, ordered with the ID as a tie-breaker.
- **Validation:** the same Zod schemas in the form and the API. The database constraints are the last line.
- **Demo:** searches only its invented records and never calls these endpoints.

## Future extension points

- **Business features:** new folders in `apps/api/src/modules`, new tables in `packages/database`.
- **Background jobs (Phase 9):** Redis and BullMQ, with a worker using the same packages.
- **AI (Phases 10 and 11):** new FastAPI routes called by Express, which checks permissions first.
- **Hosting:** Neon can replace local PostgreSQL by changing `DATABASE_URL`.
