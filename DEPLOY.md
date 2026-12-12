# Deploy: Railway (backend + MySQL) + Vercel (frontend)

You will end up with:
- **API**: `https://<something>.up.railway.app/api` (Laravel + MySQL on Railway)
- **App**: `https://<something>.vercel.app` (Next.js on Vercel)

Both redeploy automatically on every push to `main`.

> **हिंदी में संक्षेप:** पहले Railway पर MySQL और backend लगाइए (Step 1), उसका URL लेकर Vercel पर frontend लगाइए (Step 2),
> फिर Vercel का URL Railway के `CORS_ALLOWED_ORIGINS` में डालिए (Step 3)। हर step में सिर्फ़ website पर clicks और copy-paste है।

---

## Step 1 — Railway: MySQL + Laravel API

1. Go to **railway.com** → sign in with GitHub → **New Project**.
2. Click **+ Create → Database → MySQL**. Wait until it is running.
3. Click **+ Create → GitHub Repo** → choose **KAMALr80/POS-medical**.
   (If the repo is not listed, click *Configure GitHub App* and allow access to it.)
4. Open the new service → **Settings**:
   - **Root Directory**: `backend`
   - (Builder is picked up from `backend/railway.json` → Dockerfile, health check `/up`.)
   - **Networking → Generate Domain** → copy the URL, e.g. `https://pos-medical-production.up.railway.app`
5. Open **Variables** → **Raw Editor** and paste (replace the two placeholder values):

   ```env
   DB_CONNECTION=mysql
   DB_URL=${{MySQL.MYSQL_URL}}
   APP_KEY=base64:REPLACE_WITH_A_KEY
   APP_URL=https://pos-medical-production.up.railway.app
   ADMIN_PASSWORD=REPLACE_WITH_A_STRONG_PASSWORD
   CORS_ALLOWED_ORIGINS=*
   ```
   - `${{MySQL.MYSQL_URL}}` is a Railway reference: it is filled in from the MySQL service automatically
     (if your database service has a different name, use that name instead of `MySQL`).
   - **APP_KEY**: any random 32-byte key, e.g. run `php artisan key:generate --show` locally, or generate one
     with `openssl rand -base64 32` and prefix it with `base64:`.
   - **ADMIN_PASSWORD** becomes the password of the three demo logins
     (admin@ / pharmacist@ / cashier@medipos.test). Don't leave it as `password` on a public server.
6. Deploy. On first start the container waits for MySQL, runs migrations and loads the demo data
   (only when the database is empty — later deploys keep your data).
7. Check: open `https://<your-railway-domain>/up` → should show a green "Application up" page.

## Step 2 — Vercel: Next.js frontend

1. Go to **vercel.com** → sign in with GitHub → **Add New… → Project** → import **KAMALr80/POS-medical**.
2. **Root Directory**: click *Edit* → select `frontend`. Framework is detected as **Next.js**.
3. **Environment Variables**:

   | Name | Value |
   |------|-------|
   | `NEXT_PUBLIC_API_URL` | `https://<your-railway-domain>/api` |

4. **Deploy**. Copy the URL Vercel gives you, e.g. `https://pos-medical.vercel.app`.

> `NEXT_PUBLIC_API_URL` is baked in at build time. If you change it later, redeploy the Vercel project.

## Step 3 — lock CORS to your frontend

Back in Railway → backend service → **Variables**:
```env
CORS_ALLOWED_ORIGINS=https://pos-medical.vercel.app
```
(comma-separate several origins, e.g. if you add a custom domain). Railway redeploys automatically.

## Done — test it
Open the Vercel URL → log in as `admin@medipos.test` with your `ADMIN_PASSWORD` → bill something on **POS Billing**.

Camera barcode scanning needs HTTPS — both Vercel and Railway URLs are HTTPS, so it works on phones too.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Login page says *Failed to fetch* | `NEXT_PUBLIC_API_URL` wrong (must end in `/api`, must be `https://`) or CORS origin doesn't match the Vercel URL exactly (no trailing slash). Redeploy Vercel after changing the variable. |
| Railway deploy keeps restarting, log shows *Database not reachable* | `DB_URL` reference name doesn't match the MySQL service name; MySQL service not running. |
| 500 errors from API | Railway → backend → **Logs** (Laravel logs go to stderr). Missing `APP_KEY` is the usual cause. |
| Want to start over with fresh demo data | Delete and recreate the MySQL service in Railway (this erases all data). |

## Custom domain (optional)
- Vercel → Project → **Settings → Domains** (e.g. `pos.yourpharmacy.in`).
- Railway → backend → **Settings → Networking → Custom Domain** (e.g. `api.yourpharmacy.in`).
- Then update `NEXT_PUBLIC_API_URL` (Vercel, redeploy) and `CORS_ALLOWED_ORIGINS` (Railway).

## Production notes
- The API runs with PHP's built-in server using 4 workers — fine for a single store. For many concurrent
  counters, move to PHP-FPM + Nginx or Laravel Octane.
- Back up the database regularly (Railway → MySQL → **Backups**).
