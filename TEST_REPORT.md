# Test Report — Event Ticket Booking System

> This report documents testing for the Event Ticket Booking System personal portfolio project. Backend test results and coverage below are historical. Section 7 records the checks rerun during the documentation cleanup on 2026-12-23. Backend tests were not run because the configured test database could not be independently confirmed as separate from the development database.

## 1. Testing Strategy & Frameworks

- **Backend Testing**:
  - **Framework**: Jest (`29.7.0`) + Supertest (`7.0.0`)
  - **Database**: Tests use `TEST_DATABASE_URL`. [setupEnv.js](backend/tests/setupEnv.js) requires it and rejects an exact string match with `DATABASE_URL`; this does not prove that different URLs point to different physical databases.
  - **Execution Mode**: Sequential (`--runInBand`); test setup clears database tables before each test and after each suite
- **Frontend Testing**:
  - **Framework**: Vitest (`5.1.2`) + React Testing Library + `@testing-library/user-event` + `jsdom`
  - **Isolation**: API service modules mocked with `vi.mock(...)`; zero database dependency

---

## 2. Historical Backend Test Results

**Command**: `npm --prefix backend run test:coverage`  
**Recorded result**: **ALL PASSED (4 / 4 Suites, 70 / 70 Tests, 0 Failed)**
**History note**: This result was recorded after upgrading backend `bcrypt` to `6.0.0`. It was not rerun during the 2026-12-23 cleanup. Backend tests clear database tables, and the configured test database could not be independently confirmed as separate from the development database.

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

## 4. Previously Recorded Frontend Test Results

**Command**: `npm --prefix frontend run test:coverage`  
**Previously recorded result**: **ALL PASSED (6 / 6 Files, 19 / 19 Tests, 0 Failed)**
**Note**: This run includes regression tests for a failed event refresh after a successful booking and duplicate submits during an in-progress booking. The tests were also rerun during the 2026-12-23 cleanup; see Section 7.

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

## 5. Previously Recorded Linting & Build Results

- `npm run lint:backend`: **Passed** (`0` errors, `0` warnings)
- `npm run lint:frontend`: **Passed** (`0` errors, `0` warnings)
- `npm run build:frontend`: **Passed** (`vite build` production bundle generated cleanly)

These checks were also rerun during the 2026-12-23 cleanup. See Section 7.

---

## 6. Database, Dependency, and Screenshot Notes

- Automated frontend unit tests mock API services via Vitest and do not hit the live MySQL server directly; live full-stack integration was exercised manually via browser verification and backend Supertest suites.
- Backend `bcrypt` was upgraded from `5.1.1` to `6.0.0`. Registration, login, password hashing/comparison, and authentication tests passed after the upgrade.
- The post-upgrade full backend `npm audit` reported 24 development-dependency findings (20 moderate, 4 high, 0 critical). `npm audit --omit=dev` reported zero production dependency vulnerabilities. These are historical results and were not rerun during the cleanup; they do not mean the complete dependency tree has no findings.
- Prisma migration status was previously reported as up to date; it was not rechecked during the cleanup because the live database configuration was not inspected.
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

## 7. Documentation Cleanup Checks (2026-12-23)

- **Frontend tests and coverage** (`npm --prefix frontend run test:coverage`): **Passed** — 6 files, 19 tests. Statements: **72.45%**; branches: **71.08%**; functions: **58.15%**; lines: **74.33%**.
- **Backend tests** (`npm --prefix backend run test:coverage`): **Not run**. The test setup uses `TEST_DATABASE_URL` and compares its string with `DATABASE_URL`, but this does not prove that the two URLs refer to separate physical databases. Tests clear database tables. The actual `.env` file was not inspected, so safe database separation could not be confirmed.
- **Backend lint** (`npm run lint:backend`): **Passed**.
- **Frontend lint** (`npm run lint:frontend`): **Passed**.
- **Frontend production build** (`npm run build:frontend`): **Passed**.
- **Prisma migration status**: **Not checked**. No database command was run because the live database target could not be verified safely.
- **Screenshots**: The eight README screenshot links were checked during the cleanup. Screenshot files were not changed.
- **Environment files**: No actual environment file was opened. `.env.example` files were not changed.
- **Credential scan**: No credential scan was run during this cleanup; the earlier pattern-based scan described in previous project notes was not repeated. This report is not a security audit.
- **Dependency audit**: `npm audit` was not rerun. The historical findings are listed in Section 6.
