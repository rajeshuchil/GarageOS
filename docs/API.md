# API

Express, on port 4000. The browser reaches it through the website: `http://localhost:3000/api/...`.

## Format

```json
{ "success": true, "data": {}, "requestId": "..." }
{ "success": false, "error": { "code": "FORBIDDEN", "message": "..." }, "requestId": "..." }
```

The `requestId` matches the server log line. `/api/auth/*` belongs to Better Auth and uses its own format.

Every request other than `GET`, `HEAD` or `OPTIONS` needs a trusted `Origin` header. Request and response shapes are Zod schemas in `packages/shared`.

## Endpoints under `/api/v1`

| Method and path                                 | Who                                  | Does                                                                                       |
| ----------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `GET /health`, `/health/ready`                  | anyone                               | Process running; database answers                                                          |
| `GET /health/services`                          | anyone; signed in when in production | Status of each service                                                                     |
| `GET /me`                                       | signed in                            | User, garages, roles, active garage                                                        |
| `PUT /me/active-garage`                         | member                               | Switch garage. Body `{ garageId }`                                                         |
| `POST /garages`                                 | signed in                            | Create a garage and become owner. Repeating the same `requestId` creates nothing new (200) |
| `GET /garages/:id`                              | member                               | Garage details                                                                             |
| `PATCH /garages/:id`                            | owner                                | Change details                                                                             |
| `GET /garages/:id/team`                         | owner, manager                       | Members and pending invitations                                                            |
| `GET /garages/:id/activity`                     | owner                                | Last 20 changes                                                                            |
| `POST /garages/:id/invitations`                 | owner                                | Body `{ email, role }`                                                                     |
| `DELETE /garages/:id/invitations/:invitationId` | owner                                | Cancel                                                                                     |
| `PATCH /garages/:id/members/:memberId`          | owner                                | Body `{ role }`                                                                            |
| `DELETE /garages/:id/members/:memberId`         | owner                                | Remove                                                                                     |
| `GET /invitations/:invitationId`                | anyone holding the link              | Garage name, email, role, state                                                            |
| `POST /invitations/:invitationId/accept`        | the invited account                  | Join                                                                                       |
| `GET /dev/emails`                               | this computer, development only      | Preview of unsent emails                                                                   |

## Better Auth endpoints used by the website

`POST /api/auth/sign-up/email`, `sign-in/email`, `sign-out`, `request-password-reset`, `reset-password`, `change-password`, `update-user`, `send-verification-email`.

## Status codes

400 invalid input · 401 not signed in · 403 role or origin not allowed · 404 not found **or not your garage** · 409 conflict (for example `LAST_OWNER`) · 429 too many attempts · 503 not ready.
