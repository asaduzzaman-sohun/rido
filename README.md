# Rido — Full-Stack Ride Booking Platform (Dhaka, Bangladesh)

A production-grade, role-based ride booking platform built with **Next.js (App Router)**, **Express + TypeScript**, **MongoDB (2dsphere geospatial indexing)**, **Socket.IO**, and **MapLibre GL**.

---

## Architecture Overview

```mermaid
flowchart LR
  Web["Next.js Web App (PWA, EN/BN, Dark Mode, MapLibre)"] -->|REST + JWT| API["Express 5 + TypeScript API"]
  Web <-->|Socket.IO rooms| API
  API --> DB[("MongoDB (2dsphere + Partial Unique Indexes)")]
  Web -->|Tiles & Geocoding| OSM["OpenStreetMap / Nominatim / OSRM"]
```

## Key Features

### Rider Experience
- **Interactive Map Booking Studio**: Click-to-drop Pickup & Destination pins, OpenStreetMap Nominatim address autocomplete, live OSRM road route polylines, and one-tap GPS pickup.
- **Geo-based Nearby Drivers**: Live nearby driver count, distance, ETA, and driver markers rendered directly on the booking map via MongoDB `$geoNear`.
- **4 Vehicle Tiers & Promo Codes**: `Bike`, `CNG`, `Car`, and `Premier` pricing in BDT plus promo codes (`DHAKA20`, `RIDO50`, `WELCOME`).
- **Live Active Trip**: 5-step visual progress tracker, 4-digit Pickup OTP badge, floating SOS emergency drawer (999 + SMS/WhatsApp trusted contact), and printable PDF receipts.
- **Saved Places & History**: Save Home/Work locations, filter ride history, export CSV, and leave two-way 1–5 star ratings & reviews.

### Driver Experience
- **Proximity-Sorted Dispatch**: Set GPS or Dhaka hub to receive nearest incoming ride requests first with `distanceKm` & `etaMinutes`.
- **Navigation & Live GPS**: One-tap Google Maps turn-by-turn deep-link to pickup/destination + live GPS coordinate broadcasting.
- **Earnings & Daily Goal**: Daily BDT goal tracker, 7-day / 30-day / lifetime totals (Asia/Dhaka timezone), trend chart, and CSV export.
- **KYC Onboarding**: Submit vehicle, registration plate, driving license, and NID right from registration or pending status page.

### Admin & Operations
- **KYC & Account Moderation**: Approve/verify or reject driver KYC, suspend/block accounts (with active-ride protection), and export users to CSV.
- **Platform Analytics & Audit Log**: 7-KPI overview dashboard, ride volume & revenue charts, and an immutable admin audit trail (`AuditLog`).

### Production Hardening & Public Website
- **Security & Observability**: Fail-fast Zod env validation, strict schema validation, tiered rate limiting, structured Pino logging with `X-Request-Id`, `/api/health`, `/api/ready`, and interactive Swagger UI at `/api/docs`.
- **Auth Security**: Bcrypt hashing, JWT `sessionVersion` invalidation on password change, and 15-minute SHA-256 hashed password reset flow (`/forgot-password`).
- **Public Site & PWA**: 13+ public pages (Home, Services, Pricing, Cities, Safety, Drive with earnings calculator, Features, About, Help Center, Contact, Legal), EN/বাংলা switcher, Dark/Light mode, PWA manifest + service worker, sitemap & JSON-LD SEO.
- **Automated Testing & CI**: 19 Vitest + Supertest + in-memory MongoDB integration tests and GitHub Actions CI (`.github/workflows/ci.yml`).

---

## Quick Start

### 1. Backend API (`rido/backend`)
```bash
cd backend
npm ci
cp .env.example .env
# Edit .env: set MONGODB_URI and a 32+ char JWT_SECRET
npm run seed:demo   # Optional: creates demo admin, rider, drivers & sample rides
npm run dev         # Starts API on http://localhost:5000 (Swagger at /api/docs)
```

Run backend tests & typecheck:
```bash
npm run typecheck
npm test
```

### 2. Frontend Web (`rido/frontend`)
```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev         # Starts web app on http://localhost:3000
```

Run frontend typecheck & production build:
```bash
npm run check
npm run build
```

### Demo Accounts (after `npm run seed:demo`, password: `DemoPass123!`)
| Role | Email | Notes |
|---|---|---|
| Admin | `admin@rido.demo` | Overview KPIs, KYC review, Audit log |
| Rider | `rider@rido.demo` | Sample completed rides + reviews |
| Online Drivers | `driver1@rido.demo`, `driver2@rido.demo` | Verified KYC + Dhaka GPS coordinates |
| Pending Driver | `pending.driver@rido.demo` | Submitted KYC awaiting admin approval |
