# EventHub — Event Ticket Booking System

A full-stack, Test-Driven (TDD) Event Ticket Booking System built for the Incubyte technical assessment using **React, Vite, Tailwind CSS, Node.js, Express.js, Prisma ORM, and MySQL**.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Key Features](#3-key-features)
4. [Technology Stack](#4-technology-stack)
5. [Application Architecture](#5-application-architecture)
6. [Database Schema](#6-database-schema)
7. [API Endpoint Documentation](#7-api-endpoint-documentation)
8. [Prerequisites & Installation](#8-prerequisites--installation)
9. [MySQL & Environment Variable Configuration](#9-mysql--environment-variable-configuration)
10. [Backend & Frontend Setup](#10-backend--frontend-setup)
11. [Running the Application](#11-running-the-application)
12. [Testing Instructions](#12-testing-instructions)
13. [Application Screenshots](#13-application-screenshots)
14. [My AI Usage](#14-my-ai-usage)
15. [Future Improvements](#15-future-improvements)

---

## 1. Project Overview

**EventHub** is a full-stack ticket reservation platform allowing visitors to discover upcoming events, registered users to book and cancel tickets safely under concurrency, and administrators to manage events and seat inventory.

## 2. Problem Statement

Event ticketing platforms must prevent overselling when multiple users attempt to purchase the last remaining seats simultaneously, preserve historical ticket prices on past bookings even when event prices are later updated, enforce strict role-based access control between regular users and administrators, and ensure cancellations restore seats atomically without allowing duplicate refunds/restorations.

## 3. Key Features

- **Authentication & Role-Based Authorization**:
  - Public user registration (`USER` role strictly enforced; client-supplied `ADMIN` roles are ignored/blocked).
  - Secure bcrypt password hashing and JWT authentication (`jsonwebtoken`).
  - Environment-driven initial admin seeding (`npm run seed:admin`).
- **Event Discovery & Admin Management**:
  - Public browsing of upcoming events (`dateTime > now`) with chronological ordering and pagination.
  - Multi-filter search by event name, venue, category, date range, and price range.
  - Admin-only event creation, editing, deletion (blocked with `409 Conflict` if bookings exist), and seat inventory addition (`POST /api/events/:id/add-seats`).
  - Unique `eventCode` enforcement (normalized uppercase) across create and update.
- **Concurrency-Safe Ticket Booking & Cancellation**:
  - Atomic conditional MySQL seat decrements inside `prisma.$transaction` to eliminate overselling race conditions.
  - Whole-number ticket validation (`>= 1`), past-event blocking, and sold-out protection.
  - Booking-time price preservation stored in `Booking.totalPrice` using `DECIMAL(10, 2)`.
  - Owner-only pre-event cancellation with atomic conditional status transition (`CONFIRMED -> CANCELLED`) and single-execution seat restoration.
- **Modern Responsive React SPA**:
  - Landing/Events Dashboard, Registration, Login, Event Details & Booking (prices formatted in INR `₹`), My Bookings, and Admin Dashboard.
  - Accessible forms, confirmation dialogs for destructive actions, toast notifications, and automatic 401 session-expiry handling.

## 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, JavaScript (ESM), HTML5, CSS3, Tailwind CSS 3, React Router 7, Axios, `lucide-react` |
| **Backend** | Node.js 22, Express.js, JavaScript (CommonJS), Helmet, CORS, dotenv |
| **Database & ORM** | MySQL 8.0, Prisma ORM (`@prisma/client`) |
| **Auth & Security** | JSON Web Tokens (`jsonwebtoken`), `bcrypt` 6 |
| **Testing & Linting** | Jest, Supertest, Vitest, React Testing Library, `@testing-library/user-event`, ESLint |

## 5. Application Architecture

```text
event-ticket-booking-system/
├── backend/
│   ├── prisma/
│   │   ├── migrations/        # Prisma MySQL SQL migrations
│   │   ├── migrateTest.js     # Applies migrations to TEST_DATABASE_URL
│   │   ├── schema.prisma      # User, Event, Booking models
│   │   └── seed.js            # Env-based initial ADMIN account seeder
│   ├── src/
│   │   ├── config/            # env validation & PrismaClient singleton
│   │   ├── controllers/       # HTTP request/response handlers
│   │   ├── middleware/        # JWT auth, role checks, centralized error handler
│   │   ├── routes/            # Express route definitions
│   │   ├── services/          # Business logic & Prisma transactions
│   │   ├── utils/             # ApiError, asyncHandler, jwt, pagination, response
│   │   ├── validators/        # Input & query parameter validators
│   │   └── app.js             # Express app configuration
│   ├── tests/                 # Jest + Supertest TDD suites (MySQL test DB)
│   ├── jest.config.js
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/        # Navbar, Footer, EventCard, ConfirmDialog, ProtectedRoute, etc.
│   │   ├── context/           # AuthContext, ToastContext, contextInstances
│   │   ├── hooks/             # useAuth, useToast
│   │   ├── layouts/           # MainLayout
│   │   ├── pages/             # Landing, Register, Login, EventDetails, MyBookings, AdminDashboard
│   │   ├── services/          # Centralized Axios client & API modules
│   │   ├── tests/             # Vitest + React Testing Library suites
│   │   └── utils/             # Currency (INR/₹), date, and API error helpers
│   ├── tailwind.config.js
│   └── vite.config.js
├── prompts/                   # Unaltered AI session transcript exports
├── screenshots/               # Captured live application screenshots
├── README.md
└── TEST_REPORT.md
```

### Design Decision Note (Public Event Browsing)
While the assessment overview groups `/api/events` under protected endpoints, the frontend specification requires a public Landing / Events Homepage with event cards, search, filters, and Login/Register navigation before sign-in. Therefore, `GET /api/events`, `GET /api/events/search`, and `GET /api/events/:id` are publicly readable, while all mutations, bookings, history, cancellations, and admin endpoints require a valid JWT (and `ADMIN` role where applicable).

## 6. Database Schema

Defined in [schema.prisma](file:///C:/Users/mayur/.gemini/antigravity/scratch/event-ticket-booking-system/backend/prisma/schema.prisma):

- **`users`**: `id` (PK), `name`, `email` (unique), `password` (bcrypt hash), `role` (`USER` | `ADMIN`, default `USER`), `createdAt`, `updatedAt`.
- **`events`**: `id` (PK), `eventCode` (unique), `name`, `venue`, `category`, `dateTime`, `ticketPrice` (`DECIMAL(10, 2)`), `availableSeats` (`INT`), `createdAt`, `updatedAt`. Indexed on `category`, `dateTime`, `venue`, `name`.
- **`bookings`**: `id` (PK), `userId` (FK → `users.id`), `eventId` (FK → `events.id`), `tickets` (`INT`), `totalPrice` (`DECIMAL(10, 2)`), `bookedAt`, `status` (`CONFIRMED` | `CANCELLED`, default `CONFIRMED`). Indexed on `userId`, `eventId`, `status`.

## 7. API Endpoint Documentation

### Health & Authentication
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | API health check |
| `POST` | `/api/auth/register` | Public | Register a new `USER` account |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `GET` | `/api/auth/me` | Protected | Fetch authenticated user profile |

### Events & Seats
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/events` | Public | List upcoming events (`page`, `limit`) |
| `GET` | `/api/events/search` | Public | Filter by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `page`, `limit` |
| `GET` | `/api/events/:id` | Public | Fetch single event details |
| `POST` | `/api/events` | Admin | Create a new event (unique `eventCode`) |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete event (returns `409` if bookings exist) |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats (`{ "seats": 50 }`) |

### Bookings
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/events/:id/book` | Protected | Book tickets (`{ "tickets": 2 }`) inside atomic transaction |
| `GET` | `/api/bookings/me` | Protected | View logged-in user's paginated bookings |
| `POST` | `/api/bookings/:id/cancel` | Protected | Cancel own booking before event starts and restore seats |

## 8. Prerequisites & Installation

- **Node.js** v20+ (tested on v22.18.0) and **npm** v10+
- **MySQL Server** 8.0+
- **Git**

```bash
git clone <repository-url>
cd event-ticket-booking-system
npm --prefix backend install
npm --prefix frontend install
```

## 9. MySQL & Environment Variable Configuration

1. Create two MySQL databases (one for development, one isolated for automated backend tests):
   ```sql
   CREATE DATABASE IF NOT EXISTS event_booking_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE IF NOT EXISTS event_booking_test_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. Copy `backend/.env.example` to `backend/.env` and replace all placeholders with your local values (never commit `.env`):
   Use the placeholders in `backend/.env.example` as a guide. Replace the database credentials with local values, generate a unique random `JWT_SECRET` of at least 32 characters, and set a unique `ADMIN_PASSWORD` before running the admin seed command. The example admin email uses the reserved `.invalid` domain.
3. Optionally copy `frontend/.env.example` to `frontend/.env`:
   ```env
   VITE_API_BASE_URL=http://localhost:5000/api
   ```

## 10. Backend & Frontend Setup

```bash
# 1. Generate Prisma Client and apply migrations to development & test databases
cd backend
npx prisma generate
npx prisma migrate dev
npm run prisma:migrate:test
```

From the repository root, seed or reset the local ADMIN account using the values in `backend/.env`:

```bash
npm run seed:admin
```

The seed command hashes the configured password and upserts only the ADMIN account matching `ADMIN_EMAIL`. Keep `.env` private and never commit it.

## 11. Running the Application

From the repository root (`event-ticket-booking-system/`):

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend SPA (http://localhost:5173)
npm run dev:frontend
```

## 12. Testing Instructions

```bash
# Run backend Jest + Supertest suite against TEST_DATABASE_URL
npm run test:backend

# Run backend coverage report
npm --prefix backend run test:coverage

# Run frontend Vitest + React Testing Library suite
npm run test:frontend

# Run frontend coverage report
npm --prefix frontend run test:coverage

# Run ESLint across backend and frontend
npm run lint:backend
npm run lint:frontend
```

See [TEST_REPORT.md](file:///C:/Users/mayur/.gemini/antigravity/scratch/event-ticket-booking-system/TEST_REPORT.md) for exact execution counts and coverage figures.

## 13. Application Screenshots

- **Landing Page and Search Filters**: ![Landing page with event discovery and search filters](screenshots/01-landing-page.jpg)
- **Registration Form**: ![Registration form](screenshots/02-register-page.jpg)
- **Login Form**: ![Login form](screenshots/03-login-page.jpg)
- **Event Details with Booking Confirmation**: ![Event details and successful booking confirmation](screenshots/04-event-details-booking.jpg)
- **My Bookings**: ![My Bookings page showing confirmed reservations](screenshots/05-my-bookings.jpg)
- **Admin Dashboard**: ![Admin dashboard with event statistics and event creation form](screenshots/06-admin-dashboard.jpg)
- **Ticket Booking Form**: ![Event details and ticket booking form before confirmation](screenshots/07-ticket-booking-form.jpg)
- **Upcoming Events**: ![Upcoming events listing with event cards](screenshots/08-upcoming-events.jpg)

## 14. My AI Usage

### AI Tools Used
- **Antigravity (Gemini 4 Hydrogen)** for architecture planning, TDD test scaffolding, Express/Prisma backend implementation, React + Tailwind frontend implementation, debugging, and documentation.
- **Antigravity Browser Subagent (Flash)** for live end-to-end browser verification and screenshot capture.
- **Copilot SDK in VS Code** for the subsequent code/dependency audit, bcrypt 6 upgrade, verification runs, and documentation review.

### How AI Tools Were Used
- **Architecture & Database Design**: Used Antigravity to translate the assessment PDF into a layered Express architecture (`routes -> validators -> controllers -> services -> Prisma`) and a normalized MySQL schema using `DECIMAL(10, 2)` for currency accuracy.
- **Test-Driven Development**: Followed strict Red-Green-Refactor cycles by writing failing Jest/Supertest and Vitest/RTL suites first, observing failures, implementing minimal code to pass, and refactoring shared helpers (`pagination.js`, `FIELD_VALIDATORS`, `contextInstances.js`).
- **Debugging & Edge Cases**:
  - Identified that `dotenv.config()` needed an explicit relative path in `backend/src/config/env.js` and `backend/prisma/seed.js` when running scripts from the repository root.
  - Caught that native HTML5 `max` validation on `<input type="number">` prevented custom React error rendering in `EventDetailsPage`, fixed by adding `noValidate`.
  - Tuned Vitest worker configuration (`pool: 'vmThreads'`, `fileParallelism: false`) to eliminate jsdom environment timeout contention on Windows.
- **Original Antigravity export**: The JSONL transcript file is preserved at [prompts/antigravity_session_transcript.jsonl](file:///C:/Users/mayur/.gemini/antigravity/scratch/event-ticket-booking-system/prompts/antigravity_session_transcript.jsonl). This documentation does not make claims about the completeness or contents of individual transcript entries.

### Personal Reflection on AI-Assisted Development
Pairing structured TDD with AI assistance accelerated boilerplate creation and edge-case discovery—especially concurrency tests (`Promise.all` overselling and double-cancellation checks) and real transaction rollback tests. Keeping strict phase gates, verifying every generated claim against actual command outputs and MySQL test runs, and reviewing code for SOLID structure ensured full understanding and ownership of every architectural decision.

## 15. Future Improvements

- Add refresh tokens / HTTP-only cookie session support for enhanced browser token security.
- Integrate a payment gateway webhook flow and downloadable PDF/QR ticket generation.
- Add Admin analytics charts and bulk CSV/JSON event import.
- Add automated Playwright end-to-end CI workflows in GitHub Actions with a MySQL service container.
