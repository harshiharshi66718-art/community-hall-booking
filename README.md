# CivicSpace — Community Hall Booking & Management System

A full-stack web application for discovering municipal and neighborhood community halls, verifying real-time slot availability, submitting booking requests, and managing approvals with conflict-free scheduling.

## Architecture & Tech Stack

- **Frontend**: React 18, Vite, Tailwind CSS, Lucide Icons, Chart.js (`react-chartjs-2`)
- **Backend**: Node.js, Express 5, JWT Authentication (`jsonwebtoken`), Password Hashing (`bcryptjs`), File Uploads (`multer`)
- **Database**: Persistent SQLite (`node:sqlite`) stored at `data/community_hall.db` with foreign keys, WAL mode, and atomic transactions for overlap prevention.

## Accounts
- **Live site** (`NODE_ENV=production`): only the administrator from `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- **Local development**: sample accounts are seeded (see `server/db.js`). Set `VITE_ENABLE_DEMO=true` when building to show one-click demo buttons. Never do this on a public site.

To put the site online, see [DEPLOY.md](DEPLOY.md). Node.js 22.13 or newer is required.

## Setup & Execution Instructions

1. **Install dependencies** (already installed if running from this workspace):
   ```bash
   npm install
   npm --prefix client install
   ```

2. **Build the frontend & start the production server** (serves both the React UI and Express API on port `5000`):
   ```bash
   npm run build
   npm start
   ```
   Then open **http://localhost:5000** in your browser.

3. **Development mode** (run backend and Vite dev server separately):
   - Terminal 1 (API): `npm run server` (runs on `http://localhost:5000`)
   - Terminal 2 (Frontend): `npm run client` (runs on `http://localhost:5173` with API proxy)

4. **Run automated E2E API & Database tests**:
   ```bash
   node tests/e2e-verify.js
   ```

## Key Features Implemented

- **User Portal**: Registration, login/logout, analytics dashboard, hall search & filtering (by name, location, availability, capacity, facilities), detailed hall view with live slot conflict checking, booking submission & printable confirmation, booking history, and permitted cancellations.
- **Admin Console**: Role-protected login, KPI dashboard with interactive Doughnut & Bar charts, full hall CRUD with photo upload & availability control, booking approval/rejection with atomic overlap prevention, user directory, and filterable booking reports with CSV export and print support.
