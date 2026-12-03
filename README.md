# Coffee Ninja — Customer Inquiry Management System

A focused full-stack application for recording, searching, and tracking customer inquiries through their lifecycle (`New` → `In Progress` → `Resolved`).

## Tech Stack
- **Frontend:** Next.js 15 (App Router), React, TypeScript, Tailwind CSS, Zustand
- **Backend:** Node.js, Express, TypeScript, Zod, JWT (HTTP-only session cookie)
- **Database:** PostgreSQL via Prisma ORM

## Seeded Test Accounts

| Role | Name | Email | Password | Access Scope |
| :--- | :--- | :--- | :--- | :--- |
| `STAFF` | Maya Perera | `maya@coffeeninja.local` | `Staff123!` | Own inquiries only |
| `STAFF` | Devon Silva | `devon@coffeeninja.local` | `Staff123!` | Own inquiries only |
| `MANAGER` | Nisha Fernando | `nisha@coffeeninja.local` | `Manager123!` | All team inquiries |

## Local Setup

### 1. Database (choose one)
**Option A — Docker Postgres (local):**
```bash
docker compose up -d
```

**Option B — Hosted PostgreSQL (e.g. Supabase / Neon):**
Grab your PostgreSQL `DATABASE_URL` and `DIRECT_URL` connection strings.

### 2. Backend (`server/`)
```bash
cd server
cp .env.example .env
# Edit .env with your DATABASE_URL, DIRECT_URL, and a strong JWT_SECRET

npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```
The API runs at `http://localhost:4000`.

### 3. Frontend (`client/`)
```bash
cd client
cp .env.example .env.local
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

## Running Tests

**Backend integration tests (HTTP seam — auth, ownership, validation, transitions, stale concurrency):**
```bash
cd server
npm test
```

**Frontend UI tests (form validation & error state handling):**
```bash
cd client
npm test
```

## API Overview
- `POST /api/auth/login` — Sign in with email/password (sets HTTP-only cookie)
- `POST /api/auth/logout` — Clear session cookie
- `GET /api/auth/me` — Return currently authenticated user
- `GET /api/inquiries?status=&q=` — List inquiries scoped by role, with status filter and search
- `POST /api/inquiries` — Create a new inquiry (`NEW`, revision `1`)
- `GET /api/inquiries/:id` — Fetch a single inquiry (enforces ownership)
- `PATCH /api/inquiries/:id/status` — Transition inquiry status with optimistic `version` check
