# Database

PostgreSQL 16 with pgvector, running in Docker. The schema is in [`packages/database/src/schema.ts`](../packages/database/src/schema.ts).

## Current schema

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ accounts : has
  users ||--o{ garage_members : "belongs through"
  garages ||--o{ garage_members : has
  garages ||--|| garage_profiles : describes
  garages ||--o{ garage_invitations : sends
  garages ||--o{ activity_logs : records
  garages ||--o{ customers : owns
  customers ||--o{ vehicles : brings
  vehicles ||--o{ vehicle_odometer_readings : has
```

| Table                | Holds                                                                     | Rules worth knowing                                                                                    |
| -------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `garages`            | One tenant: name, unique slug, currency, time zone                        | Name not blank                                                                                         |
| `garage_profiles`    | Business type, phone, email, address, PIN, optional description and GSTIN | One per garage; phone and PIN checked; `creation_key` unique, so a repeated request creates one garage |
| `users`              | Name, unique email, whether confirmed                                     |                                                                                                        |
| `accounts`           | Password **hash** (never the password)                                    |                                                                                                        |
| `sessions`           | Token, expiry, active garage                                              |                                                                                                        |
| `verifications`      | Short-lived reset tokens                                                  |                                                                                                        |
| `garage_members`     | Who works where, and as what                                              | Unique per garage and user; role must be owner, manager or mechanic                                    |
| `garage_invitations` | Email, role, status, expiry, inviter                                      | Role checked                                                                                           |
| `activity_logs`      | Who did what, to which record                                             | No passwords, tokens or links                                                                          |

Migration `0002_auth_and_workspaces.sql` added everything except `garages`, which gained two unused columns that Better Auth expects. Nothing was dropped. The `vector` extension is enabled but no column uses it yet.

## Customers and vehicles (migration `0003_customers_and_vehicles.sql`)

| Table                       | Holds                                                                        | Rules worth knowing                                         |
| --------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `customers`                 | Name, phone as typed and normalised, optional contact details, `archived_at` | Phone is indexed but **not** unique: families share numbers |
| `vehicles`                  | Plate as typed and normalised, make, model, type, fuel, optional details     | Normalised plate unique per garage; type and fuel checked   |
| `vehicle_odometer_readings` | Kilometres, date, who, source, void reason                                   | 0 to 9,999,999; never edited                                |

**Keys.** Each row has its own UUID primary key. A vehicle points to its customer with a _composite_ foreign key, `(garage_id, customer_id)` → `customers (garage_id, id)`, so PostgreSQL itself refuses a vehicle linked to another garage's customer. Readings point to vehicles the same way.

**Input normalisation.** `KA-19-AB-1234`, `ka19ab1234` and `KA 19 AB 1234` are all stored for comparison as `KA19AB1234`. Indian mobiles written with `+91`, `91` or `0` become 10 digits.

**Odometer.** The readings table is the only source. "Latest" means the newest reading that is not void; there is no copy on the vehicle that could disagree. A new reading must not be lower than an earlier one or higher than a later one. A wrong reading is voided with a reason and stays visible. A replaced or rolled-over odometer is not supported yet.

**Soft delete.** Archiving sets `archived_at`; nothing is deleted. A customer with active vehicles cannot be archived, and a vehicle cannot be restored while its customer is archived. An archived plate stays reserved: restore that vehicle instead of adding it again.

**Races and repeats.** Each create carries a `requestId`, unique per garage, so a double click creates one record. Transactions take an advisory lock on the plate or phone number, so two people cannot both find "no record" and insert. Row locks are always taken in one order (plate, customer, vehicle) to avoid deadlock.

**Indexes** start with `garage_id` (created date, phone, customer, plate, reading time). Text search uses `ILIKE` within one garage without a trigram index. With 3,000 vehicles in one garage on this computer, the list query took 3 ms and search 6 ms.

## Job cards (migration `0004_job_cards.sql`)

```mermaid
erDiagram
  customers ||--o{ vehicles : owns
  vehicles ||--o{ job_cards : visits
  customers ||--o{ job_cards : "was the customer"
  users |o--o{ job_cards : "works on"
  job_cards ||--o{ job_card_tasks : has
  job_cards ||--o{ job_card_events : "history"
```

| Table             | Holds                                                    | Rules worth knowing                                  |
| ----------------- | -------------------------------------------------------- | ---------------------------------------------------- |
| `job_cards`       | One visit: snapshot, complaints, findings, status, times | Number unique per garage; one open card per vehicle  |
| `job_card_tasks`  | Work items                                               | A skipped task must have a reason                    |
| `job_card_events` | Status, assignment, approval, edit, task and note lines  | Only ever added to                                   |
| `job_counters`    | Last job number of each garage                           | Updated inside the transaction that creates the card |

- **Same garage, enforced by the database:** composite foreign keys to the vehicle, customer and card. A trigger refuses a mechanic who is not a member; it runs only when the assignment changes, so old cards still name people who left.
- **Numbering:** `INSERT ... ON CONFLICT DO UPDATE` locks the garage's counter until commit, so numbers cannot repeat. A failed creation rolls the counter back, so there are no gaps. Shown as `JOB-000001`.
- **One open job:** a partial unique index over `(garage_id, vehicle_id)` where the status is not delivered or cancelled.
- **Snapshot:** customer name and phone, plate, make, model and odometer as they were at intake.
- **Locks, always in this order:** member, customer, vehicle, counter. Changes to an existing card lock its row; assigning locks the member first. One order means no deadlock.
- **Version:** every change to the card raises `version`. Edits send the version they were based on.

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

## Multi-tenancy

All garages share the same tables. Every business table has a required `garage_id`.

1. The API accepts a garage ID only after finding the signed-in user's membership of it.
2. Every query filters by that `garage_id`.
3. Integration tests try to read and change another garage's data and must fail.

Rules for the tables of later phases: unique rules are per garage, such as `UNIQUE (garage_id, invoice_number)`, and links between tables include `garage_id`, so a job card cannot point to another garage's vehicle.

PostgreSQL Row-Level Security is **not** used. It could be added as a second layer of protection.
