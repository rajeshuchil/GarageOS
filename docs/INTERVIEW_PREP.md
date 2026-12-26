# Interview Preparation

## Phase 1

**Why a monorepo?**
The website, API and shared code live in one repository. When an API response changes, I update the shared type and both sides in one commit, and TypeScript shows me anything I missed. pnpm workspaces link the packages together.

**Why are Next.js and Express separate?**
Next.js shows pages; Express holds the business rules. One backend can later serve a mobile app or background jobs too. The cost is a second server to run and CORS to configure. For a very small app, Next.js alone could be enough.

**Why FastAPI for AI?**
Python has the best AI libraries, such as Sentence Transformers. As a separate service, AI can be slow or crash without stopping the garage from working. Our readiness check ignores the AI service for this reason.

**Why PostgreSQL?**
Garage data is connected: customers own vehicles, vehicles have job cards, job cards use parts. PostgreSQL gives us relations, constraints and transactions. pgvector lets it store AI embeddings too, so no second database is needed.

**What is an ORM?**
A tool for working with the database from code. With Drizzle I define tables in TypeScript, and wrong column names become compile errors. Drizzle stays close to SQL, so I still need to understand SQL.

**What are migrations?**
Numbered SQL files that change the database structure step by step, like Git history for tables. Everyone runs the same files and gets the same structure. The database remembers which ones have run.

**What does Docker Compose do?**
It starts services described in a file. `pnpm db:up` starts the right PostgreSQL version with pgvector, without installing it on my computer. Data is kept in a volume, so it survives restarts.

**What are health checks?**
Addresses that report whether a service works. _Liveness_ asks "is the process running?" _Readiness_ asks "can it do its job?" If the database is down, our API is alive (200) but not ready (503). Restarting the API would not help, so the two must be separate.

**What is connection pooling?**
Opening a database connection is slow. A pool keeps up to 10 open and lends them to requests. It also stops the app from opening too many connections. We handle the pool's `error` event; otherwise one broken idle connection would crash Node.js.

**What is multi-tenancy?**
Many customers share one application, but each sees only its own data. We plan shared tables with a `garage_id` column, and the server decides the garage from the signed-in user. This is planned; today only the `garages` table exists.

## A bug worth describing

A test showed that setting `CORS_ORIGINS=*` crashed the settings check with only "Invalid URL". The second validation step ran even though the first had failed. I changed it to one safe check, and the error now names the wrong setting. _Lesson: test wrong input, not only correct input._

## Be ready to explain

HTTP status codes, CORS, environment variables, Express middleware order, `Promise.all`, timeouts, primary keys and constraints, transactions, mocked tests compared with integration tests.

## Phase 2: frontend

**What is the Next.js App Router?**
Folders inside `app/` become URLs. A `layout.tsx` wraps all pages below it, so our sidebar stays while pages change. The `(app)` folder groups pages without appearing in the URL.

**Server and client components: what is the difference?**
Server components run on the server and send HTML; they can read cookies. Client components (`'use client'`) also run in the browser, so they can use state and clicks. Our layout reads cookies on the server and passes the values to client components.

**What is hydration, and what breaks it?**
React attaches event handlers to HTML the server already sent. If the browser would render something different, React reports an error. We use a fixed demo date and seeded random data, and let CSS choose the theme icon.

**Tell me about a bug you fixed.**
Saved preferences were lost after a reload. The cookie names were exported from a `'use client'` file, and a server component importing from it does not get the real string. I moved them to a plain module and added a browser test that reloads the page.

**How do you manage state?**
State stays as close as possible to where it is used: filters inside the table. Only state needed across the app, such as which job is open, goes in context. Totals are not stored; they are derived from records.

**Why separate selectors from components?**
`selectors.ts` is plain functions: records in, figures out. I can test them without a browser, and components only display.

**What are semantic design tokens?**
Names for purpose, such as `text-warning`, instead of a colour. Dark mode changes the values in one file.

**Why Shadcn/UI and Radix?**
Radix handles hard behaviour such as focus trapping and `Esc`. Shadcn-style components are code in our project, so we can change them. We still had one gap: Radix returns focus only to its own trigger, so dialogs opened from code remember what had focus.

**How does form validation work?**
A Zod schema states the rules; React Hook Form tracks the fields and shows the messages. Browser validation is for convenience. The server must check again when saving exists.

**How did you make it responsive and accessible?**
Tailwind breakpoints switch the sidebar to a drawer and the table to a list. Controls have labels and visible focus, status has an icon and a word, and browser tests check for sideways scrolling at seven widths.

**Unit tests or browser tests?**
Unit tests (Vitest) check calculations quickly. Browser tests (Playwright) check what a user does, such as searching and reloading, and fail on console errors.

## Phase 3: accounts and tenancy

**Authentication or authorization?**
Authentication proves who you are (email and password). Authorization decides what you may do. A mechanic is authenticated, but not authorized to see invoices.

**How are passwords stored?**
As a salted, deliberately slow hash (scrypt). At sign-in we hash what was typed and compare. A stolen database does not reveal the passwords directly.

**Sessions or JWTs?**
We use a session: the cookie holds a random token and the server looks it up. We can end it at once, for sign-out or a password reset. A JWT is checked without a lookup, but is hard to cancel before it expires.

**Why an HttpOnly cookie, not localStorage?**
Page scripts cannot read an HttpOnly cookie, so an injected script cannot copy it.

**What is CSRF, and CORS?**
The browser attaches cookies automatically, so another website could try to send a request as you: that is CSRF. We use `SameSite=Lax` and check the `Origin` of every change. CORS is the browser rule about which websites may read our API's answers.

**What is middleware?**
A function that runs before the route handler. Ours runs in order: signed in, member of this garage, role allows it.

**What is RBAC?**
Permissions are given to roles, and people get roles. One table in `roles.ts` answers every question, so rules are not scattered through the code.

**How do you stop one garage seeing another?**
The garage ID in the address is checked against the membership table on every request, and every query filters by it. A stranger gets 404, so IDs cannot be probed. Tests with two garages try to cross the line.

**What do foreign keys and transactions do here?**
A foreign key stops a membership pointing at a user or garage that does not exist. A transaction makes "create garage, add owner, save profile" succeed or fail together.

**How do you protect the last owner when two requests arrive together?**
Inside a transaction, `SELECT ... FOR UPDATE` locks the owner rows. The second request waits, then sees there is only one owner and is refused.

**What makes garage creation idempotent?**
The form creates one request ID and the database keeps it unique. A double click or a retry returns the same garage.

**How do invitations expire, and why rate limit?**
The row stores an expiry time that is checked when the link is used. Rate limiting slows password guessing and email flooding.

### A bug worth describing

The team list sent every pending invitation's ID to managers. That ID is the secret in the invitation link, so a manager could have registered as the invited person. I wrote a test that failed, then sent the ID only to owners. _Lesson: check what a response contains, not only who may call it._

## Phase 4: customers and vehicles

| Term                     | In GarageOS                                                                               |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| CRUD, REST               | Create, read, update, archive on `/customers` and `/vehicles` with `POST`, `GET`, `PATCH` |
| One-to-many              | One customer has many vehicles; one vehicle has many readings                             |
| Primary and foreign key  | `vehicles.id` identifies a row; `customer_id` points to its owner                         |
| Composite foreign key    | `(garage_id, customer_id)` cannot point into another garage                               |
| Unique constraint, index | One plate per garage; `(garage_id, created_at)` makes the list fast                       |
| Transaction              | Walk-in customer, vehicle and reading are saved together or not at all                    |
| Soft delete              | `archived_at` hides a record and keeps its history                                        |
| Server pagination        | The database returns 20 rows and a total, not everything                                  |
| Debouncing               | Search waits for a pause in typing                                                        |
| Race condition           | Two people add the same plate; a lock and a unique index allow one                        |
| Cache invalidation       | After saving, the garage's queries are refetched                                          |
| Input normalisation      | `ka-19-ab-1234` is compared as `KA19AB1234`                                               |
| Tenant isolation         | Membership check, then `garage_id` in every query                                         |

**Why is the phone number not unique but the registration is?**
Families and drivers share phones, so the app warns and lets a person decide. Two records for one plate would split a vehicle's history.

**Why not store the current odometer on the vehicle?**
Two places can disagree. Reading the newest valid row is cheap with the right index.

**Why a lock when there is already a unique index?**
The index stops bad data. The lock lets the second request see the first and answer with a helpful message and a link, not a database error.

### A problem worth describing

The generated migration created the composite foreign keys before the unique indexes they point to, which PostgreSQL does not accept. I read the SQL before applying it, reordered it, and tested it on an empty database and on a copy of the Phase 3 schema. _Lesson: review generated SQL._

## Phase 5: job cards

| Term                     | In GarageOS                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------- |
| State machine            | A card moves only along listed arrows: a delivered card cannot go back to In progress |
| Business rule validation | No quality check while "Check battery condition" is still pending                     |
| Transaction, atomic      | Card, tasks, odometer reading, number and history are saved together or not at all    |
| Race condition           | Two people create a card at once; the counter row lock gives 000007 and 000008        |
| Pessimistic locking      | `SELECT ... FOR UPDATE` makes changes to one card queue up                            |
| Optimistic locking, 409  | An edit sends `version: 4`; if the card is at 5 the API refuses with `STALE_JOB`      |
| Deadlock                 | Two transactions each holding what the other wants; avoided by one lock order         |
| Idempotency              | Double-clicking **Create job card** sends one `requestId` twice and makes one card    |
| RBAC                     | Imran may send to quality check but not pass it                                       |
| Snapshot                 | The card keeps "Arjun Shetty" even if the scooter is sold                             |
| Cache invalidation       | After a move, the board, dashboard and history are refetched                          |
| Optimistic UI update     | The dragged card moves at once, and goes back if the server says no                   |
| Server pagination        | The table asks for 20 rows and a total                                                |

**What is a state machine, using one visit?**
Arjun's Activa is `received`. Imran starts `inspection`. It needs approval, so it waits in `awaiting_approval` until the desk records his phone call. Then `in_progress`, `quality_check`, `ready`, `delivered`. Each arrow is listed with who may take it and what must be true.

**Why check the rules on the server if the buttons are already hidden?**
Anyone can send a request without the website. Hiding is convenience; the API decides.

**Optimistic or pessimistic locking?**
Both, for different problems. The row lock lasts milliseconds and stops writes interleaving. The version number covers the minutes a person spends looking at an old screen, where holding a lock is impossible.

**Why is a job number not just `MAX(number) + 1`?**
Two transactions can read the same maximum. Updating one counter row makes the second wait.

**Why copy the customer's name onto the card when there is a `customer_id`?**
The id says which record; the copy says what was true that day.

**How does a mechanic's access end after reassignment?**
Every read and change compares `mechanic_id` with the signed-in user. After reassignment the card is 404 for them.

### A bug worth describing

Saving findings and then pressing the next button was refused as "someone else changed this job card", although only one person was working. The screen still held the old version until the refetch finished. A browser test found it. The fix puts the card returned by the save straight into the cache. _Lesson: after a write, use the server's answer._
