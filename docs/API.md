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

## Customers and vehicles

All paths start with `/api/v1/garages/:garageId`. Owner and manager only, except `/search` (below). Mechanics get 403, non-members 404.

| Method and path                               | Does                                                                                                                    |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET /customers`                              | Page of customers. `q`, `status=active\|archived`, `sort=createdAt\|name`, `direction`, `page`, `pageSize` (at most 50) |
| `POST /customers`                             | Create. 201, or 200 when the same `requestId` is sent again                                                             |
| `GET /customers/duplicates?phone=`            | Customers who already have this number; `excludeId` optional                                                            |
| `GET`, `PATCH /customers/:id`                 | Read, or change only the fields sent                                                                                    |
| `GET /customers/:id/vehicles`                 | Their vehicles, archived ones last                                                                                      |
| `GET /vehicles`                               | Page of vehicles. As above plus `manufacturer`, `vehicleType`, `fuelType`; `sort=createdAt\|registration\|model`        |
| `POST /vehicles`                              | Register with `customerId`, **or** a new `customer` object; optional `odometerKm`. One transaction                      |
| `GET`, `PATCH /vehicles/:id`                  | Read, or change (including the customer)                                                                                |
| `POST /customers/:id/archive`, `/restore`     | Same for `/vehicles/:id/...`                                                                                            |
| `GET`, `POST /vehicles/:id/odometer`          | History; add `{ readingKm, readOn?, notes? }`                                                                           |
| `POST /vehicles/:id/odometer/:readingId/void` | Mark wrong. Body `{ reason }`                                                                                           |
| `GET /records-summary`                        | Active totals and the 5 newest of each                                                                                  |

Conflicts (409): `DUPLICATE_PHONE` (`details.customers`; send `allowSharedPhone: true` to go ahead), `DUPLICATE_REGISTRATION` (`details.vehicleId`, `details.archived`), `HAS_ACTIVE_VEHICLES`, `CUSTOMER_ARCHIVED`, `ARCHIVED`, `ODOMETER_DECREASING`, `ODOMETER_OUT_OF_ORDER`. A future reading date is 400 `FUTURE_DATE`.

The request log leaves out query strings, so searched phone numbers are not logged.

## Job cards

All paths start with `/api/v1/garages/:garageId`. A mechanic sees and changes only jobs assigned to them; any other job is 404, and customer details are `null`.

| Method and path                      | Who       | Does                                                                                                                                               |
| ------------------------------------ | --------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /job-cards`                     | everyone  | Page. `q`, `status=active\|closed\|all\|<status>`, `priority`, `mechanic`, `from`, `to`, `overdue`, `vehicleId`, `customerId`, `sort`, `direction` |
| `GET /job-cards/board`               | everyone  | Six open stages, up to 20 cards each, with totals                                                                                                  |
| `GET /job-cards/summary`             | everyone  | Dashboard counts, due next, recently updated                                                                                                       |
| `GET /job-cards/mechanics`           | office    | Who can be assigned                                                                                                                                |
| `POST /job-cards`                    | office    | Create. 201, or 200 when the same `requestId` is sent again                                                                                        |
| `GET /job-cards/:id`                 | everyone  | Card with tasks, history and `may` (what you can do)                                                                                               |
| `PATCH /job-cards/:id`               | see below | `version` plus changed fields. Mechanics: `findings` only                                                                                          |
| `POST /job-cards/:id/assign`         | office    | `{ version, mechanicId, reason? }`; `null` unassigns                                                                                               |
| `POST /job-cards/:id/transition`     | everyone  | `{ version, to, reason? }`. Cancelling is `to: "cancelled"`                                                                                        |
| `POST /job-cards/:id/approval`       | office    | `{ version, method, note }`, a manually recorded approval                                                                                          |
| `POST /job-cards/:id/tasks`          | everyone  | `{ title }`                                                                                                                                        |
| `PATCH /job-cards/:id/tasks/:taskId` | everyone  | `{ status, skipReason? }`, only while in progress                                                                                                  |
| `POST /job-cards/:id/notes`          | everyone  | `{ text }`                                                                                                                                         |
| `GET /search?q=`                     | everyone  | Jobs; customers and vehicles only for the office                                                                                                   |

"Office" means owner or manager. Every change answers with the whole card.

Conflicts (409): `STALE_JOB` (`details.version`), `BLOCKED`, `INVALID_TRANSITION`, `WRONG_STAGE`, `JOB_CLOSED`, `ACTIVE_JOB_EXISTS` (`details.jobId`, `details.number`), `VEHICLE_MOVED`, `ARCHIVED`, `TOO_MANY_TASKS`, `HAS_ACTIVE_JOB` (when archiving a vehicle). 400: `REASON_REQUIRED`, `PAST_DELIVERY`.

## Better Auth endpoints used by the website

`POST /api/auth/sign-up/email`, `sign-in/email`, `sign-out`, `request-password-reset`, `reset-password`, `change-password`, `update-user`, `send-verification-email`.

## Status codes

400 invalid input · 401 not signed in · 403 role or origin not allowed · 404 not found **or not your garage** · 409 conflict (for example `LAST_OWNER`) · 429 too many attempts · 503 not ready.
