# NK Constructions backend

TypeScript Node.js API backed by MySQL / MariaDB (migrated from MongoDB in Dec 2026). Handles contact enquiries plus
admin CMS for products and blog posts.

## Setup

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create `.env.local` (only env file used):

   ```
   PORT=4001
   DATABASE_URL=mysql://nk:password@127.0.0.1:3306/nk_construction
   JWT_SECRET=change-me
   SUPERADMIN_EMAIL=superadmin@nkconstructions.com
   SUPERADMIN_PASSWORD=SuperAdmin@123
   FRONTEND_ORIGIN=http://localhost:5173
   NODE_ENV=development
   ```

3. Create the database (`CREATE DATABASE nk_construction CHARACTER SET utf8mb4;`), then:

   ```powershell
   npm run dev
   ```

API: `http://localhost:4001` — health: `http://localhost:4001/api/health`

On startup (and on the first API request), the backend creates the tables if needed (src/db/schema.ts) and checks for the
superadmin. If missing, it creates one from:

- `SUPERADMIN_EMAIL`
- `SUPERADMIN_PASSWORD`

Locally those come from `.env.local`. On Vercel, set the same keys in the
project Environment Variables.

Default login (if you keep the sample values):

- Email: `superadmin@nkconstructions.com`
- Password: `SuperAdmin@123`

## Production (Hostinger VPS)

Pushing to `main` runs `.github/workflows/deploy-vps.yml`: GitHub builds the frontend and the API and
publishes them as the `vps-latest` release. The VPS installs it within ~2 minutes (pm2 app `nk`,
port 4101, settings in `/var/www/apps/nk/shared/.env.local`, uploads in `/var/www/apps/nk/shared/uploads`).

One-time data copy from MongoDB: `scripts/migrate-from-mongo.mjs` (see the comment at the top).
