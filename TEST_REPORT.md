# Test Execution Report — EventHub Event Ticket Booking System

> Backend results and coverage below are historical. Section 7 records checks run during the latest review.

## 1. Testing Strategy & Frameworks

- **Methodology**: Strict **Red-Green-Refactor** Test-Driven Development across authentication, event management, ticket booking, seat management, cancellation, and React UI components/pages.
- **Backend Testing**:
  - **Framework**: Jest (`29.7.0`) + Supertest (`7.0.0`)
  - **Database**: Tests use `TEST_DATABASE_URL`. [setupEnv.js](backend/tests/setupEnv.js) requires it and rejects an exact string match with `DATABASE_URL`; this does not prove that different URLs point to different physical databases.
  - **Execution Mode**: Sequential (`--runInBand`); test setup clears database tables before each test and after each suite
- **Frontend Testing**:
  - **Framework**: Vitest (`5.1.2`) + React Testing Library + `@testing-library/user-event` + `jsdom`
  - **Isolation**: API service modules mocked with `vi.mock(...)`; zero database dependency

---

## 2. Backend Test Results

**Command**: `npm --prefix backend run test:coverage`  
**Previously verified result**: **ALL PASSED (4 / 4 Suites, 70 / 70 Tests, 0 Failed)**
**Verification note**: This result was recorded after upgrading backend `bcrypt` to `6.0.0`. Backend tests were not run during the latest review because the configured test database could not be independently confirmed as separate from the development database. The tests clear database tables.

| Test Suite | Tests Passed | Scope Verified |
| :--- | :---: | :--- |
| [auth.test.js](backend/tests/auth.test.js) | 12 / 12 | User registration, bcrypt password hashing, duplicate email (`409`), validation (`400`), `ADMIN` role escalation prevention, login (`200`/`401`/`400`), `/api/auth/me` |
| [authMiddleware.test.js](backend/tests/authMiddleware.test.js) | 8 / 8 | Missing/malformed/invalid/expired/deleted-user JWT rejection (`401`), `req.user` attachment, `ADMIN` role guard (`403` vs `200`) |
| [events.test.js](backend/tests/events.test.js) | 29 / 29 | Admin create/update/delete, unique `eventCode` (`409`), price/seat/future-date validation (`400`), upcoming-only listing, pagination, multi-filter search + date/price boundaries, booking-conflict delete protection (`409`), RBAC (`401`/`403`) |
| [bookings.test.js](backend/tests/bookings.test.js) | 21 / 21 | Add seats (`ADMIN` only, invalid quantities, `404`), booking creation, total price calculation & historical price preservation, sold-out/past/insufficient seats rejection, **5-way concurrent booking oversell prevention**, **MySQL FK transaction rollback**, `/api/bookings/me` isolation & pagination, owner-only cancellation, after-start rejection, double cancellation (`409`), **5-way concurrent cancellation protection** |

### Backend Code Coverage

| Metric | Coverage |
| :--- | :---: |
| **Statements** | **93.96%** |
| **Branches** | **84.69%** |
| **Functions** | **97.14%** |
| **Lines** | **93.83%** |

Key modules with **100% statement/function/line coverage**: `authController.js`, `bookingController.js`, `eventController.js`, `authRoutes.js`, `bookingRoutes.js`, `eventRoutes.js`, `bookingService.js`, `bookingValidator.js`, `ApiError.js`, `asyncHandler.js`, `jwt.js`, `pagination.js`, `response.js`.

---

## 3. Concurrency & Edge-Case Verification

1. **Simultaneous Booking Race Prevention**: Dispatched 5 concurrent `POST /api/events/:id/book` requests (2 tickets each) against an event with 5 available seats. MySQL row locking on `tx.event.updateMany(..., availableSeats >= tickets)` allowed **exactly 2** bookings (`201`, 4 seats reserved, 1 remaining) and rejected **3** (`409`), leaving `availableSeats = 1`.
2. **Simultaneous Cancellation Protection**: Dispatched 5 concurrent `POST /api/bookings/:id/cancel` requests for a 4-ticket booking. Atomic `tx.booking.updateMany(..., status: 'CONFIRMED')` allowed **exactly 1** cancellation (`200`) and rejected **4** (`409`), restoring seats **once** (6 → 10).
3. **Transaction Rollback**: Invoked `bookEventTickets` with a non-existent `userId` (`999999`) to trigger a MySQL foreign-key failure inside `prisma.$transaction`; verified `availableSeats` rolled back to `10` with `0` booking rows created.
4. **Price Preservation**: Booked 2 tickets at `40.00`, updated event `ticketPrice` to `95.00` via `PUT /api/events/:id`, and confirmed `GET /api/bookings/me` preserved `totalPrice = 80`.

---

## 4. Frontend Test Results

**Command**: `npm --prefix frontend run test:coverage`  
**Latest result**: **ALL PASSED (6 / 6 Files, 19 / 19 Tests, 0 Failed)**
**Verification note**: This run includes regression tests for a failed event refresh after a successful booking and duplicate submits during an in-progress booking.

| Test File | Tests Passed | Scope Verified |
| :--- | :---: | :--- |
| [AuthPages.test.jsx](frontend/src/tests/AuthPages.test.jsx) | 4 / 4 | Registration validation & password mismatch, `/login` redirect on signup, backend error rendering, login validation, invalid credentials, post-login redirect |
| [LandingPage.test.jsx](frontend/src/tests/LandingPage.test.jsx) | 3 / 3 | Upcoming events rendering & pagination, multi-filter search & reset, API error banner |
| [EventDetailsPage.test.jsx](frontend/src/tests/EventDetailsPage.test.jsx) | 7 / 7 | Event details, booking totals, seat refresh, booking failure, refresh failure after a successful booking, prevention of duplicate submits while a request is in progress, and quantity validation |
| [MyBookingsPage.test.jsx](frontend/src/tests/MyBookingsPage.test.jsx) | 1 / 1 | `CONFIRMED` vs `CANCELLED` display, past-event cancel hiding, confirmation dialog cancellation & refresh |
| [AdminDashboard.test.jsx](frontend/src/tests/AdminDashboard.test.jsx) | 2 / 2 | Hiding Admin nav link & blocking `USER` from `/admin`, Admin event creation, editing, add-seats, and booking-conflict delete error display |
| [ApiInterceptor.test.jsx](frontend/src/tests/ApiInterceptor.test.jsx) | 2 / 2 | Bearer JWT request header injection and `401` token cleanup + unauthorized callback |

### Frontend Code Coverage (`v8`)

| Scope | % Stmts | % Branch | % Funcs | % Lines |
| :--- | :---: | :---: | :---: | :---: |
| **All Frontend Files** | **72.45%** | **71.08%** | **58.15%** | **74.33%** |
| **Page Components (`src/pages/`)** | **86.20%** | **78.68%** | **86.15%** | **87.18%** |

---

## 5. Linting & Build Verification

- `npm run lint:backend`: **Passed** (`0` errors, `0` warnings)
- `npm run lint:frontend`: **Passed** (`0` errors, `0` warnings)
- `npm run build:frontend`: **Passed** (`vite build` production bundle generated cleanly)
- These checks passed again during the latest review. See Section 7.

---

## 6. Security, Database, and Screenshot Notes

- Automated frontend unit tests mock API services via Vitest and do not hit the live MySQL server directly; live full-stack integration was exercised manually via browser verification and backend Supertest suites.
- Backend `bcrypt` was upgraded from `5.1.1` to `6.0.0`. Registration, login, password hashing/comparison, and authentication tests passed after the upgrade.
- The post-upgrade full backend `npm audit` reported 24 development-dependency findings (20 moderate, 4 high, 0 critical). `npm audit --omit=dev` reported zero production dependency vulnerabilities. These are historical results and were not rerun in this review; they do not mean the complete dependency tree has no findings.
- Prisma migration status was previously reported as up to date; it was not rechecked in this review because the live database configuration was not inspected.
- The screenshots below document the current application views; they are visual artifacts and are not substitutes for automated test results:
  - [01-landing-page.png](screenshots/01-landing-page.png) — public landing page and search filters.
  - [02-register-page.png](screenshots/02-register-page.png) — registration form.
  - [03-login-page.png](screenshots/03-login-page.png) — login form.
  - [04-event-details-booking.png](screenshots/04-event-details-booking.png) — event details with booking confirmation.
  - [05-my-bookings.png](screenshots/05-my-bookings.png) — My Bookings page showing confirmed reservations.
  - [06-admin-dashboard.png](screenshots/06-admin-dashboard.png) — admin statistics, event creation, and event management.
  - [07-ticket-booking-form.png](screenshots/07-ticket-booking-form.png) — event details and booking form before confirmation.
  - [08-upcoming-events.png](screenshots/08-upcoming-events.png) — upcoming event cards.
- Earlier browser E2E verification covered Landing Page, Registration, Login, Event Details/Booking, My Bookings/Cancellation (desktop and `390x844` mobile), and `USER` vs `/admin` redirect protection.

## 7. Latest Review Checks

- **Frontend tests and coverage** (`npm --prefix frontend run test:coverage`): **Passed** — 6 files, 19 tests. Statements: **72.45%**; branches: **71.08%**; functions: **58.15%**; lines: **74.33%**.
- **Backend tests**: **Not run**. The test setup uses `TEST_DATABASE_URL` and compares its string with `DATABASE_URL`, but this does not prove that the two URLs refer to separate physical databases. The tests delete database rows. The actual `.env` file was not inspected, so safe database separation could not be confirmed.
- **Backend lint** (`npm run lint:backend`): **Passed**.
- **Frontend lint** (`npm run lint:frontend`): **Passed**.
- **Frontend production build** (`npm run build:frontend`): **Passed**.
- **Prisma migration status**: **Not checked**. No database command was run because the live database target could not be verified safely.
- **Screenshots**: All eight files were verified as valid PNG images with matching `.png` extensions. Their image contents were not changed.
- **Environment files**: `.gitignore` now ignores `.env` files and variants while leaving `.env.example` files allowed. No actual environment file was opened.
- **Credential scan**: A pattern-based scan of committed text found no matches for high-confidence private-key and common-token formats. Actual `.env` files were excluded. This is not a full security audit.
- **Dependency audit**: `npm audit` was not rerun. The historical findings are listed in Section 6.
