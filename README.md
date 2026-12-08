# College Event Management System

FastAPI + MongoDB API and a Next.js frontend for event registration, QR tickets, volunteer check-in, and admin reporting.

## Requirements and local setup

Requirements: Python 3.10+, Node.js 20+, npm, and MongoDB (local or hosted).

From the repository root in PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env.local
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload
```

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend: `http://localhost:3000` · API: `http://localhost:8000` · health: `http://localhost:8000/api/health`.

## Environment

Copy [backend/.env.example](./backend/.env.example) and [frontend/.env.example](./frontend/.env.example). Backend variables: `MONGO_URI`, `JWT_SECRET` (random, at least 32 characters), `JWT_ALGORITHM`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `FRONTEND_URL` (deployed frontend origin; comma-separated origins accepted; localhost:3000 always allowed), and `ADMIN_SEED_EMAIL/PASSWORD` and `VOLUNTEER_SEED_EMAIL/PASSWORD` for seeding. Frontend variable: `NEXT_PUBLIC_API_URL` (backend origin without `/api`). This value is embedded during the frontend build. Never use sample credentials in production or commit real `.env` files.

## Deploy backend on Render

Create a Render Web Service from the repository. Set Root Directory to `backend`, Build Command to `pip install -r requirements.txt`, Start Command to `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and health check path to `/api/health`. Configure `MONGO_URI`, a strong `JWT_SECRET`, `JWT_ALGORITHM=HS256`, `ACCESS_TOKEN_EXPIRE_MINUTES=60`, and `FRONTEND_URL=https://<frontend-domain>`. Add seed variables only when intentionally seeding that database.

See Render's [Web Services](https://render.com/docs/web-services) and [FastAPI deploy guide](https://render.com/docs/deploy-fastapi).

## Deploy frontend

### Vercel

Import the repository as a project with Root Directory `frontend`. Keep the detected Next.js build settings and set `NEXT_PUBLIC_API_URL=https://<render-service>.onrender.com` for Production (and Preview if needed). After deployment, set the backend `FRONTEND_URL` to the exact Vercel production origin and redeploy the backend. See Vercel's [monorepo settings](https://vercel.com/docs/monorepos/monorepo-faq) and [environment variables](https://vercel.com/docs/environment-variables).

### Cloudflare Pages

The Next.js config enables static export with `output: "export"`; API requests run in the browser. Create a Pages project with root directory `frontend`, preset **Next.js (Static HTML Export)**, build command `npm run build`, and output directory `out`. Set build variable `NEXT_PUBLIC_API_URL=https://<render-service>.onrender.com`. After deployment, set backend `FRONTEND_URL` to the exact Pages origin (e.g. `https://<project>.pages.dev`) and redeploy. See Cloudflare's [Next.js static export guide](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/).

## Demo seed

Run `python seed.py` from `backend` to add an admin, a volunteer, and two upcoming events. It is safe to rerun and does not overwrite existing records. Local demo credentials are in [backend/.env.example](./backend/.env.example); change them before using a shared database. Admins land at `/admin`, volunteers at `/scanner`, students at `/dashboard`. Camera scanning requires HTTPS in production (localhost is allowed for local development).

