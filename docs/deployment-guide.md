# Deployment guide

Three Vercel projects plus a Neon database. Everything below fits in free tiers.

```
website (Next.js)  ─┐
admin   (Vite)     ─┼─→  backend (Express)  ─→  Neon Postgres
                    │            │
                    └────────────┴─→  python-services (FastAPI, optional)
                                     └─→  Cloudinary (media)
```

## 0. Prerequisites

- A [Neon](https://neon.tech) account (free tier: one project, 0.5 GB storage).
- A [Vercel](https://vercel.com) account (free tier: 100 GB bandwidth, 100 GB-h functions).
- A [Cloudinary](https://cloudinary.com) account (free tier: 25 GB storage) — only needed if you upload media.
- This repository pushed to GitHub.

## 1. Create the database (Neon)

1. Create a project in the region closest to your Vercel functions.
2. Copy **both** connection strings. Use the **pooled** one (`...-pooler...`) for the API.
3. Add `?sslmode=require` if it is not already present.

```bash
cd backend
cp .env.example .env          # fill DATABASE_URL, JWT_SECRET, SEED_* values
npm install
npm run db:migrate            # applies migrations/0000_init.sql
npm run db:seed               # admin + demo editor + sample content
```

`db:seed` requires `SEED_ADMIN_PASSWORD` and `SEED_DEMO_PASSWORD` (minimum 8 characters).
It is idempotent, so it is safe to run again.

## 2. Deploy the backend first

The front ends call the API at build time, so it must exist before they build.

| Setting | Value |
| --- | --- |
| Framework preset | Other |
| Root directory | `backend` |
| Build command | `npm run build` |
| Output directory | leave empty |

Environment variables (Production **and** Preview):

```
DATABASE_URL          postgresql://...-pooler.../corepress?sslmode=require
JWT_SECRET            48+ random chars  (openssl rand -base64 48)
JWT_EXPIRES_IN        7d
CLIENT_URL            https://<website>.vercel.app
ADMIN_URL             https://<admin>.vercel.app
CLOUDINARY_CLOUD_NAME <from Cloudinary dashboard>
CLOUDINARY_API_KEY    <from Cloudinary dashboard>
CLOUDINARY_API_SECRET <from Cloudinary dashboard>
CLOUDINARY_FOLDER     corepress
MAX_FILE_SIZE_MB      4
NODE_ENV              production
```

Leave `PYTHON_SERVICE_URL` unset until step 4; the API works without it.

Verify: `https://<backend>.vercel.app/api/health` returns `200` with `"database": true`.

`vercel.json` routes every path to `api/index.ts`, which exports the Express app.
There is no `app.listen()` and no signal handler on the serverless path.

## 3. Deploy the front ends

**Website** (`website/`):

```
NEXT_PUBLIC_API_URL   https://<backend>.vercel.app/api
NEXT_PUBLIC_SITE_URL  https://<website>.vercel.app
```

**Admin** (`admin/`):

```
VITE_API_URL   https://<backend>.vercel.app/api
VITE_SITE_NAME CorePress
```

`admin/vercel.json` rewrites every path to `index.html`; without it a refresh on
`/posts` would 404, because those routes only exist in the browser.

After both are live, go back to the backend project and set `CLIENT_URL` /
`ADMIN_URL` to the real front-end URLs, then redeploy the backend. CORS and the
CSRF origin check both read those two variables — there are no hardcoded domains.

### Cookies across vercel.app subdomains

`*.vercel.app` is on the public suffix list, so two projects on different
subdomains are treated as **cross-site**. The session cookie is therefore
`SameSite=None; Secure` in production, and every mutating request is checked
against the origin allowlist (`backend/src/middleware/security.ts`).

With custom domains on the same registrable domain (for example `cms.example.com`
and `api.example.com`), set `COOKIE_DOMAIN=.example.com` and the cookie becomes
first-party again.

## 4. Optional: deploy the Python service

`python-services/` is a FastAPI app with two endpoints (`/seo/analyze`,
`/spam/check`) plus `/health`. It is optional: the API falls back to a local
scoring implementation when it is unreachable.

Vercel:

1. New project, root directory `python-services`.
2. `api/index.py` re-exports the ASGI `app`; `vercel.json` routes everything to it.
3. Set `ALLOWED_ORIGINS=https://<backend>.vercel.app`.
4. Copy the deployment URL into the backend's `PYTHON_SERVICE_URL` and redeploy the backend.

Any container host (Render, Fly, Railway) works too:

```bash
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port "$PORT"
```

## 5. Media uploads

Uploads stream from memory to Cloudinary; nothing touches disk (Vercel's
filesystem is read-only). Vercel caps request bodies at **4.5 MB**, so
`MAX_FILE_SIZE_MB` must stay at 4 or lower, and the admin rejects larger files
before uploading. For bigger assets, upload to Cloudinary directly and paste the
URL into the media library.

## 6. Post-deploy checks

```bash
curl -s https://<backend>.vercel.app/api/health
curl -s "https://<backend>.vercel.app/api/posts?limit=1"
curl -s https://<backend>.vercel.app/api/seo/sitemap.xml | head
```

- Sign in to the admin with the seeded admin account.
- Sign in as the demo editor: it can create and publish a post, and Users/Settings are absent from its sidebar.
- Publish a post and check it appears on the website within a minute (ISR revalidate is 60s).

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `Invalid environment configuration` in logs | Missing `DATABASE_URL` or `JWT_SECRET` | Add the variable and redeploy |
| Login succeeds but `/auth/me` returns 401 | Cookie blocked as third-party | Check `ADMIN_URL` matches the browser origin exactly, or set `COOKIE_DOMAIN` |
| `Request blocked: origin not allowed` | Origin not in `CLIENT_URL`/`ADMIN_URL` | Update the env vars and redeploy |
| `relation "posts" does not exist` | Migrations never ran | `npm run db:migrate` against the Neon URL |
| Uploads fail with 413 | File above Vercel's 4.5 MB limit | Lower `MAX_FILE_SIZE_MB`, compress the file |
| Website builds with empty content | API unreachable at build time | Deploy the backend first, then redeploy the website |
