# CELESTIAL CUISINE

Full-stack luxury restaurant & artisan café web platform built with **React 19**, **Vite**, **Tailwind CSS v4**, **Express**, **WebSockets**, **PostgreSQL (Drizzle ORM)**, and **Firebase Authentication**.

---

## Key Features

- **Customer Storefront (`/`, `/menu`, `/about`, `/gallery`, `/reservations`, `/contact`, `/track`)**:
  - Dynamic multi-template theming, custom branding, drag-and-drop homepage sections, and responsive layouts.
  - Live menu search, dietary filters (Veg / Non-Veg), persistent shopping cart drawer, Razorpay live/sandbox checkout, and real-time WebSocket order milestone tracking.
  - Online table booking and confirmation lookup.
- **QR Table Menu & Ordering (`/menu/:qrCode`)**:
  - Unlimited station QR codes (tables, takeaway, bar counter) with scan analytics and PNG / JPG / PDF / print exports.
  - Orders placed via QR URLs link automatically to the originating station in the Admin Dashboard.
- **Executive Admin Dashboard (`/admin`)**:
  - Protected via Google Sign-In (Firebase Auth) and server-side role/email allowlist verification.
  - Real-time KPIs, revenue analytics, kitchen order workflow, per-QR station order queues, reservations, menu catalog management, customer directory, and the **Website Design Studio** (5 templates, live Desktop/Tablet/Mobile preview, branding/content/layout editors, media manager, drafts, and publish workflow).

---

## Project Structure

```text
.
├── public/
│   └── 404.html                  # SPA fallback for static / GitHub Pages hosting
├── src/
│   ├── assets/images/            # Curated restaurant photography
│   ├── components/               # Navbar, Footer, CartDrawer, QR & Design Studio modules
│   ├── context/                  # Cart state provider
│   ├── db/                       # Drizzle schema, connection pool, seed & query layer
│   ├── hooks/                    # Real-time WebSocket client hook
│   ├── lib/                      # Theme tokens, presets, Firebase clients, QR PDF/image export
│   ├── middleware/               # Express Firebase ID token & admin authorization middleware
│   └── pages/                    # Customer pages + Admin Console
├── server.ts                     # Express API, WebSocket hub, Vite dev / dist static server
├── vite.config.ts                # Vite + Tailwind v4 + static asset copy plugin
├── firebase-applet-config.json   # Public Firebase web client configuration
└── .env.example                  # Environment variable template (never commit .env)
```

---

## Local Development Setup

1. **Install dependencies** (Node.js **>= 22.0.0** required):
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   ```
   Fill in PostgreSQL credentials (`DATABASE_URL` or `SQL_HOST` / `SQL_USER` / `SQL_PASSWORD` / `SQL_DB_NAME`) and `ADMIN_EMAILS`.

3. **Push database schema**:
   ```bash
   npm run db:push
   ```

4. **Start development server** (runs Express + Vite + WebSockets on port `3000`):
   ```bash
   npm run dev
   ```

---

## Production Build & Full-Stack Deployment

Build the frontend bundle and start the Node.js production server:

```bash
npm run build
NODE_ENV=production npm start
```

The server natively executes `node server.ts` on Node 22+, serves the compiled `dist/` bundle with SPA fallback on all client routes, exposes `/api/health`, and mounts WebSockets on `/ws`.

### Deployment Checklist (Cloud Run / Render / Railway / VPS)
- Set **Build Command**: `npm install && npm run build`
- Set **Start Command**: `NODE_ENV=production npm start`
- Configure environment variables (`DATABASE_URL` or `SQL_*`, `ADMIN_EMAILS`, and `FIREBASE_SERVICE_ACCOUNT_JSON` when hosting outside Google Cloud Run).

### Static / GitHub Pages Frontend Notes
- If deploying a static-only frontend to a GitHub Pages subpath (`https://<user>.github.io/<repo>/`), build with:
  ```bash
  VITE_BASE_PATH=/<repo>/ npm run build
  ```
- `public/404.html` and `index.html` automatically preserve SPA routes across page refreshes. Note that live APIs (`/api/*`), database persistence, admin authentication, and WebSockets require running the Node.js backend (`server.ts`).

---

## Security Practices

- Private credentials (`DATABASE_URL`, `SQL_PASSWORD`, `RAZORPAY_KEY_SECRET`, `FIREBASE_SERVICE_ACCOUNT_JSON`) stay strictly on the server via environment variables; `.env` is excluded by `.gitignore`.
- Every `/api/admin/*` route verifies a Firebase ID token and server-side administrator allowlist.
- All SQL operations use parameterized Drizzle ORM queries, image uploads validate binary magic bytes, and SVG uploads are sanitized against executable scripts.
