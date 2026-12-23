# Event Ticket Booking System

## About the Project

Event Ticket Booking System is a full-stack web application for browsing upcoming events and booking tickets. Visitors can search events without an account. Registered users can book tickets, view their bookings, and cancel a booking before its event starts. Administrators can create and manage events and update seat availability.

This is a personal portfolio project demonstrating a complete event booking application from its React interface to its Express API and MySQL database.

The backend uses database transactions for bookings and cancellations to keep available seat counts consistent. It also stores the total price on each booking, so later event price changes do not change existing bookings.

Source code: [GitHub repository](https://github.com/Mayurivpatil/Event-Ticket-Booking-System).

## Main Features

- Register and sign in with password hashing and JWT authentication.
- Browse upcoming events and filter by name, venue, category, dates, and ticket price.
- View event details and current seat availability.
- Book available tickets and view the total in Indian rupees (INR).
- View bookings and cancel your own booking before the event starts.
- Let admins create, update, and delete events, and add seats.
- Restrict event management to admin accounts.
- Use input validation, pagination, responsive pages, confirmation dialogs, and notifications.
- Protect seat counts during simultaneous bookings and cancellations with database transactions.

## Technologies Used

| Area | Technologies |
| --- | --- |
| Frontend | React, JavaScript, Vite, Tailwind CSS, React Router, Axios |
| Backend | Node.js, Express.js |
| Database | MySQL, Prisma ORM |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| Backend tests | Jest, Supertest |
| Frontend tests | Vitest, React Testing Library |

## Project Structure

```text
Event-Ticket-Booking-System/
├── backend/
│   ├── prisma/              # Schema, migrations, and admin seed script
│   ├── src/
│   │   ├── config/          # Environment and database setup
│   │   ├── controllers/     # API request handlers
│   │   ├── middleware/      # Authentication and error handling
│   │   ├── routes/          # Express API routes
│   │   ├── services/        # Application and database operations
│   │   ├── utils/           # Shared helpers
│   │   └── validators/      # Request validation
│   └── tests/               # Jest and Supertest tests
├── frontend/
│   └── src/
│       ├── components/      # Shared interface components
│       ├── context/         # Authentication and notification state
│       ├── pages/           # Application pages
│       ├── services/        # API requests
│       ├── tests/           # Vitest and React Testing Library tests
│       └── utils/           # Formatting helpers
├── screenshots/             # Application screenshots
├── package.json             # Root-level development scripts
├── README.md
└── TEST_REPORT.md
```

## Database Design

The Prisma schema defines three main models:

| Model | Data stored |
| --- | --- |
| `User` | Name, unique email, password hash, role (`USER` or `ADMIN`), and timestamps. |
| `Event` | Unique event code, name, venue, category, date and time, ticket price, and available seats. |
| `Booking` | User and event IDs, ticket count, total price at booking time, booking time, and status (`CONFIRMED` or `CANCELLED`). |

Prices use MySQL `DECIMAL(10, 2)`. Bookings are related to users and events. The schema includes indexes for common event searches and booking lookups.

## API Endpoints

Event browsing is public. Booking endpoints require a signed-in user; event management endpoints require an admin account. The API is mounted at `/api`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Check that the API is running. |
| `POST` | `/api/auth/register` | Public | Create a user account. |
| `POST` | `/api/auth/login` | Public | Sign in and receive a JWT. |
| `GET` | `/api/auth/me` | Signed-in user | Get the current user's details. |
| `GET` | `/api/events` | Public | List upcoming events; supports `page` and `limit`. |
| `GET` | `/api/events/search` | Public | Filter upcoming events by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice`; supports `page` and `limit`. |
| `GET` | `/api/events/:id` | Public | Get event details. |
| `POST` | `/api/events` | Admin | Create an event. |
| `PUT` | `/api/events/:id` | Admin | Update an event. |
| `DELETE` | `/api/events/:id` | Admin | Delete an event if it has no bookings. |
| `POST` | `/api/events/:id/add-seats` | Admin | Add seats; JSON body example: `{"seats":50}`. |
| `POST` | `/api/events/:id/book` | Signed-in user | Book tickets; JSON body example: `{"tickets":2}`. |
| `GET` | `/api/bookings/me` | Signed-in user | List the current user's bookings; supports `page` and `limit`. |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel your booking before the event starts. |

## How to Run Locally

### Requirements

- Git
- Node.js 20 or later and npm 10 or later (tested with Node.js 22)
- MySQL 8 or later

### Clone the repository and install dependencies

```bash
git clone https://github.com/Mayurivpatil/Event-Ticket-Booking-System.git
cd Event-Ticket-Booking-System
npm --prefix backend install
npm --prefix frontend install
```

### Create local databases

Create one development database and a separate test database in MySQL:

```sql
CREATE DATABASE event_booking_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE event_booking_test_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Copy `backend/.env.example` to `backend/.env` and set your local values as described in [Environment Setup](#environment-setup). If needed, copy `frontend/.env.example` to `frontend/.env`.

From the `backend` directory, generate the Prisma client and apply the development migration. The test migration uses `TEST_DATABASE_URL` and must target the separate test database:

```bash
cd backend
npm run prisma:generate
npm run prisma:migrate
npm run prisma:migrate:test
cd ..
```

Create the initial admin account using the admin values in `backend/.env`:

```bash
npm run seed:admin
```

Start the backend and frontend in separate terminals from the project root:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

The backend defaults to port `5000`; the Vite development server is available at `http://localhost:5173`.

## Environment Setup

The backend loads `backend/.env`. The tracked `backend/.env.example` lists the required settings:

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend server port; defaults to `5000`. |
| `NODE_ENV` | Runtime environment. |
| `DATABASE_URL` | MySQL connection used by the application. |
| `TEST_DATABASE_URL` | Separate MySQL connection used by backend tests and test migrations. |
| `JWT_SECRET` | Secret used to sign tokens. The application requires at least 16 characters; use a unique secret of at least 32 characters. |
| `JWT_EXPIRES_IN` | Token lifetime; defaults to `1d`. |
| `CORS_ORIGIN` | Frontend origin allowed to call the API; defaults to `http://localhost:5173`. |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Account details used by the admin seed script. |

The frontend optionally reads `VITE_API_BASE_URL`; it defaults to `http://localhost:5000/api`. Keep local `.env` files private and do not commit database credentials, admin passwords, or JWT secrets. The `.env.example` files contain placeholders only.

## How to Run Tests

Run these commands from the project root. Backend tests clear and repopulate tables, so configure `TEST_DATABASE_URL` to a separate test database before running them.

```bash
# Backend tests
npm run test:backend

# Backend tests with coverage
npm --prefix backend run test:coverage

# Frontend tests
npm run test:frontend

# Frontend tests with coverage
npm --prefix frontend run test:coverage

# Lint checks
npm run lint:backend
npm run lint:frontend

# Frontend production build
npm run build:frontend
```

## Test Results

The [test report](TEST_REPORT.md) records detailed test scopes and coverage. Frontend test, lint, and build results are reported with the date of the current documentation cleanup. The backend test result in the report is historical; backend tests were not run during this cleanup because the configured test database could not be independently confirmed as separate from the development database.

## Application Screenshots

### Landing Page

![Landing Page](screenshots/01-landing-page.png)

### Registration Page

![Registration Page](screenshots/02-register-page.png)

### Login Page

![Login Page](screenshots/03-login-page.png)

### Event Details and Booking

![Event Details and Booking](screenshots/04-event-details-booking.png)

### My Bookings

![My Bookings](screenshots/05-my-bookings.png)

### Admin Dashboard

![Admin Dashboard](screenshots/06-admin-dashboard.png)

### Ticket Booking Form

![Ticket Booking Form](screenshots/07-ticket-booking-form.png)

### Upcoming Events

![Upcoming Events](screenshots/08-upcoming-events.png)

## Future Improvements

- Add a payment service and downloadable tickets with QR codes.
- Add admin reports and bulk event upload.
- Add automated browser tests and run them in GitHub Actions.
- Improve browser session security with refresh tokens or secure cookies.
