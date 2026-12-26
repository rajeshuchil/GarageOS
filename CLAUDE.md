# CLAUDE.md: GarageOS

Persistent instructions for every Claude Code session in this repository.

- **Part A: Permanent rules** always apply.
- **Part B: Product plan** describes *planned* work. It is not authorization to build it. Implement only the phase the owner explicitly requests.

## Non-negotiables

1. **Never push or publish to any remote.** All commits stay local; the owner reviews and pushes manually (§2).
2. **Implement only the explicitly requested phase**, then stop. Never start the next phase automatically.
3. **Never commit or expose secrets** or real customer data (§3).
4. **Never activate paid services or incur charges** without explicit permission (§4).
5. **Never claim something works or passes without running it** (§7).
6. **Enforce garage-level tenant isolation on the server**, in every query and endpoint.

---

# Part A: Permanent Rules

## 1. Project Context

GarageOS is a full-stack, AI-assisted, multi-tenant SaaS application for automobile garages, motorcycle workshops and vehicle service centres, initially targeting India. It helps owners manage daily operations, customers, vehicles, repairs, spare parts, inventory, invoices, payments and service reminders.

**Objectives**
- Build a genuinely useful, commercially viable product.
- Serve as a strong portfolio project for entry-level software, full-stack, applied AI and AI full-stack roles.
- Teach the developer practical software engineering, so they can independently explain the entire application in interviews.

**Developer:** a recent engineering graduate using Ubuntu. Keep the application understandable, maintainable, affordable and suitable for entry-level experience.

## 2. Git and GitHub Rules (STRICTLY MANDATORY)

Do not modify or weaken these rules without explicit permission from the repository owner.

### Remote operations: prohibited

- NEVER push commits to GitHub or any other remote.
- NEVER execute `git push` or `git push --force`, in any form.
- NEVER publish branches or create remote repositories.
- NEVER create or merge remote pull requests.
- NEVER use GitHub CLI, GitHub API, MCP tools, scripts, hooks, aliases or any other mechanism to publish remotely.
- NEVER configure automatic pushing.
- NEVER modify Git remotes without explicit permission.
- NEVER rewrite existing commit history without explicit approval.
- NEVER perform destructive Git operations without explicit approval.
- NEVER bypass existing Git permission restrictions.

**ALL COMMITS MUST REMAIN LOCAL.** The owner personally reviews and pushes from their own authenticated GitHub account. Even after successfully completing a phase, stop after creating local commits.

### Local commits: permitted

Local commits are authorized during explicitly authorized implementation phases.

- Commit after each logically independent unit of work; do not combine a whole phase into one unnecessarily large commit.
- A phase may naturally produce about 3–5 commits. This is not a quota; never manufacture commits to raise the count.
- Never create empty commits, fabricate dates or backdate commits. Preserve genuine development history.
- Stage only files belonging to the current task; never include unrelated user changes.
- Review staged changes, including for accidental secrets, before every commit.

### Commit messages

Use Conventional Commits with concise, specific, professional messages.

| Type | Use for | Type | Use for |
|---|---|---|---|
| `feat` | new functionality | `chore` | configuration, maintenance |
| `fix` | bug corrections | `perf` | performance improvements |
| `refactor` | internal improvements | `ci` | continuous integration |
| `test` | automated tests | `style` | formatting-only changes |
| `docs` | documentation | | |

```text
feat: implement garage workspace registration
feat: add transactional inventory deductions
feat: implement supplier invoice extraction
test: verify concurrent inventory updates
fix: prevent duplicate service reminders
docs: document authentication workflow
```

### Identity

- Preserve the author and committer identity configured by the owner.
- Never change `git user.name` or `git user.email`, or override identity through flags or environment variables.
- Never add Claude co-author trailers, AI attribution signatures or Claude session links to commit messages.
- Never impersonate another developer.
- If Git identity is missing or incorrect, inform the owner instead of fixing it.

### End-of-phase Git report

Report the current branch, local commits created (hashes and messages), files changed, remaining uncommitted changes, relevant test results, and confirmation that no remote push was performed.

## 3. Security and Secrets

**Secrets and data**
- Never commit API keys, passwords, access tokens, private keys, database credentials, real environment variables, private customer data or production database dumps.
- Never expose secrets in logs, documentation or terminal summaries.
- Use placeholders in `.env.example` and maintain appropriate `.gitignore` rules.

**Application security**
- Use secure authentication and session management.
- Enforce server-side authorization and strict multi-tenant isolation.
- Validate all external inputs, plus upload file types, sizes and permissions.
- Implement appropriate rate limiting.
- Never trust client-supplied financial calculations; compute them on the server.
- Prevent duplicate payment processing and verify payment webhook signatures.
- Avoid destructive database migrations without explicit approval.

## 4. AI Usage and Cost Rules

**Cost control**
- Prefer local embedding models and free development resources wherever practical.
- Never call external LLM APIs automatically on page loads, navigation or dashboard refreshes.
- Implement configurable usage limits and token consumption tracking.
- Limit retries and request concurrency.
- Prevent duplicate invoice processing, and cache reusable AI results where appropriate.
- Generate embeddings only for new or modified records.

**Reliability**
- Keep all essential garage operations functional without AI.
- Fall back gracefully when API quotas are exhausted.
- Use mock AI responses and fixtures in automated tests, and clearly distinguish mock from live functionality.

**Data handling**
- Use synthetic or appropriately redacted documents for development.
- Never send sensitive customer information to external providers without appropriate authorization and data-handling safeguards.

**Scope:** AI must solve a meaningful business problem. Never add AI features merely to increase the technology count.

## 5. Approved Technology Stack

| Area | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, Shadcn/UI, TanStack Query, React Hook Form, Zod, Recharts |
| Backend | Node.js, Express.js, TypeScript, REST APIs, Zod, Server-Sent Events; Auth.js or Better Auth (decide during architecture planning) |
| Database | PostgreSQL, Drizzle ORM, pgvector; Neon as a potential hosted database |
| AI / Python | Python, FastAPI, Pydantic, Gemini API, Sentence Transformers (local embeddings) |
| AI techniques | Semantic search, hybrid retrieval, structured LLM outputs, multimodal document processing, evaluation and benchmarking; RAG when justified |
| Background | Redis, BullMQ, scheduled jobs |
| Infrastructure | Docker, Docker Compose, GitHub Actions, S3-compatible object storage, Razorpay, transactional email provider |
| Testing | Vitest, Playwright, Pytest |

- Select stable, compatible versions during implementation.
- Do not introduce unnecessary frameworks, databases, dependencies or infrastructure; explain the purpose of any addition.
- **Avoid:** Kubernetes, Kafka, unnecessary microservices, complicated distributed architectures, advanced machine learning, model training and unnecessary AI frameworks.

## 6. Engineering Standards

### Backend

- Use a clear, modular architecture that separates routing, validation, business logic and database access.
- Keep API response and error formats consistent.
- Use appropriate database indexes and constraints.
- Use transactions for critical business operations and handle concurrent inventory updates correctly.
- Make operations idempotent to prevent duplicate processing.
- Use background workers for suitable asynchronous tasks, with bounded retries and failure handling.
- Use structured logging without confidential information.
- Document important architectural decisions.
- Avoid unnecessary abstraction and premature optimization. Prefer straightforward solutions a junior developer can understand and maintain.

### Frontend and UI/UX

The frontend must feel like a polished, professional commercial SaaS product.

- Maintain a consistent design system with reusable components, professional typography and spacing, and visually appealing dashboards.
- Support desktop, tablet and mobile layouts, accessibility and keyboard navigation.
- Provide useful loading states, understandable error states and helpful empty states.
- Avoid unnecessary gradients, excessive animations, cluttered dashboards and generic AI-generated template looks.
- Use realistic Indian business data, INR currency, kilometres and appropriate date formats.
- Provide realistic, clearly labelled demo data.
- Make primary actions clearly visible, with guided onboarding and contextual instructions. A first-time user must know exactly what to do on any page.
- The developer must be able to understand and operate every page without technical knowledge of the underlying architecture.
- Verify important workflows with browser testing when available.

## 7. Testing and Quality

- Run relevant linting, type checking and tests during every phase.
- Add meaningful automated tests alongside implementation, covering success and failure scenarios.
- Where the relevant functionality exists, test:
  - database operations, authorization boundaries and multi-tenant isolation
  - inventory concurrency and transaction rollback
  - failed background jobs and retries
  - AI output validation and API failures
  - important frontend workflows
- Clearly distinguish automated tests, manual verification, mocked tests and live integration tests.
- Report unresolved problems honestly. Never hide errors or disable meaningful tests to get a passing result.

## 8. Session Workflow

**Before changing anything**
1. Read this file, then `docs/DEVELOPMENT_PROGRESS.md` and relevant architecture documentation, if available.
2. Inspect the repository status.
3. Understand the existing implementation in the affected area.

**While working**
- Preserve completed functionality, reuse existing components and utilities, and avoid unnecessary rewrites.
- Fix regressions introduced during the current phase.

**Before declaring completion**
1. Verify functionality (§7).
2. Update affected documentation (§9).
3. Create local commits and give the Git report (§2).
4. Give the learning explanation (§10).
5. Stop and wait for the owner.

**Token and context efficiency**
- Read only files relevant to the task; avoid repeated full-repository scans.
- Avoid lengthy terminal output, redundant research, unnecessary subagents and duplicated work.
- Reuse existing documentation and previous findings.
- Keep this file concise.
- Never sacrifice correctness, testing or functionality merely to save tokens.

## 9. Documentation

Create and maintain these incrementally during implementation phases, not all upfront:

| File | Purpose |
|---|---|
| `README.md` | Project overview and setup |
| `docs/ARCHITECTURE.md` | System design and key decisions |
| `docs/DATABASE.md` | Schema, constraints, migrations |
| `docs/API.md` | Endpoints and formats |
| `docs/USER_GUIDE.md` | How to use each page |
| `docs/AI_ARCHITECTURE.md` | AI features, costs, evaluation |
| `docs/TESTING.md` | Test strategy and commands |
| `docs/INTERVIEW_PREP.md` | Concepts, questions and answers |
| `docs/DEVELOPMENT_PROGRESS.md` | Handover document for future sessions |

Keep documentation accurate, practical and synchronized with the code. Clearly distinguish implemented from planned features.

## 10. End-of-Phase Learning Explanation

The developer is preparing for Software Engineer, Software Developer, Full-Stack, Backend, AI Engineer, Applied AI Engineer and AI Full-Stack Developer roles, and must understand the complete application.

After every implementation phase, explain in simple English with practical examples. Do not assume knowledge of the business domain or every technical concept. Cover:

1. What was implemented.
2. What problem it solves.
3. Why each major technology was used.
4. Which important files were created or modified.
5. How the frontend communicates with the backend.
6. How information is stored in and retrieved from the database.
7. How the feature works internally, step by step.
8. How to start the required services.
9. Exactly which page to open.
10. Which buttons to click.
11. What sample information to enter.
12. What results to expect.
13. How to manually verify that everything works.
14. What happens if something fails.
15. Five relevant fresher-level interview questions with answers.
16. Important concepts to learn.
17. Limitations or unfinished functionality.

---

# Part B: Product Plan (planned, not yet authorized)

Check `docs/DEVELOPMENT_PROGRESS.md`, once it exists, for what is actually implemented.

## 11. Development Phases

| Phase | Scope |
|---|---|
| 0 | Research, technical planning and architecture |
| 1 | Project foundation and database setup |
| 2 | Frontend design system and dashboard |
| 3 | Authentication and garage workspaces |
| 4 | Customer and vehicle management |
| 5 | Digital job cards and service workflows |
| 6 | Repair estimates and customer approval |
| 7 | Inventory and supplier management |
| 8 | Invoicing, payment recording and analytics |
| 9 | Background processing and notifications |
| 10 | AI invoice extraction |
| 11 | Embeddings, semantic search and AI evaluation |
| 12 | Final testing, optimization, deployment and documentation |

## 12. Core Product Features

Do not implement these simultaneously.

- **Workspace and access:** garage registration and onboarding, multi-tenant workspaces, authentication and authorization, garage owner and mechanic roles
- **Customers and vehicles:** customer management, vehicle registration, vehicle service history
- **Service operations:** digital job cards, mechanic assignment, service status tracking, interactive Kanban boards
- **Customer-facing:** repair estimates, customer approval links, service tracking portal
- **Inventory:** spare parts, supplier management, stock movement history, transactional inventory deductions, low-stock notifications
- **Billing and analytics:** invoice generation, PDF exports, payment recording, partial and outstanding payments, revenue and expense analytics
- **Engagement:** automated service reminders, notifications, activity history
- **Later phase:** subscription management, Razorpay test-mode integration

## 13. AI Features

1. **Supplier Invoice Intelligence**
   - Extract supplier details, invoice numbers, products, quantities, prices and totals from PDFs and images.
   - Validate with Pydantic and verify calculations programmatically.
   - Require human confirmation before any inventory update.
2. **Intelligent Spare Parts Matching**
   - Use exact product identifiers and known aliases first; use local embeddings and pgvector only for ambiguous matches.
   - Account for manufacturer, specifications and compatibility.
   - Require confirmation for uncertain matches.
3. **Semantic Repair History Search**
   - Search historical repairs by meaning, combining keyword retrieval and vector similarity.
   - Support vehicle and date filtering.
   - Enforce garage-level data isolation.
4. **RAG Assistant (later phase)**
   - Ground answers in authorized garage records, with references to the originals.
   - Handle insufficient evidence; never invent historical information.
5. **AI Evaluation**
   - Maintain labelled evaluation datasets.
   - Measure extraction accuracy, matching accuracy, retrieval quality, latency and usage costs.
   - Compare AI methods against simpler deterministic baselines.
