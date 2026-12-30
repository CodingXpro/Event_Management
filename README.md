# Event Management Portal

A runnable full-stack event administration practical built with Node.js, TypeScript, Express, PostgreSQL, Prisma, React, and Socket.IO.

## Features

- Username/password login with bcrypt password hashing and JWT authentication.
- One active session per user. A second login invalidates the previous session and sends a Socket.IO `session:revoked` event to the old browser.
- Login rate limiting (10 attempts per 15 minutes), Helmet, CORS, request validation with Zod, and admin authorization.
- Create events with title, description, nested category, multiple photo URLs, publish date/time, and IANA timezone.
- Public event listing only returns events whose UTC publishing instant has arrived and which are not soft-deleted.
- Admin filters: all, published, scheduled/waiting; admin sees creator, category, media, and event data.
- Soft delete, restore from trash, and permanent delete after in-app modal confirmation.
- Unlimited nested category hierarchy (self-referencing relational table).
- Responsive React admin UI.

## Requirement check

| Requirement | Status | Implementation |
|---|---|---|
| Username/password login | Complete | `POST /api/auth/login`; bcrypt password hashes and JWT sessions |
| Create events with category, multiple photos, and scheduled publish time | Complete | Admin `POST /api/events`; photo URLs and IANA timezone are validated |
| Hide events until publish time | Complete | Public listing filters against the current UTC instant |
| Delete temporarily or permanently | Complete | Admin soft delete, trash restore, and confirmed permanent delete |
| List events using the viewer's timezone | Complete | Public endpoint accepts an IANA `timezone` query parameter; admin UI displays browser-local time |
| Admin event view and publish filters | Complete | Admin sees creator, category, photo previews, and all/published/waiting filters |
| Nested categories | Complete | Admin category page supports creating children under any existing category |
| Input validation, rate limiting, and single active login | Complete | Zod, login rate limiter, database-backed sessions, and Socket.IO revocation |
| Responsive UI with separated components | Complete | Login, category management, event form, and event cards are standalone components |

Event photos are stored as validated URLs, not uploaded files. See the photo storage note below.

## Requirements

- Node.js 20 or later (Node 22 LTS recommended)
- npm 10 or later
- PostgreSQL 16+ installed and running locally

## Run locally

### 1. Install and configure PostgreSQL

Install PostgreSQL 16 or later and make sure its service is running. Using the `psql` command-line client connected as the PostgreSQL administrator, create the application login and database:

```bash
psql -U postgres
```

At the `psql` prompt:

```sql
CREATE USER event_user WITH PASSWORD 'event_password';
CREATE DATABASE event_portal OWNER event_user;
\q
```

The default connection URL in `server/.env.example` matches these values. If you use different credentials or a non-default port, update `DATABASE_URL` in `server/.env`.

### 2. Configure and start the API

```bash
cd server
cp .env.example .env
```

Set `JWT_SECRET` in `server/.env` to a random secret of at least 32 characters. Then run:

```bash
npm install
npm run db:generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

API: `http://localhost:4000`
Health check: `http://localhost:4000/health`

Seeded administrator:

- Username: `admin`
- Password: `Admin@12345`

Change this demo password before using the application outside local evaluation. The seed script only creates the user if it does not already exist; change the password through a database update or implement an admin password-management flow before production use.

### 3. Start the React admin UI

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` and sign in using the seeded administrator account.

To use a different API URL, create `client/.env` with:

```env
VITE_API_URL=http://localhost:4000/api
```

From the project root in Windows PowerShell, use `Copy-Item .\server\.env.example .\server\.env` to copy the server environment template. Run the frontend and backend commands in separate terminals.

The project includes the Prisma schema, PostgreSQL migration, and seed script as the database deliverable. Running the migration and seed commands creates a fresh runnable database; no live database dump is included.

## API reference

All admin endpoints require `Authorization: Bearer <token>` except login and the public event list.

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Login; replaces any previous active session |
| POST | `/api/auth/logout` | Authenticated | Logout current session |
| GET | `/api/auth/me` | Authenticated | Current user |
| GET | `/api/categories` | Authenticated | Nested category tree |
| POST | `/api/categories` | Admin | Create category or child category |
| POST | `/api/events` | Admin | Create event and media records |
| GET | `/api/events/public?timezone=Asia/Kolkata` | Public | List published events, localized display field |
| GET | `/api/events/admin?status=ALL` | Admin | All active events |
| GET | `/api/events/admin?status=PUBLISHED` | Admin | Events whose publish instant has passed |
| GET | `/api/events/admin?status=SCHEDULED` | Admin | Events waiting for publish time |
| GET | `/api/events/admin/trash` | Admin | Soft-deleted events |
| DELETE | `/api/events/:id?mode=soft` | Admin | Move event to trash |
| DELETE | `/api/events/:id?mode=permanent` | Admin | Permanently delete event and media rows |
| PATCH | `/api/events/:id/restore` | Admin | Restore soft-deleted event |

### Login request

```json
{ "username": "admin", "password": "Admin@12345" }
```

### Create event request

`publishAt` must be an ISO-8601 timestamp with an explicit offset (the UI converts the selected local date/time to an ISO UTC instant). `timezone` must be a valid IANA timezone such as `Asia/Kolkata` or `America/Los_Angeles`.

```json
{
  "title": "Node.js Community Meetup",
  "description": "A meetup for backend engineers to discuss Node.js.",
  "categoryId": "<category-uuid>",
  "publishAt": "2027-01-15T12:30:00.000Z",
  "timezone": "Asia/Kolkata",
  "photos": [
    { "url": "https://images.example.com/event-1.jpg", "altText": "Meetup venue" },
    { "url": "https://images.example.com/event-2.jpg" }
  ]
}
```

### Public list response behavior

The API compares `publishAt` to the current UTC instant in the database query. It returns only `deletedAt = null` events with `publishAt <= now`. `publishAt` remains an ISO UTC timestamp; `publishAtLocal` is formatted for the requested timezone. Clients should use the UTC instant for sorting/computation and the localized field for display.

### Single-session / real-time behavior

- Every login creates a random session ID (`jti`) and replaces the user's existing session row.
- The server emits `session:revoked` to the user's Socket.IO room before the new browser finishes logging in.
- The previous browser clears its local token and returns to the login screen.
- Even if a browser misses the socket event, API authentication checks the session row on every request, so the old token is rejected.
- Socket.IO connects with the user's ID and JWT and verifies the token before joining the room.

## Timezone note

A datetime such as `2027-01-15 18:00` has no universal meaning without a timezone. The browser UI detects the browser's IANA timezone and sends it with the event. It converts the selected local datetime into an ISO-8601 UTC instant before calling the API. The database stores the instant as `TIMESTAMPTZ`. Publishing decisions are based on the instant, not on server timezone or browser timezone. The public endpoint accepts a `timezone` query parameter and returns a formatted `publishAtLocal` value for that timezone. This avoids daylight-saving and server-local-time ambiguity.

## Photo storage note

For this practical, event media records store externally hosted image URLs. This keeps the project runnable without requiring cloud credentials. For a production deployment, replace URL entry with authenticated multipart uploads to S3 or another object store; store the resulting object URL/key in `EventMedia`.

## Useful commands

```bash
# API
cd server && npm run build

# Frontend production build
cd client && npm run build

# Server lint
cd server && npm run lint

# Prisma Studio (inspect database)
cd server && npx prisma studio

# Check PostgreSQL connection (optional)
psql "postgresql://event_user:event_password@localhost:5432/event_portal" -c "SELECT 1;"
```

## Production hardening before deployment

This is a practical-ready starter, not a fully audited production service. Before public deployment: use HTTPS, rotate the seeded admin password, move secrets to a secret manager, add refresh-token/device management if required, use S3 presigned uploads, add audit logs, configure structured logging/monitoring, add automated tests and CI, and review retention/backups. Consider using a Redis-backed Socket.IO adapter if the API is horizontally scaled.

## Postman collection

Import `docs/event-portal.postman_collection.json` into Postman. Run **Login** first; its test script stores the JWT token in the collection variable. Create a category before running **Create event**. The collection stores the returned category/event IDs for subsequent requests.
