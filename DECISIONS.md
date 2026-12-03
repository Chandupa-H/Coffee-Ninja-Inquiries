# Engineering Decisions — Coffee Ninja Inquiry System

## Assumptions
- Staff accounts are provisioned internally (seeded accounts), so self-service registration is out of scope.
- Each inquiry has a single owner (`createdById`) representing the staff member who recorded it.
- Staff work primarily in a desktop or tablet browser, and concurrent edits to the same inquiry are rare but possible when multiple tabs are open.

## Key Design Choices

### 1. Ownership & Access Control (API-Enforced)
- **Rule:** `STAFF` users can view and update only inquiries they created; `MANAGER` users can view and update all inquiries.
- **Enforcement:** The rule is enforced inside the Express API on both `GET /api/inquiries` (filtered at the database query level) and `GET/PATCH /api/inquiries/:id` (returns `403 FORBIDDEN` if a staff member opens a direct URL to someone else's inquiry). Authentication uses an HTTP-only signed JWT cookie (`cn_session`) verified by Express middleware on every protected route.

### 2. Strict Inquiry Lifecycle & Reopen Policy
- **Allowed transitions:** `NEW → IN_PROGRESS`, `IN_PROGRESS → RESOLVED`, and `RESOLVED → IN_PROGRESS` (reopen).
- **Disallowed transitions:** Jumping directly from `NEW → RESOLVED` or moving `RESOLVED → NEW` is rejected by the backend with `400 INVALID_TRANSITION`.
- **Why:** Requiring `IN_PROGRESS` before `RESOLVED` ensures staff explicitly acknowledge work before closing an inquiry, while allowing reopen to `IN_PROGRESS` reflects real customer follow-ups without resetting history back to `NEW`.

### 3. Stale Data Handling (Optimistic Concurrency)
- **Mechanism:** Each inquiry carries an integer `version` column (starts at `1`). Every `PATCH /api/inquiries/:id/status` request includes the `version` currently displayed in the UI.
- **Database safety:** Prisma runs an atomic conditional update (`WHERE id = $1 AND version = $2`), incrementing `version` on success. If another tab updated the inquiry first, `count === 0` and the API returns `409 STALE_INQUIRY`.
- **UI behavior:** The detail page displays a clear amber conflict banner with a **Refresh Inquiry** button so the user reloads the latest status before deciding what to do next.

### 4. Input Validation & Duplicate Prevention
- **Validation:** Zod validates inputs on both the client (immediate inline feedback) and the server (independent `400 VALIDATION_ERROR` with per-field details). Contact accepts either a valid email address or phone number.
- **Duplicate guard:** Beyond disabling the submit button while saving, the API checks whether the same staff member recorded an inquiry with the same contact and subject within the last 60 seconds and returns `409 DUPLICATE_INQUIRY`. This prevents accidental double-submissions without building an over-engineered deduplication engine.

## Trade-Off Accepted
- **In-memory repository adapter for fast HTTP tests instead of a live Postgres test container:** Backend tests exercise the full Express app (routing, auth cookies, Zod validation, ownership, status transitions, and version conflicts) against an `InMemoryInquiryRepository` implementing the same repository interface as `PrismaInquiryRepository`. This keeps tests deterministic and sub-second with zero external setup, at the trade-off of not exercising live PostgreSQL SQL queries in automated CI.
- **Testing gaps:** End-to-end browser tests (Playwright) and live Prisma-against-Postgres integration tests are not included; manual verification covers the Prisma queries and full browser cookie flow.

## What I Would Improve Next
1. Add a lightweight audit log table (`inquiry_events`) to record who changed a status and when ("what happened last").
2. Add an inquiry reassignment action for Managers so a Manager can transfer an inquiry between staff members.
3. Add a PostgreSQL integration test job running Prisma migrations and repository tests against a disposable Postgres container.

## Use of AI
- AI assistance (Antigravity) was used to scaffold the TypeScript/Express/Next.js boilerplate, Prisma schema, and test structure.
- **Decisions shaped/changed:**
  - Initially AI suggested keeping frontend state in plain React Context + page-local `useState`, but after testing against a remote PostgreSQL instance, I switched to a lightweight **Zustand** store (`useAppStore`) combined with **stateless JWT claims** on the backend so navigating between the overview and detail pages renders cached data immediately, preserves active filters, and avoids redundant `users` DB lookups on every API call.
  - Kept the backend intentionally flat (single `app.ts` router + domain rules + repository seam) and connected to Supabase via standard Prisma PostgreSQL URLs rather than the Supabase JS SDK so the app remains portable to local Docker Postgres.
