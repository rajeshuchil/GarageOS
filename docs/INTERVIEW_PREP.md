# Interview Preparation: Phase 1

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
