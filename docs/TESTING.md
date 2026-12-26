# Testing

| Command                                  | What it checks                                                                 | Needs                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------- |
| `pnpm test`                              | API, web and AI unit tests                                                     | nothing                                            |
| `pnpm test:integration`                  | Database, sign-in, tenancy, roles, customers, vehicles against real PostgreSQL | `pnpm db:up`                                       |
| `pnpm test:e2e`                          | Whole app in Google Chrome                                                     | `pnpm db:up`, `pnpm build`, and `pnpm dev` stopped |
| `pnpm lint`, `typecheck`, `format:check` | Code quality                                                                   | nothing                                            |
| `pnpm secrets:staged`, `secrets:history` | Leaked secrets                                                                 | nothing                                            |

## Your data is safe

Integration tests create a randomly named database and delete it afterwards. Browser tests drop and recreate `garageos_e2e` on each run. Neither touches `garageos_dev`.

## What is real and what is replaced

- Database, password hashing, cookies and permissions are real in integration and browser tests.
- Email is never sent; tests read the development preview.
- API unit tests replace the database and AI service with fakes. No test calls an external AI service.

## Not covered

Rate limiting is switched off in browser tests. There is no screen-reader test, automated accessibility scan, load test, or test in Firefox or Safari. CI does not run the browser tests.
