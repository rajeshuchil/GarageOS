# Sign-in, Garages and Permissions

Implemented in Phase 3. **Authentication** answers "who are you?". **Authorization** answers "what may you do, and in which garage?".

## The parts

| Part                                                           | Does                                                                                           |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [Better Auth](https://www.better-auth.com) 1.7, inside Express | Accounts, password hashing, sessions, reset links, invitations. The only authentication system |
| Next.js                                                        | Forms. Forwards `/api/*` to Express, so the browser talks to one address                       |
| `packages/shared/src/roles.ts`                                 | The single list of which role may do what                                                      |
| `apps/api/src/middleware/access.ts`                            | Checks the session, the garage membership and the permission                                   |

## Signing in

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js :3000
  participant A as Express :4000
  participant D as PostgreSQL
  B->>N: POST /api/auth/sign-in/email
  N->>A: forwards the request
  A->>D: find the account, compare the password hash
  A->>D: insert a session row (lasts 7 days)
  A-->>B: Set-Cookie (HttpOnly, SameSite=Lax)
  B->>N: GET /dashboard (cookie attached)
  N->>A: GET /api/v1/me (same cookie)
  A-->>N: user, garages and roles
  N-->>B: the page
```

- **Passwords** are hashed with scrypt by Better Auth. The password itself is never stored or logged. 8 to 128 characters.
- **Sessions** are rows in the database. The cookie holds only a signed random token, which page scripts cannot read. Nothing is kept in `localStorage` for signing in.
- A session ends seven days after signing in. Signing out, or resetting the password, deletes it on the server.

## Keeping garages apart

Every garage request names the garage in its address, for example `/api/v1/garages/<id>/team`. The ID is only a request. `requireGarage` accepts it after finding a membership row for this user and garage. Otherwise it answers **404**, the same as for a garage that does not exist. All queries then filter by that checked ID.

```mermaid
flowchart LR
  R[Request] --> U{Signed in?}
  U -- no --> E1[401]
  U -- yes --> M{Member of this garage?}
  M -- no --> E2[404]
  M -- yes --> P{Role allows it?}
  P -- no --> E3[403]
  P -- yes --> Q[Query filtered by garage_id]
```

The website also hides what a role cannot use, but that is convenience only. The API decides.

## Roles

| Permission                                                            | Owner | Manager | Mechanic |
| --------------------------------------------------------------------- | ----- | ------- | -------- |
| Dashboard, see garage details                                         | yes   | yes     | yes      |
| See the team                                                          | yes   | yes     | no       |
| Invite, change roles, remove, see activity                            | yes   | no      | no       |
| Change garage details                                                 | yes   | no      | no       |
| Customers, their contact details, vehicles, odometer readings, search | yes   | yes     | no       |
| Create, assign, approve, cancel and deliver job cards                 | yes   | yes     | no       |
| Work on assigned jobs: findings, tasks, notes, workshop moves         | yes   | yes     | yes      |
| Estimates, inventory, money, reports (later phases)                   | yes   | yes     | no       |

A garage always keeps at least one owner, also when two owners act at the same moment (the owner rows are locked). Invitations offer manager or mechanic only; an owner can promote a member afterwards.

## Invitations

1. The owner enters an email and role. The link lasts 48 hours.
2. The person opens `/invite/<id>`, then creates an account or signs in **with that email address**.
3. Accepting adds the membership. The link cannot be used twice.
4. Removing or demoting someone also cancels pending invitations they sent or that are addressed to them.

The invitation ID is the secret in the link. It is sent only to owners, and hidden in request logs.

## Forgotten password

"Forgot password?" creates a link that works for one hour. The answer is the same whether or not the account exists. Using it signs the account out everywhere.

## Email in development

**No real email is sent.** Messages are held in the API's memory and shown at <http://localhost:3000/dev/emails>. They disappear when the API restarts. The preview exists only when `NODE_ENV` is not `production` and the API listens on this computer only. Production needs an email provider; until one is added, reset and invitation links are not delivered there.

## Protection against common attacks

| Risk                                           | Protection                                                                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| Another website acting with your cookie (CSRF) | `SameSite=Lax` cookie, and every changing request must come from a trusted `Origin`   |
| Another website reading answers (CORS)         | Only `CORS_ORIGINS` are allowed, with credentials                                     |
| Guessing passwords                             | Rate limits, for example 10 sign-ins and 5 sign-ups a minute                          |
| Secrets in logs                                | Cookies and tokens are not logged; IDs in invitation and reset addresses are replaced |
| Skipping our checks through the library        | Better Auth's own `/api/auth/organization/*` routes are blocked                       |
| Open redirect after sign-in                    | Only an invitation ID is accepted from the address bar                                |

## Settings

| Variable             | Meaning                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET` | Signs cookies, at least 32 characters. Created by `pnpm setup:secrets` in `~/.config/garageos/secrets.env` |
| `BETTER_AUTH_URL`    | The website address; email links start with it                                                             |
| `AUTH_RATE_LIMIT`    | `on` or `off`. Production refuses `off`                                                                    |
| `API_INTERNAL_URL`   | Where Next.js finds the API, if not the default. Read at build time                                        |

## Limitations

- Email addresses are **not required** to be confirmed. Settings offers confirmation.
- Sign-up says when an address is already registered, which reveals that the account exists.
- Behind the Next.js proxy, the API sees one address for everyone, so rate limits are **shared by all visitors**. Before deployment, configure a trusted proxy that passes the real address.
- Rate-limit counts live in memory and reset on restart. Only sign-in routes are limited.
- For invitations handled by Better Auth, the change and its activity record are two separate writes.
- No two-factor sign-in, social login, account deletion or list of signed-in devices.
