# Rido API

Express and TypeScript API for rider bookings, driver dispatch and admin oversight. MongoDB stores accounts and ride history. Socket.IO tells connected clients when to refetch authorized records. All amounts are in Bangladeshi taka.

## Local setup

Use Node.js 24 LTS or a compatible newer runtime, npm and a running MongoDB deployment. From this directory run `npm ci`. Copy `.env.example` to `.env` on first setup. Set `MONGODB_URI`, a cryptographically random `JWT_SECRET` of at least 32 characters, and `FRONTEND_ORIGIN` to the frontend's origin. Multiple allowed origins may be comma-separated. The default port is 5000.

Run `npm run dev` for hot reload, or `npm run build` and `npm start` for compiled JavaScript. Run `npm test` for the Vitest + Supertest suite (uses an in-memory MongoDB instance) and `npm run typecheck` for type checking. The API validates environment variables at startup, connects to MongoDB, and creates the indexes that enforce active-ride uniqueness before listening. Use `GET /api/health` (liveness), `GET /api/ready` (database readiness), and `GET /api/docs` (Swagger UI / OpenAPI spec at `/api/openapi.json`) after startup.

## Accounts and authentication

Riders become active at registration. Drivers require admin approval before going online. To create an administrator, set `ADMIN_EMAIL`, `ADMIN_PASSWORD` and optional `ADMIN_NAME` locally, then run `npm run seed:admin`. Supply demo credentials separately to intended testers. Sign-in returns a seven-day token. Use `Authorization: Bearer <token>` for authenticated routes. A successful password change returns a fresh session and invalidates earlier tokens.

## API endpoints

All paths below start at `/api`. Errors are JSON objects with a `message` field. Lists use one-based pagination with ten rows per page.

| Method and path                          | Purpose                                                                                |
| ---------------------------------------- | -------------------------------------------------------------------------------------- |
| POST /auth/register, /auth/login         | Register a rider or driver, or sign in                                                 |
| GET /me, PATCH /me                       | Read own status or update name, phone, vehicle and emergency contact                   |
| PATCH /me/password                       | Change password with currentPassword and newPassword                                   |
| PATCH /me/availability                   | Toggle an approved driver's online flag                                                |
| PATCH /me/location                       | Update an active driver's GPS coordinates for geo-based matching                       |
| GET /users/:id/reviews                   | Paginated ratings and reviews received by a user                                       |
| POST /rides/estimate, POST /rides        | Estimate or book with pickup, destination, paymentMethod and optional coordinate pairs |
| GET /rides/nearby-drivers                | Find nearby online available drivers sorted by distance with ETA                       |
| GET /rides, /rides/active, /rides/:id    | List, resume or inspect rides visible to the account                                   |
| GET /rides/incoming                      | List open offers for an online driver (sorted nearest-first when GPS is set)           |
| PATCH /rides/:id/status                  | Accept, reject, advance or cancel with a status value                                  |
| PATCH /rides/:id/location                | Assigned driver publishes lng and lat during an active ride                            |
| POST /rides/:id/rating                   | Submit a 1-5 star rating and optional comment on a completed ride                      |
| GET /earnings                            | Daily, trailing seven-day and trailing 30-day gross earnings plus dated totals         |
| GET /admin/users, PATCH /admin/users/:id | Search by q, role and status, or update account status                                 |
| GET /admin/analytics                     | Ride count, gross completed fares, online driver count and daily series                |

Ride listing supports page, search (place names), from, to, minFare, maxFare and status. Admins can additionally filter by rider or driver ID. Ride details include chronological status timestamps.

## Booking rules

A rider can hold one active booking. Online, approved drivers can accept one active ride. A rejected offer stays available to other drivers. When no driver is available, a request stays open until accepted or cancelled. Riders can cancel a requested ride. The assigned driver can cancel an accepted ride before pickup. Normal progression is requested → accepted → picked_up → in_transit → completed. Unique partial indexes and conditional writes protect concurrent acceptance and booking.

Address-only trips use a flat city fare of BDT 150. With both coordinate pairs supplied in [longitude, latitude] order, the estimate uses a BDT 65 base and BDT 18/km, applying a 1.25 distance allowance to great-circle distance. The quote is locked on booking. The payment method records the rider's choice. Earnings represent gross completed fares. Reporting uses Asia/Dhaka calendar days.

Connect Socket.IO to the server origin using `auth: {token}`. The `rides:changed` event tells subscribers to refresh the appropriate authenticated endpoints. Refetch active state on reconnect.

## Postman walkthrough

Import `Rido.postman_collection.json`. On a dedicated test database, seed the admin and enter the admin credentials plus fresh rider and driver emails and a test password in the collection variables. Run in the listed order to create accounts, approve a driver, book and complete a ride, inspect history and earnings, then cancel a second request. Login and booking requests capture tokens and IDs for later requests. These requests create persistent test records.
