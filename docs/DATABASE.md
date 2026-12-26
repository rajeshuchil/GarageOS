# Database

PostgreSQL 16 with pgvector, running in Docker. The schema is in [`packages/database/src/schema.ts`](../packages/database/src/schema.ts).

## Current schema

One table, `garages`. Each row is one tenant, meaning one garage business.

| Column                     | Type        | Notes                                                                  |
| -------------------------- | ----------- | ---------------------------------------------------------------------- |
| `id`                       | uuid        | Primary key, generated                                                 |
| `name`                     | text        | Cannot be blank                                                        |
| `slug`                     | text        | Unique, lowercase, e.g. `sri-balaji-motors`                            |
| `timezone`                 | text        | Default `Asia/Kolkata`, for display only                               |
| `currency`                 | char(3)     | Default `INR`                                                          |
| `created_at`, `updated_at` | timestamptz | Stored in UTC. `updated_at` is set by Drizzle, not by hand-written SQL |

The `vector` extension is enabled but no column uses it yet. The table `drizzle.__drizzle_migrations` records which migrations have run.

## Changing the schema

1. Edit `schema.ts`.
2. Run `pnpm db:generate` to create a SQL file in `packages/database/migrations`.
3. **Read the SQL.** Look for `DROP` or anything else that loses data. Destructive changes need the owner's approval.
4. Run `pnpm db:migrate`, then `pnpm test:integration`.
5. Commit the schema and migration together.

Never edit a migration that has already been applied; create a new one.

`pnpm test:integration` applies all migrations to a new, randomly named database and then deletes that database. Development data is not touched.

## Looking at the data

```bash
pnpm db:studio
docker compose exec postgres psql -U garageos -d garageos_dev -c '\dt'
```

## Conventions

- Names use `snake_case`; tables are plural. Primary keys are UUIDs.
- **Time:** always `timestamptz`, stored in UTC and converted to the garage's timezone for display.
- **Money:** whole paise in an integer column (₹1,250.50 is `125050`), using `bigint` for totals. Never floating point, because `0.1 + 0.2` is not exactly `0.3`.
- Rules that must always hold go in the database (`NOT NULL`, `UNIQUE`, `CHECK`, foreign keys) as well as in Zod.
- Operations that change several rows, such as issuing a part and reducing stock, use one transaction.
- Add an index for each foreign key and common filter, normally starting with `garage_id`.

## Multi-tenancy plan (from Phase 3)

All garages share the same tables. Every business table will have a required `garage_id`.

1. The API takes the garage from the signed-in user's membership, never from the request body.
2. Every query filters by `garage_id`.
3. Unique rules are per garage, e.g. `UNIQUE (garage_id, invoice_number)`.
4. Links between tables include `garage_id`, so a job card cannot point to another garage's vehicle.
5. Tests try to read and change another garage's data and must fail.

PostgreSQL Row-Level Security is a possible second layer of protection, to be decided in Phase 3.
