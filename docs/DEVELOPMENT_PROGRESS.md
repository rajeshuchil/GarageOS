# Development Progress

Handover notes for future sessions. Read `CLAUDE.md` first, then this file.

## Status

| Phase                          | State                                                                |
| ------------------------------ | -------------------------------------------------------------------- |
| 1. Foundation and database     | **Complete** (26 December 2026). Phase 0 planning was merged into it |
| 2. Design system and dashboard | **Complete** (26 December 2026), frontend with demo data             |
| 3. Sign-in and workspaces      | **Complete** (26 December 2026)                                      |
| 4. Customers and vehicles      | Next; needs the owner's go-ahead                                     |
| 5 to 12                        | Not started                                                          |

## Implemented in Phase 3

- Better Auth in Express: sign-up, sign-in, sign-out, password reset and change, sessions, rate limits
- Garage setup, several garages per person, switching
- Owner, manager and mechanic roles; invitations; team and settings pages; activity records
- Server-side garage isolation (`requireGarage`)
- Demo garage moved to `/demo`; new garages start empty

See [AUTHENTICATION.md](AUTHENTICATION.md), including its limitations, and [TESTING.md](TESTING.md).

### Test results (26 December 2026)

| Check                                   | Kind                                    | Result    |
| --------------------------------------- | --------------------------------------- | --------- |
| API unit tests                          | Mocked                                  | 33 passed |
| Web tests                               | Unit and component                      | 22 passed |
| AI service tests                        | In-process                              | 4 passed  |
| Database, accounts, tenancy             | Real PostgreSQL, temporary databases    | 47 passed |
| Browser tests                           | Real Chrome, production build, real API | 29 passed |
| Lint, types, format, build, secret scan | Static                                  | Passed    |

CI on GitHub has not been observed for this work.

## Before any deployment

Add an email provider; pass the real visitor address through the proxy for rate limiting; decide whether to require confirmed email; serve over HTTPS.

## Implemented in Phase 2

- Design tokens, light and dark themes, reusable components
- App shell: collapsible sidebar, mobile drawer, `Ctrl+K` search, menus
- Dashboard: stage board, to-do list, money chart, job table and drawer, low stock, activity
- New-garage setup view; new job card form preview (saves nothing)
- "Not built yet" pages for every menu item; status screen moved to `/system-status`
- Unit tests and Playwright browser tests

See [UI_UX_PLAN.md](UI_UX_PLAN.md) and [USER_GUIDE.md](USER_GUIDE.md).

### Test results (26 December 2026)

| Check                      | Kind                                  | Result    |
| -------------------------- | ------------------------------------- | --------- |
| Web tests                  | Unit and component                    | 22 passed |
| API unit tests             | Mocked                                | 29 passed |
| AI service tests           | In-process                            | 4 passed  |
| Database and API readiness | Real PostgreSQL                       | 11 passed |
| Browser tests              | Real Chrome, production build, no API | 16 passed |
| Lint, types, format, build | Static                                | Passed    |

Browser tests are run by hand (`pnpm build`, then `pnpm test:e2e`); CI does not run them yet. Screens were also inspected from screenshots. No screen-reader test or automated accessibility scan was done.

## Implemented in Phase 1

- pnpm workspace, strict TypeScript, ESLint, Prettier, Gitleaks
- PostgreSQL 16 with pgvector in Docker; Drizzle; two migrations; `garages` table
- Express API: settings check, logging, request IDs, CORS, Helmet, standard errors, three health endpoints, clean shutdown
- FastAPI service with `/health`; no AI features and no API key needed
- Next.js status screen showing live results, with a "Check again" button
- GitHub Actions workflow

The reasons behind the main choices are in [ARCHITECTURE.md](ARCHITECTURE.md#decisions).

## Phase 1 test results

| Check                                                 | Kind                                | Result                                            |
| ----------------------------------------------------- | ----------------------------------- | ------------------------------------------------- |
| API unit tests                                        | Mocked                              | 29 passed                                         |
| Web tests                                             | Mocked                              | 7 passed                                          |
| AI service tests                                      | In-process, nothing mocked          | 4 passed                                          |
| Database tests                                        | Real PostgreSQL, temporary database | 8 passed                                          |
| API readiness tests                                   | Real PostgreSQL                     | 3 passed                                          |
| Lint, types, formatting, build                        | Static                              | Passed                                            |
| Status screen with each service stopped and restarted | Manual, in real Chrome              | Passed                                            |
| CI steps in a fresh clone                             | Local run                           | Passed                                            |
| CI on GitHub                                          |                                     | **Not tested**; runs after the owner's first push |

## Known issues

- The system disk (`/`) has little space (about 8 GB free on 26 December 2026). Docker data is stored there.
- The project drive is NTFS, so `chmod` has no effect and `.env` cannot be made private to one user.
- `pnpm dev` prints "Command failed" after `Ctrl+C`. This is harmless.
- ESLint 9 is marked deprecated on npm. Move to 10 when the React plugin used by `eslint-config-next` supports it.
- Rate limits are shared by all visitors behind the proxy, and only sign-in routes have them.

## Notes for future sessions

- Use Node.js 24 (`nvm use`). The computer's default is 20, which is too old for this project.
- Port 5432 belongs to a separate PostgreSQL on this computer. Never touch it; ours is 5433.
- Keep downloads small and check free space with `df -h /`.
- Install the remaining approved libraries only in the phase that needs them (Redis, BullMQ).
- Every new garage route goes behind `requireGarage` and `requirePermission`, and every query filters by `garage_id`. Add a two-garage test for it.
- Shadcn's registry version of components may import a package named `cn`. Change that import to `@/lib/utils`.
- Money, multi-tenancy and migration rules are in [DATABASE.md](DATABASE.md).
- `docs/AI_ARCHITECTURE.md` does not exist yet. Create it when there is something to document.
