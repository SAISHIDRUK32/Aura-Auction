# AURA-Auction

Auction platform workspace with three distinct parts:

- `frontend/`: the main React + Vite UI. This is the easiest way to run the project locally.
- `server/`: Express + Socket.IO + MongoDB backend.
- `backend/`: Supabase SQL migrations plus advanced fraud/risk/payment/governance modules.

## Quick Start

### Run the app locally

The frontend automatically falls back to demo mode if Supabase is not configured, so you can run it without extra services:

```bash
npm install
npm run demo
```

Or run directly from the frontend folder:

```bash
cd frontend
npm install
npm run dev
```

Demo accounts:

- `demo@aura.com` / `demo123`
- `seller@aura.com` / `seller123`
- `admin@aura.com` / `admin123`

## Optional Backends

### Express server

The Express server is a separate MongoDB-based backend:

```bash
cd server
npm install
npm run dev
```

Required environment variables:

- `MONGODB_URI`
- `JWT_SECRET`
- `CORS_ORIGIN`

### Supabase backend

The frontend can also use Supabase instead of the Express server. See:

- [frontend/README.md](/D:/dsa%20cp/Aura-Auction/frontend/README.md)
- [backend/README.md](/D:/dsa%20cp/Aura-Auction/backend/README.md)

## Current Architecture Notes

- The frontend is the most complete runnable experience today.
- The Express server and the Supabase backend are parallel backend approaches, not a single unified stack.
- Advanced fraud, governance, shipping, payment, and admin modules exist under `backend/dsa/`, but most are not yet wired into the live frontend or Express request flow.
