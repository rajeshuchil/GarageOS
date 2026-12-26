# Development Progress

Handover notes for future sessions. Read `CLAUDE.md` first, then this file.

## Status

| Phase                          | State                                                                |
| ------------------------------ | -------------------------------------------------------------------- |
| 1. Foundation and database     | **Complete** (26 December 2026). Phase 0 planning was merged into it |
| 2. Design system and dashboard | Next; needs the owner's go-ahead                                     |
| 3 to 12                        | Not started                                                          |

## Implemented in Phase 1

- pnpm workspace, strict TypeScript, ESLint, Prettier, Gitleaks
- PostgreSQL 16 with pgvector in Docker; Drizzle; two migrations; `garages` table
- Express API: settings check, logging, request IDs, CORS, Helmet, standard errors, three health endpoints, clean shutdown
- FastAPI service with `/health`; no AI features and no API key needed
- Next.js status screen showing live results, with a "Check again" button
- GitHub Actions workflow

The reasons behind the main choices are in [ARCHITECTURE.md](ARCHITECTURE.md#decisions).

## Test results (26 December 2026)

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

- The system disk (`/`) was 98% full, with about 2 GB free. Docker images and data are stored there.
- The project drive is NTFS, so `chmod` has no effect and `.env` cannot be made private to one user.
- `pnpm dev` prints "Command failed" after `Ctrl+C`. This is harmless.
- ESLint 9 is marked deprecated on npm. Move to 10 when the React plugin used by `eslint-config-next` supports it.
- No rate limiting yet. Add it in Phase 3, together with sign-in.

## Notes for future sessions

- Use Node.js 24 (`nvm use`). The computer's default is 20, which is too old for this project.
- Port 5432 belongs to a separate PostgreSQL on this computer. Never touch it; ours is 5433.
- Keep downloads small and check free space with `df -h /`.
- Install the remaining approved libraries only in the phase that needs them (React Hook Form, Recharts, Better Auth, Redis, BullMQ, Playwright).
- Shadcn's registry version of components may import a package named `cn`. Change that import to `@/lib/utils`.
- Money, multi-tenancy and migration rules are in [DATABASE.md](DATABASE.md).
- `docs/API.md`, `USER_GUIDE.md`, `AI_ARCHITECTURE.md` and `TESTING.md` do not exist yet. Create each when there is something to document.
