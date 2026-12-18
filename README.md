# Event Ticket Booking System

## About the Project

Event Ticket Booking System is a web application for finding events and booking tickets. Visitors can browse events before signing in. Registered users can book tickets and view or cancel their bookings. Admins can add and manage events and seats.

Source code: [GitHub repository](https://github.com/Mayurivpatil/Event-Ticket-Booking-System).

The backend uses database transactions when booking and cancelling tickets. This helps prevent the system from selling too many seats or restoring seats more than once. A booking also keeps the ticket price that applied when it was made.

## Main Features

- Register and sign in with a secure password and JSON Web Token (JWT).
- Browse upcoming events, view event details, and search by name, venue, category, dates, and price.
- Use pages of results when browsing events and bookings.
- Book available tickets and see the booking total in Indian rupees (INR).
- View and cancel your own bookings before the event starts.
- Let admins create, update, and delete events, and add seats.
- Require unique event codes, normalized to uppercase.
- Restrict admin actions to admin accounts. New registrations cannot assign themselves the admin role.
- Protect seat counts during simultaneous bookings and cancellations with database transactions.
- Use responsive pages, form validation, confirmation dialogs, and notifications.

## Technologies Used

| Area             | Technology                    | What it does                                              |
| ---------------- | ----------------------------- | --------------------------------------------------------- |
| Frontend         | React, JavaScript             | Builds the pages from reusable interface components.      |
| Frontend tooling | Vite                          | Runs the local frontend and creates the production build. |
| Web basics       | HTML5, CSS3                   | Provide the page structure and styling.                   |
| Styling          | Tailwind CSS                  | Helps apply styles using utility classes.                 |
| Page navigation  | React Router                  | Moves between pages in the frontend.                      |
| API requests     | Axios                         | Sends requests from the frontend to the backend.          |
| Backend          | Node.js, Express.js           | Runs the server and provides the API.                     |
| Database access  | Prisma ORM                    | Reads and updates MySQL data from JavaScript.             |
| Database         | MySQL                         | Stores users, events, and bookings.                       |
| Authentication   | JWT, bcrypt                   | JWT identifies signed-in users; bcrypt hashes passwords.  |
| Backend tests    | Jest, Supertest               | Test backend code and HTTP API requests.                  |
| Frontend tests   | Vitest, React Testing Library | Test frontend components and user interactions.           |

The project uses React 19, Vite 6, Tailwind CSS 3, React Router 7, Express 4, and Prisma 6. The test tools and other dependencies are listed in the frontend and backend `package.json` files.

## Project Structure

```text
Event-Ticket-Booking-System/
├── backend/
│   ├── prisma/              # Database schema, migrations, and admin seeder
│   ├── src/
│   │   ├── config/          # Environment and database setup
│   │   ├── controllers/     # API request handlers
│   │   ├── middleware/      # Authentication, access checks, and errors
│   │   ├── routes/          # API route definitions
│   │   ├── services/        # Application rules and database operations
│   │   └── validators/      # Request validation
│   └── tests/               # Jest and Supertest tests
├── frontend/
│   └── src/
│       ├── components/      # Shared interface parts
│       ├── context/         # Shared authentication and notification state
│       ├── pages/           # Application pages
│       ├── services/        # Axios client and API calls
│       ├── tests/           # Vitest and React Testing Library tests
│       └── utils/           # Currency, date, and error helpers
├── screenshots/             # Application screenshots
├── README.md
└── TEST_REPORT.md
```

## Database Design

The Prisma schema defines three main tables:

| Table      | What it stores                                                                                                        |
| ---------- | --------------------------------------------------------------------------------------------------------------------- |
| `users`    | Name, unique email, password hash, role (`USER` or `ADMIN`), and timestamps.                                          |
| `events`   | Unique event code, name, venue, category, date and time, ticket price, and available seats.                           |
| `bookings` | User and event IDs, ticket count, total price at booking time, booking time, and status (`CONFIRMED` or `CANCELLED`). |

Prices use MySQL `DECIMAL(10, 2)`. The schema has indexes for common event searches and booking lookups. A booking belongs to a user and an event.

## API Endpoints

Event listing, search, and event details are public so visitors can browse before signing in. Booking actions require a signed-in user. Event management requires an admin account.

| Method   | Endpoint                    | Access         | Description                                                                                                                     |
| -------- | --------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/api/health`               | Public         | Check that the API is running.                                                                                                  |
| `POST`   | `/api/auth/register`        | Public         | Create a user account.                                                                                                          |
| `POST`   | `/api/auth/login`           | Public         | Sign in and receive a JWT.                                                                                                      |
| `GET`    | `/api/auth/me`              | Signed-in user | Get the current user's details.                                                                                                 |
| `GET`    | `/api/events`               | Public         | List upcoming events. Supports `page` and `limit`.                                                                              |
| `GET`    | `/api/events/search`        | Public         | Search using `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, and `maxPrice`; also supports `page` and `limit`. |
| `GET`    | `/api/events/:id`           | Public         | Get one event's details.                                                                                                        |
| `POST`   | `/api/events`               | Admin          | Create an event. Event codes must be unique.                                                                                    |
| `PUT`    | `/api/events/:id`           | Admin          | Update an event.                                                                                                                |
| `DELETE` | `/api/events/:id`           | Admin          | Delete an event. Returns a conflict if the event has bookings.                                                                  |
| `POST`   | `/api/events/:id/add-seats` | Admin          | Add seats to an event with a JSON body such as `{"seats":50}`.                                                                  |
| `POST`   | `/api/events/:id/book`      | Signed-in user | Book tickets with a JSON body such as `{"tickets":2}`.                                                                          |
| `GET`    | `/api/bookings/me`          | Signed-in user | List the current user's bookings. Supports `page` and `limit`.                                                                  |
| `POST`   | `/api/bookings/:id/cancel`  | Booking owner  | Cancel your booking before the event starts.                                                                                    |

## How to Run the Project Locally

### Requirements

- Git
- Node.js 20 or later and npm 10 or later (the project was tested with Node.js 22)
- MySQL 8 or later

### Clone the project and install packages

```bash
git clone https://github.com/Mayurivpatil/Event-Ticket-Booking-System.git
cd Event-Ticket-Booking-System
npm --prefix backend install
npm --prefix frontend install
```

### Set up the database and environment files

1. Create a development database and a separate test database in MySQL. For example:

   ```sql
   CREATE DATABASE event_booking_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE event_booking_test_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Copy `backend/.env.example` to `backend/.env` and set the values for your machine. Keep this file private and do not commit it.
3. Configure `DATABASE_URL` for the development database and `TEST_DATABASE_URL` for the separate test database. Use your own local MySQL connection details.
4. Set a private `JWT_SECRET` and the admin details used by the seed script. Use a unique secret of at least 32 characters. Do not put real passwords in committed files.
5. If needed, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL`. The example points to the local backend API.

### Run database migrations and create the admin account

From the project root, run the backend's migration scripts:

```bash
cd backend
npm run prisma:generate
npm run prisma:migrate
npm run prisma:migrate:test
cd ..
npm run seed:admin
```

The seed script reads the admin name, email, and password from `backend/.env` and hashes the password before saving it. The test migration uses `TEST_DATABASE_URL`; keep that database separate from the development database.

### Start the backend and frontend

Open two terminals in the project root:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

The backend uses port `5000` by default. Vite serves the frontend at `http://localhost:5173`.

## Environment Setup

The backend reads `backend/.env`. Its example file lists these settings:

| Variable                                      | Purpose                                                                                                                     |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                                        | Backend server port. Defaults to `5000`.                                                                                    |
| `NODE_ENV`                                    | Runtime environment.                                                                                                        |
| `DATABASE_URL`                                | MySQL connection for the application.                                                                                       |
| `TEST_DATABASE_URL`                           | Separate MySQL connection for backend tests and test migrations.                                                            |
| `JWT_SECRET`                                  | Secret used to sign tokens. The application requires at least 16 characters; use a unique secret of at least 32 characters. |
| `JWT_EXPIRES_IN`                              | How long a token remains valid.                                                                                             |
| `CORS_ORIGIN`                                 | Frontend origin allowed to call the API.                                                                                    |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Details used to create the initial admin account.                                                                           |

Do not share or commit database credentials, admin passwords, or JWT secrets. The frontend setting `VITE_API_BASE_URL` is used to choose the API address.

## How to Run Tests

Run these commands from the project root. Set up the test database and run its migration before running the backend tests.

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
```

## Test Results

The results recorded in [TEST_REPORT.md](TEST_REPORT.md) are:

- **Frontend, latest review:** 6 test files and 19 tests passed. Coverage: 72.45% statements, 71.08% branches, 58.15% functions, and 74.33% lines.
- **Backend, previous run:** 4 test suites and 70 tests passed. Coverage: 93.96% statements, 84.69% branches, 97.14% functions, and 93.83% lines. Backend tests were not rerun in the latest review because the test database could not be independently confirmed as safe to clear.
- Backend and frontend lint checks passed in the latest review, and the frontend production build passed.
- Tests cover authentication and access rules, event search and management, booking and cancellation, concurrent seat updates, price preservation, and transaction rollback.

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

## My AI Usage

I used AI tools during development and while preparing this project. I reviewed the generated code, ran tests, and checked the application instead of accepting suggestions without review.

- **Google Antigravity:** I used Antigravity during the initial development. It helped me understand the requirements, implement features, write tests, and work on the application step by step.
- **GitHub Copilot:** I used GitHub Copilot in VS Code to continue working on the project, review code, fix issues, and check the final documentation and GitHub submission details.
- **ChatGPT:** I used ChatGPT to understand technical ideas and plan tasks.

These tools helped me learn unfamiliar parts of the project and work more quickly. I still needed to review the code and verify the results.

## Future Improvements

- Add a payment service and a way to create downloadable tickets with QR codes.
- Add admin reports and bulk event upload.
- Add automated browser tests and run them in GitHub Actions.
- Improve browser session security with refresh tokens or secure cookies.
