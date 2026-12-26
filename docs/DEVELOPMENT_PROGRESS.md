# Development Progress

Handover notes for future sessions. Read `CLAUDE.md` first, then this file.

## Status

| Phase                          | State                                                                |
| ------------------------------ | -------------------------------------------------------------------- |
| 1. Foundation and database     | **Complete** (26 December 2026). Phase 0 planning was merged into it |
| 2. Design system and dashboard | **Complete** (26 December 2026), frontend with demo data             |
| 3. Sign-in and workspaces      | Next; needs the owner's go-ahead                                     |
| 4 to 12                        | Not started                                                          |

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
- No rate limiting yet. Add it in Phase 3, together with sign-in.

## Notes for future sessions

- Use Node.js 24 (`nvm use`). The computer's default is 20, which is too old for this project.
- Port 5432 belongs to a separate PostgreSQL on this computer. Never touch it; ours is 5433.
- Keep downloads small and check free space with `df -h /`.
- Install the remaining approved libraries only in the phase that needs them (Better Auth, Redis, BullMQ).
- Shadcn's registry version of components may import a package named `cn`. Change that import to `@/lib/utils`.
- Money, multi-tenancy and migration rules are in [DATABASE.md](DATABASE.md).
- `docs/API.md`, `AI_ARCHITECTURE.md` and `TESTING.md` do not exist yet. Create each when there is something to document.
