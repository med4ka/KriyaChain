# KriyaChain

**QR-code–based provenance and ownership tracking for Indonesian wastra (traditional woven textiles).**

Counterfeit and unverifiable-origin goods are a persistent problem in handcrafted textile
markets. KriyaChain gives every wastra/batik piece a **unique QR code** plus a **physical secret
claim code** that together act as a portable certificate of authenticity. Anyone can scan the QR to
view a piece's registered origin and full ownership history; the current owner (or the artisan who
minted it) can formally transfer it to a new owner, permanently appended to that piece's
chain-of-custody history.

> **A note on the name:** despite "Chain," this isn't built on blockchain/distributed-ledger
> technology — there's no Web3 or smart-contract layer here. Ownership history is modeled as an
> append-only ledger table (`transfer_histories`) in a standard PostgreSQL database. The
> chain-of-custody *concept* is blockchain-inspired; the implementation is a conventional relational
> backend. Worth being upfront about, since the name alone might suggest otherwise.

Built as a full-stack learning project (Go + Next.js) that a small artisan workshop can genuinely
use today.

---

## What Actually Works (verified)

| Feature | Status | Details |
|---|---|---|
| **Role-based authentication** | Live, tested | Two roles: `artisan` & `owner`. JWT access token (24h) + refresh token (7d), passwords bcrypt-hashed. Register/login endpoints verified end-to-end. |
| **QR + secret claim code** | Live, verified | Every product gets a UUID QR code and a separate physical claim code (bcrypt-hashed). Claiming requires **both** — not the QR alone. |
| **Owner claim flow** | Live, verified | `PUT /products/claim/:qr_code` — rejects already-claimed pieces (409), wrong claim code (400), and missing auth. Ownership appears in the explorer immediately. |
| **Artisan-initiated transfer** | Live, verified | A transfer to a **registered** owner is accepted instantly (`status: accepted`) and the explorer updates right away; transferring an already-claimed piece returns a clear error. |
| **Invite-token transfer** | Live, verified | Transferring to someone who has no account yet produces a 32-char hex invite token; the recipient registers + accepts in a single step (`accept-with-register`). |
| **Public explorer** | Live, verified | `GET /api/products` and `GET /api/products/history/:qr_code` need no auth — verifiability doesn't require an account. Auto-refreshes when the tab regains focus. |
| **CORS allowlist** | Live, hardened | `ALLOWED_ORIGINS` env (comma-separated). Origins not on the list get **no** CORS headers; blocked attempts are logged. No origin reflection. |
| **JWT fallback warning** | Live | If `JWT_SECRET` is unset, a loud one-time warning is logged — a misconfigured `.env` is visible in the logs, not silent. |
| **Per-IP rate limiting** | Live | Token bucket per client IP (`golang.org/x/time/rate`). |
| **PWA / offline shell** | Live | Service worker caches `/`, `/explorer`, `/admin`; the explorer falls back to the locally saved *Koleksiku* collection when offline. |
| **Automated test suite** | Passing | `go test ./...` green — auth + products integration tests (in-memory SQLite) + `internal/utils` tests. |

---

## Demo Accounts

> Readymade credentials so you can try both roles immediately. These are **development/demo only** —
> the passwords are intentionally simple and must be changed in production.

| Role | Username | Password | What you can do |
|---|---|---|---|
| **Artisan** | `artisan_demo` | `kriya123` | **Budi Santoso.** Register new products, upload photos, edit details, transfer ownership from the admin dashboard. |
| **Owner** | `owner_demo` | `kriya123` | **Rina Wijaya.** Claim a wastra with its QR + claim code, accept/reject incoming transfers, download the authenticity certificate. |

**How to log in:**
- **Artisan:** open `http://localhost:3000/admin/auth`, enter `artisan_demo` / `kriya123`, press *Masuk*.
- **Owner:** open the homepage → *Scan Wastra* (or any claim/invite screen) → pick **Login** on the owner tab, enter `owner_demo` / `kriya123`.

**Pre-loaded demo data** (registered by `artisan_demo`):

| Wastra | QR code | Status | Claim code |
|---|---|---|---|
| Batik Parang Pekalongan | `15e2d1ee-e047-4127-ae38-237576fac6af` | Tersedia | `GBD5WLQN` |
| Tenun Ikat Sumba | `89073502-7e0d-4690-a79f-bce870642607` | **Dimiliki Rina Wijaya** | `5TCV7VDL` |
| Batik Mega Mendung Cirebon | `806a500c-0967-4b76-a52a-1740a26b9b4b` | Tersedia | `CS3AU5RZ` |

Try it: log in as `artisan_demo` → **Transfer** tab → paste
`15e2d1ee-e047-4127-ae38-237576fac6af` + target `owner_demo` → then open
`http://localhost:3000/explorer` and watch the badge flip to **Dimiliki**.

New accounts can also be created through the public register endpoints
(`POST /api/auth/artisan/register`, `POST /api/auth/owner/register`) — see the API Reference below.

---

## Honest Limitations

- **Invite tokens don't expire.** A stale `accept-with-register` token could theoretically be used
  long after it was issued. A TTL is a sensible next step (`TODO` in the code).
- **Rate limiter is in-memory and single-instance.** It resets on restart and won't coordinate
  across multiple server instances — fine for one instance, not for horizontal scaling.
- **Module name is a leftover.** The Go module is still named `prepdev-backend` (from an earlier
  folder layout) while the directory is now `backend/`. Cosmetic, not functional.
- **Not a production deployment.** Development conventions (default `JWT_SECRET` fallback with a
  warning, simple demo passwords) are documented but not hardened; `JWT_SECRET`, `DB_URL`, and
  `ALLOWED_ORIGINS` must be set properly before any public deployment.
- **Claim code secrecy depends on physical handling.** The claim code is meant to travel with the
  physical item. If a photo of the code leaks online, anyone with an owner account could claim the
  piece first — treat it like a key.

---

## Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| Backend | Go 1.25, [Gin](https://gin-gonic.com/) v1.12, [GORM](https://gorm.io/) v1.31 | Fast, single-binary HTTP + typed ORM with automatic migrations |
| Database | PostgreSQL | Relational data (artisan → product → transfer_history → owner) |
| Auth | JWT (`golang-jwt/jwt/v5`) + bcrypt | Stateless tokens, role embedded in claims; bcrypt for password & claim-code hashing |
| Frontend | Next.js 16 (App Router), React 19, TypeScript | SSR-capable, typed view layer |
| QR handling | `react-qr-code` (generate), `@yudiel/react-qr-scanner` (scan) | QR generation for products & certificates, camera-based scanning |
| UI | Tailwind CSS v4, Framer Motion, Sonner, `react-parallax-tilt` | Design system from `KRIYACHAIN_DESIGN.md`, animated transitions, toasts |
| PWA | Custom service worker (`public/sw.js`) | Offline navigation shell + cached app shell |

---

## Architecture

```
[Buyer / public browser]         [Artisan browser]
      | scan QR                        | admin dashboard
      v                                v
[Next.js frontend :3000]  ──────┐      |
      |  JSON + JWT header       |      |
      v                          v      v
                         [Gin API :8080]
                              |
              ┌───────────────┼───────────────┐
              v               v               v
       [controllers]     [internal/      [PostgreSQL]
       auth, products     product/        single source
       (legacy)          handlers →      of truth
                         services →      (AutoMigrate)
                         repository]
```

The backend follows a **Handler → Service → Repository** pattern for the newer transfer/claim
features (`internal/product/`) alongside a leaner `controllers/` package for products & auth. All
ownership mutations are driven by the JWT identity — the target owner is resolved from the username
on the server, never trusted from the client.

---

## Getting Started

### Prerequisites
- Go 1.25+
- Node.js 20+
- PostgreSQL running locally (create an empty database, e.g. `kriyachain`)

### 1. Backend

```bash
cd backend
cp .env.example .env   # fill in DB_URL, JWT_SECRET, ALLOWED_ORIGINS, PORT (default 8080)
go mod tidy
go run main.go         # auto-migrates schema, listens on :8080
```

`backend/.env`:

```
DB_URL="host=localhost user=postgres dbname=kriyachain port=5432 sslmode=disable TimeZone=Asia/Jakarta"
JWT_SECRET="change-me-to-a-long-random-string"
ALLOWED_ORIGINS=http://localhost:3000
PORT=8080
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

`frontend/.env`:

```
NEXT_PUBLIC_API_URL=http://localhost:8080
```

Open http://localhost:3000 → log in with the demo accounts above.

### 3. Tests (backend)

```bash
cd backend
go build ./...
go vet ./...
go test ./...          # uses an in-memory SQLite for integration tests
```

### 4. Lint/build (frontend)

```bash
cd frontend
npm run lint
npm run build
```

---

## API Reference

All endpoints are prefixed with `/api`. `protected` endpoints require an
`Authorization: Bearer <token>` header (JWT from login).

| Method | Path | Access | Purpose |
|---|---|---|---|
| `POST` | `/auth/artisan/register` | Public | Register an artisan (`name`, `username`, `password`) |
| `POST` | `/auth/artisan/login` | Public | Artisan login → `{access_token, refresh_token, ...}` |
| `POST` | `/auth/owner/register` | Public | Register an owner (`name`, `username`, `password`) |
| `POST` | `/auth/owner/login` | Public | Owner login → tokens |
| `POST` | `/auth/refresh` | Public | Refresh an access token |
| `GET` | `/products` | Public | List all registered products (with ownership status) |
| `GET` | `/products/scan/:qr_code` | Public | Look up a product by QR code |
| `GET` | `/products/history/:qr_code` | Public | Full chain-of-custody history |
| `GET` | `/products/export` | Public | Export the registry as CSV |
| `GET` | `/stats` | Public | Aggregate statistics (products / claimed / transfers) |
| `POST` | `/upload` | Artisan | Upload a product photo |
| `POST` | `/products` | Artisan | Register a new product |
| `PATCH` | `/products/edit/:qr_code` | Artisan | Edit product details |
| `PUT` | `/products/claim/:qr_code` | Owner | Claim ownership (QR + physical claim code) |
| `POST` | `/products/transfer/:qr_code` | Owner | Initiate an owner→owner transfer |
| `POST` | `/products/transfer-by-artisan/:qr_code` | Artisan | Artisan→owner transfer (instant claim for registered owners, invite for new users) |
| `GET` | `/transfers/pending` | Owner | List pending transfers |
| `PATCH` | `/transfers/accept` | Owner | Accept a pending transfer |
| `PATCH` | `/transfers/reject` | Owner | Reject a pending transfer |
| `GET` | `/transfers/invite/:token` | Public | View a transfer invite |
| `POST` | `/transfers/accept-with-register` | Public | Register + accept a transfer invite in one step |

Error convention: `{"status":"error","message":"..."}` with an appropriate status code
(`400` validation, `401` auth, `403` role violation, `404` not found, `409` conflict,
`500` server error).

---

## Project Structure

```
KriyaChain/
├── backend/                  # Go + Gin API
│   ├── main.go               # entrypoint: routes, CORS allowlist, rate limit, AutoMigrate
│   ├── config/               # PostgreSQL connection
│   ├── controllers/          # product & auth HTTP handlers
│   ├── internal/
│   │   ├── auth/             # artisan/owner service + repository (register, login)
│   │   ├── middleware/       # ArtisanAuth / OwnerAuth JWT guards
│   │   ├── product/          # claim/transfer handlers → services → repository
│   │   └── utils/            # JWT (access/refresh, fallback warning), bcrypt, claim-code
│   ├── models/               # GORM models (product, transfer_history, artisan, owner)
│   ├── uploads/              # uploaded product photos
│   └── integration_test.go   # auth + products integration tests
├── frontend/                 # Next.js 16 (App Router)
│   └── app/
│       ├── page.tsx          # landing page (scan entry point)
│       ├── admin/            # artisan dashboard + login (registrasi, edit, transfer, jejak)
│       ├── explorer/         # public gallery, offline "Koleksiku"
│       ├── components/       # QrScannerModal, ServiceWorkerRegister
│       └── lib/              # API client (apiUrl, authHeaders) + shared types
├── assets/                   # screenshots (batik1-6.png)
├── KRIYACHAIN_SPEC.md        # product spec
├── KRIYACHAIN_DESIGN.md      # UI design system
├── KRIYACHAIN_PROGRESS.md    # build log
└── README.md
```

---

## Data Credit

All provenance records, ownership transfers, and claim codes are generated by KriyaChain itself.
Product names and artisan names in the demo data are fictional and used for illustration only.

---

*Aplikasi pelacakan asal-usul & kepemilikan wastra Nusantara. Verified ownership, one QR at a time.*
