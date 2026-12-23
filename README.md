# Daily Ride Admin Panel (Next.js App Router + BFF)

Operations, KYC review, safety desk, and city configuration console for **Daily Ride**, built with **Next.js 15 App Router**, **React 19**, **TypeScript (strict)**, **Tailwind CSS v4**, **TanStack Query v5**, **TanStack Table v8**, and **Leaflet (`ssr: false`)**.

## Why BFF?

- Admin JWTs live strictly inside `httpOnly`, `sameSite=lax` cookies (`secure` in production) — never in `localStorage` or browser JS.
- Browser calls only same-origin `/api/auth/*` and `/api/backend/admin/*` routes (zero CORS issues).
- Hardened proxy validates every path segment, blocks traversal and encoded dots/slashes, restricts upstream calls to `/admin/*`, checks `Origin` on mutations, propagates `X-Request-Id`, sets `Cache-Control: no-store`, and clears cookies on `401`.

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Copy environment template:

```bash
cp .env.example .env.local
```

3. Set `BACKEND_API_BASE_URL` (server-only, **never** prefixed with `NEXT_PUBLIC_`):

```bash
BACKEND_API_BASE_URL=https://dailyride-backend.onrender.com/api/v1
BACKEND_TIMEOUT_MS=15000
NEXT_PUBLIC_APP_ENV=staging
```

4. Run development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Quality Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Implemented Modules (40 Verified `/admin/*` Endpoints)

- **Auth & Security:** Login, forced password change (`mustChangePassword`), token rotation, logout, session metadata endpoint.
- **Overview (`/`):** Live KPI cards computed from real endpoint totals (Pending Drivers, Pending Vehicles, Active Rides, Open Support Tickets, Active SOS Alerts, Settlement Exceptions in latest 100 bookings).
- **Drivers KYC (`/drivers`) & Vehicles (`/vehicles`):** Status queues, document signed URL previews, approve/reject modals with reason codes & verified seat capacity (`BIKE` max 1).
- **Rides (`/rides`) & Bookings (`/bookings`):** Filterable lookup tables, detail drawers, fare snapshots, settlement exception badges.
- **Reviews (`/reviews`):** Moderate review by ID (`visible` / `hidden`) with `409 CONFLICT` handling.
- **Support Desk (`/support`):** Split-view ticket queue, "Assign to me" + manual admin ID assignment, valid status transitions, conversation replies.
- **SOS Desk (`/sos`):** 15s polling, Leaflet map pin (`ssr: false`), escalate & resolve dialogs.
- **Cities (`/cities`) & Service Areas (`/service-areas`):** City CRUD/status, GeoJSON Polygon/MultiPolygon drafts with `.geojson` upload & live map preview, activate/retire lifecycle.
- **City Config (`/city-config`) & Global Booking Settings (`/settings`):** Versioned config with optimistic concurrency (`expectedVersion`), INR↔paise conversion, basis-point labels, mandatory audit reasons.
- **Coming Soon Placeholders:** Payouts, Reconciliation, CSV Exports, Broadcast Notifications (pending backend APIs).

## Deployment (Vercel / Render)

- Configure `BACKEND_API_BASE_URL`, `BACKEND_TIMEOUT_MS`, and `NEXT_PUBLIC_APP_ENV` in project environment settings.
- Deploy with `npm run build` and `npm run start`.
- `NODE_ENV=production` automatically enables `Secure` cookies over HTTPS.
