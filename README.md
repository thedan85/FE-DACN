# Aquarium Store — Frontend

Customer-facing storefront and company-facing admin portal for **Aquarium Store**, a headless aquarium e-commerce platform. This is the Next.js frontend; it is served by the Spring Boot backend in the companion repo [`DACN`](https://github.com/thedan85/DACN).

University coursework project (đồ án chuyên ngành).

## Stack

- **Next.js** (App Router) · **React 19** · **TypeScript**
- **Ant Design** · **Zustand** · **Zod** (on the active development branches)
- **Vitest** + Testing Library (unit) · **Playwright** (e2e)

## Project layout

```
app/                App Router routes
  (storefront)/     customer-facing pages
  (auth)/           login / register
  admin/            admin portal (company accounts only)
src/features/       feature modules (auth, cart, orders, products)
src/components/     shared UI (layout, auth, ...)
src/lib/            API client, utilities
src/stores/         shared client-side state
docs/               design tokens, ADRs, verification notes
```

(The `src/` layout lands as the active development branches merge; `main` is the minimal Next.js skeleton.)

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in NEXT_PUBLIC_API_BASE_URL etc.
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The backend must be running (default `http://localhost:8080`, see the DACN repo).

### Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Public origin of the site |
| `NEXT_PUBLIC_API_BASE_URL` | Backend API base, e.g. `http://localhost:8080/api/v1` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Google OAuth Web client ID — must equal the backend `GOOGLE_CLIENT_ID`. Customers only. |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |

Active development branches add `typecheck`, `test` (Vitest), `check:css` and a `check` aggregate script.

## Notes

- The admin portal enforces nothing by itself — the backend enforces permissions (`product:*`, `variant:*`, ...); the UI only reflects them.
- Dev/demo accounts (local only) are documented in the backend repo under `docs/seed-data.md`.
