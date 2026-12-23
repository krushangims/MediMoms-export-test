# MediMoms — AI-Powered Maternal and Child Healthcare Platform

MediMoms is a secure web application supporting pregnant women, mothers, and healthcare professionals with appointment management, health records, AI-powered documentation, and personalized care plans.

## Tech Stack

- **Backend:** FastAPI, SQLAlchemy, PostgreSQL
- **Frontend:** React, Vite
- **Database:** PostgreSQL

## Getting Started

**Extract the ZIP** and open the project folder.

### Step 1: Environment Variables

Create a `.env` file in the backend directory with the following keys:

- `APP_NAME` — Application name (e.g., MediMoms)
- `APP_ENV` — Environment (e.g., production)
- `DEBUG` — Enable debug mode (`true`/`false`)
- `SECRET_KEY` — Random string for app security
- `DATABASE_URL` — PostgreSQL connection string
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` — Database connection details
- `JWT_SECRET_KEY` — Secret for JWT tokens
- `JWT_ALGORITHM` — JWT algorithm (e.g., HS256)
- `ACCESS_TOKEN_EXPIRE_MINUTES` — Access token expiry (minutes)
- `REFRESH_TOKEN_EXPIRE_DAYS` — Refresh token expiry (days)
- `CORS_ORIGINS` — Allowed frontend origins (e.g., http://localhost:3000)

### Step 2: Install & Run Backend

1. Open a terminal in the `backend` directory.
2. Install dependencies:
   ```
   pip install -r requirements.txt
   ```
3. Start the backend server:
   ```
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
4. API docs available at: [http://localhost:8000/docs](http://localhost:8000/docs)

### Step 3: Install & Run Frontend

1. Open a terminal in the `frontend` directory.
2. Install dependencies:
   ```
   npm install
   ```
3. Start the frontend:
   ```
   npm run dev
   ```
4. Access the app at: [http://localhost:3000](http://localhost:3000)

## Deployment

To deploy with Docker:

1. Build and start all services:
   ```
   docker-compose up --build
   ```
2. The backend will be available at `http://localhost:8000`, and the frontend at `http://localhost:3000`.

## Compliance

- HIPAA (USA healthcare privacy)
- DPDP (India Digital Personal Data Protection)
- PIPEDA (Canada privacy)
- UK GDPR (UK data protection)
## Demo logins

Created when the app starts with `SEED_DEMO_DATA=true`, one per seeded patients record, each seeing only their own demo data.

| Email | Role |
|---|---|
| `ayesha.khan@medimoms.example.com` | patient |
| `maria.santos@medimoms.example.com` | patient |
| `lina.chen@medimoms.example.com` | patient |
| `nadia.abbas@medimoms.example.com` | patient |
| `emily.roberts@medimoms.example.com` | patient |
| `sofia.santos@medimoms.example.com` | doctor |

Password for every demo login: `SEED_USER_PASSWORD` in `.env` (default `DemoUser123!`). Change it before sharing the app.
