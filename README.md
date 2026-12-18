# 🥐 Crumb & Co. Bakery

A bakery business app as a **pnpm + Turborepo monorepo**: a customer-facing **Expo** mobile app and a **Next.js** website with a staff admin dashboard. Runs entirely on mock data today, with a shared domain package so a real backend can slot in later.

## Structure

```
bakery/
├── apps/
│   ├── web/       Next.js 16 (App Router, Tailwind 4) — website + admin dashboard
│   └── mobile/    Expo SDK 58 + expo-router — customer app (iOS / Android / web)
└── packages/
    └── shared/    @bakery/shared — domain types, menu catalog, pricing, pickup slots, mock orders
```

## Features

- **Menu catalog** — categorized bakery menu with search, sold-out states and per-product detail (mobile)
- **Online ordering + pickup** — cart, pickup time slots, checkout form, order confirmation and status timeline
- **Admin dashboard** (web `/admin`) — live stats, order status management, product availability and price editing
- **Loyalty / accounts** — mock sign-in, points per $1, tier progress and order history

All state is client-side (zustand + localStorage on web, React context on mobile), seeded from `packages/shared`.

## Requirements

- Node.js 20+
- pnpm (this repo is pinned to `pnpm@12.29.0` via Corepack)

If `pnpm` is not installed: `corepack enable pnpm` (or use `corepack pnpm …` directly).

## Getting started

```bash
pnpm install

# both apps in parallel
pnpm dev

# or individually
pnpm dev:web      # Next.js on http://localhost:3000
pnpm dev:mobile   # Expo dev server (press w for web, a for Android, i for iOS)
```

## Scripts

| Command          | What it does                          |
| ---------------- | ------------------------------------- |
| `pnpm dev`       | Run every app in dev mode (Turbo)      |
| `pnpm dev:web`   | Only the Next.js app                  |
| `pnpm dev:mobile`| Only the Expo app                     |
| `pnpm build`     | Production builds                     |
| `pnpm lint`      | Lint every package                    |
| `pnpm typecheck` | Typecheck every package               |

## Demo sign-ins

- **Customer** (web `/account`, mobile Account tab): `maya@example.com` (or tap the demo button) — Maya Chen, 120 points
- **Staff** (web `/admin`): `staff@crumb.co` with any password (or tap into the demo gate)

## Notes for production

- Replace the mock stores with a real API/database (the shared types in `packages/shared` are the contract).
- Swap the demo auth gates for real authentication.
- Add payment processing at checkout (currently "pay at pickup").
- Point the mobile app at the deployed API and configure EAS for store builds.
