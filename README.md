# CorePress

A headless CMS built end to end: an Express + Postgres API, a React admin for writing and publishing, and a Next.js site that renders whatever the API serves. Content lives in the database, the front end is replaceable, and the API is the only contract between them.

**Live deployment:** [Public website](https://corepress-website.vercel.app) · [Admin app](https://corepress-admin.vercel.app) · [Backend health](https://corepress-backend.vercel.app/api/health) · [Python service health](https://corepress-python.vercel.app/health)

![CI](https://img.shields.io/badge/CI-lint%20%C2%B7%20types%20%C2%B7%20tests%20%C2%B7%20build-informational)
![Node](https://img.shields.io/badge/node-%3E%3D20-informational)
![License](https://img.shields.io/badge/license-MIT-informational)

---

## Recruiter quick tour

1. Open the [public blog](https://corepress-website.vercel.app/blog), browse the published posts, and open one to see the rendered article.
2. The [admin app](https://corepress-admin.vercel.app) is the authoring side of the CMS. An authorized editor can create a post, write and format its content, add categories, tags, media and SEO metadata, then save it as a draft or publish it.
3. Published content is served by the Next.js site and refreshes through incremental static regeneration (up to about 60 seconds). The [backend health endpoint](https://corepress-backend.vercel.app/api/health) reports the API and its connected services.

The admin app is protected; production passwords are intentionally not published in this repository. Demo access should be shared privately by the project owner. Editors can manage content, while user and site settings require an admin role.

### Watch it work (no login needed)

![Screen recording of the CorePress public blog: browsing the post list, filtering by the Engineering category, and opening a published article](docs/screenshots/public-site-tour.gif)

*Public site: browse the blog, filter by category, and open an article. Recorded against a local copy seeded with the repository's demo content.*

![Screen recording of the CorePress admin: viewing the dashboard, writing a new post in the rich-text editor, saving it as a draft, editing and publishing it, then seeing it on the public blog](docs/screenshots/admin-editor-tour.gif)

*Admin: dashboard, then create a post, save a draft, edit, publish, and see it on the public blog. Recorded in an isolated local copy with a throwaway account and fictional content (played at 1.5x speed); the production admin is not shown.*

## Screenshots

| Admin dashboard | Post editor |
| --- | --- |
| ![Admin dashboard](docs/screenshots/admin-dashboard.png) | ![Post editor](docs/screenshots/admin-editor.png) |

| Posts list | Public site |
| --- | --- |
| ![Posts list](docs/screenshots/admin-posts.png) | ![Public site](docs/screenshots/website-home.png) |

---

## Screenshots

| Admin dashboard | Post editor |
| --- | --- |
| ![Admin dashboard](docs/screenshots/admin-dashboard.png) | ![Post editor](docs/screenshots/admin-editor.png) |

| Posts list | Public site |
| --- | --- |
| ![Posts list](docs/screenshots/admin-posts.png) | ![Public site](docs/screenshots/website-home.png) |

---

## What's in the box

| App | Stack | Dev port | What it does |
| --- | --- | --- | --- |
| `backend/` | Express 4, TypeScript, Drizzle ORM, Postgres | 5000 | REST API, auth, RBAC, media, SEO |
| `admin/` | Vite, React 18, TypeScript, Tailwind, Tiptap | 5173 | Writing, publishing, media library, users |
| `website/` | Next.js 14 (App Router), server components | 3000 | Public blog and CMS pages, rendered from the API |
| `python-services/` | FastAPI, Pydantic | 8000 | SEO analysis and spam scoring (optional) |

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        V[Visitor]
        A[Editor or Admin]
    end

    W["website/<br/>Next.js 14<br/>server components"]
    D["admin/<br/>React + Vite<br/>SPA"]
    API["backend/<br/>Express + TypeScript<br/>/api"]
    DB[("Postgres<br/>Neon or local")]
    M["Cloudinary or<br/>Neon Object Storage"]
    PY["python-services/<br/>FastAPI<br/>SEO and spam"]

    V --> W
    A --> D
    W -- "server-side fetch, ISR" --> API
    D -- "fetch with httpOnly cookie" --> API
    API --> DB
    API -- "upload and delete" --> M
    API -. "optional" .-> PY
```

The website never calls the API from the browser: pages are server components that fetch over the network and render HTML, so content is crawlable and the API stays off the client. The admin is a SPA because it is an application, not a document.

---

## Features

**Content**
- Posts with rich text (Tiptap), slugs, excerpts, tags, categories, featured image, reading time
- Draft → published → archived, with `publishedAt` set on first publish and preserved afterwards
- Pages for static content, same editor, separate collection
- Media library backed by Cloudinary or Neon Object Storage, with a picker inside the editor
- Case-insensitive search over titles and body text, filters by status, category, author, tag and date

**Auth and permissions**
- Five roles as a weight hierarchy: `super_admin > admin > editor > author > viewer`
- `authorize(['author'])` admits authors *and everything above them*, so route guards stay short
- Authors can only edit their own posts; editors and admins can edit anyone's
- Deactivating a user revokes access on their next request, not at token expiry

**SEO**
- Per-post meta title and description, Open Graph tags, canonical URLs
- `GET /api/seo/sitemap.xml` and `GET /api/seo/robots.txt` generated from published content
- Optional Python service scores readability and keyword usage, and flags spam

**Security** — details and trade-offs in [SECURITY.md](SECURITY.md)
- Passwords hashed with bcrypt (cost 12); JWT in an httpOnly cookie, never in `localStorage`
- CSRF protection via an Origin allowlist on every state-changing request
- Rich text sanitized with `sanitize-html` **on write and on read**
- Helmet, HPP, rate limits (300 requests / 15 min, 10 logins / 15 min, 60 uploads / hour)
- Every request body validated with Zod before it reaches a controller

---

## Quick start

**Prerequisites:** Node 20+, Postgres 16 (or a Neon connection string), Python 3.12 for the optional service.

```bash
git clone https://github.com/aldanedev-create/Corepress-Clone-wordpress.git
cd Corepress-Clone-wordpress

# 1. Database + API
cd backend
cp .env.example .env          # set DATABASE_URL, JWT_SECRET, SEED_*_PASSWORD
npm install
npm run db:migrate
npm run db:seed               # 5 posts, 4 categories, 2 users
npm run dev                   # http://localhost:5000

# 2. Admin (new terminal)
cd admin
cp .env.example .env          # VITE_API_URL=/api, handled by the Vite proxy
npm install
npm run dev                   # http://localhost:5173

# 3. Website (new terminal)
cd website
cp .env.example .env          # NEXT_PUBLIC_API_URL=http://localhost:5000/api
npm install
npm run dev                   # http://localhost:3000

# 4. Optional: SEO service
cd python-services
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

Or with Docker: `docker compose up` starts Postgres, the API, both front ends and the Python service, and runs migrations on boot.

> **JWT_SECRET is not optional.** In production the API refuses to start if it is missing, shorter than 32 characters, or still the example value. Generate one with `openssl rand -base64 48`.

### Environment variables

| Variable | Where | Required | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | backend | yes | Use the **pooled** Neon string in serverless |
| `JWT_SECRET` | backend | yes | 32+ chars, no default |
| `CLIENT_URL` / `ADMIN_URL` | backend | yes | CORS and CSRF allowlist; no domains hardcoded |
| `CLOUDINARY_*` | backend | for uploads | Cloud name, key, secret, folder |
| `MAX_FILE_SIZE_MB` | backend | no | Default 4 — must stay under Vercel's 4.5 MB body limit |
| `PYTHON_SERVICE_URL` | backend | no | Leave empty to disable the SEO service |
| `VITE_API_URL` | admin | yes | `/api` in dev (proxy), full backend URL in production |
| `VITE_SITE_URL` | admin | no | Public website base URL for post/page preview links; defaults to `http://localhost:3000` |
| `NEXT_PUBLIC_API_URL` | website | yes | Include the `/api` suffix |
| `NEXT_PUBLIC_SITE_URL` | website | yes | Canonical URL for metadata |

Full list with defaults: [`backend/.env.example`](backend/.env.example), [`admin/.env.example`](admin/.env.example), [`website/.env.example`](website/.env.example), [`python-services/.env.example`](python-services/.env.example).

---

## Tests

```bash
cd backend          && npm test        # 24 tests
cd admin            && npm run lint && npm run type-check && npm run build
cd website          && npm run build
cd python-services  && pytest          # 16 tests
```

What the backend suite actually covers:

| File | Tests | Covers |
| --- | --- | --- |
| `auth.test.ts` | 9 | Login, cookie issuance, wrong password, inactive user, logout |
| `posts.test.ts` | 8 | CRUD, sanitization on write, pagination shape |
| `rbac.test.ts` | 7 | Role hierarchy, ownership rules, 401 vs 403 |

`docs/test-plan.md` lists what is deliberately untested (UI flows, Cloudinary, live Vercel behaviour) and why.

---

## Deployment

Three Vercel projects from one repository, plus a Neon database:

1. **Neon** — create the database, copy the pooled connection string
2. **Backend** (`backend/`, all routes → `api/index.ts`) — deploy first, then run migrations
3. **Admin** (`admin/`) and **Website** (`website/`) — each needs the backend URL
4. **Backend again** — update `CLIENT_URL` and `ADMIN_URL` to the deployed front-end URLs so CORS and the CSRF allowlist accept them

The step-by-step version, including cookie behaviour across `*.vercel.app` subdomains and the post-deploy checklist, is in [docs/deployment-guide.md](docs/deployment-guide.md).

---

## Design decisions worth explaining

**Cookies instead of bearer tokens.** A JWT in `localStorage` is readable by any injected script. The token here lives in an httpOnly cookie, so XSS cannot exfiltrate it. The cost is CSRF exposure, which is why every non-GET request checks `Origin` against an allowlist shared with the CORS config (`backend/src/middleware/security.ts`).

**Sanitize on write *and* read.** Sanitizing only on write means a compromised or buggy write path silently persists script tags. Doing both is cheap and removes the class of bug (`backend/src/utils/sanitize.ts`).

**Roles as weights, not sets.** `hasRole(userRole, ['admin'])` compares weights, so adding a role later does not require editing every route. The alternative — an explicit list per endpoint — reads fine until you add `super_admin` and forget twelve call sites.

**Category counts as a grouped aggregate.** A correlated subquery returned `0` for every category because the column references were unqualified. It is now a single grouped count joined in, which is also faster than N subqueries.

**HTML at the editor boundary.** Tiptap speaks ProseMirror JSON, but the API stores HTML — one representation, already sanitized, that the Next.js site can render without a renderer library. The editor serialises with `getHTML()` and the API validates a string.

---

## What I'd build next

Honest list, roughly in the order I would do it:

1. **Role-aware buttons, not just role-aware menus.** Sections are hidden by role, but individual actions (delete, publish) still assume the viewer can use them. The API rejects them correctly; the UI should not offer them.
2. **Image variants.** Cloudinary can resize on delivery; the site currently requests the original.
3. **Preview deployments.** Draft preview needs a signed preview URL and a Next.js draft mode toggle.
4. **Optimistic concurrency.** Two editors saving the same post silently overwrite each other. An `updatedAt` check would surface it.
5. **Audit log.** `activity_log` rows exist in the schema; nothing writes to them yet.
6. **End-to-end tests.** Playwright against the real stack — the flows I tested by hand (create, publish, render) should be automated.

---

## Dev tooling (optional)

I used [XERJ](https://xerj.org) as a local code index while working on this repository. Nothing in the build depends on it — skip this section unless you want semantic search over the codebase.

```bash
curl -fsSL https://xerj.org/get | sh
xerj --detach --insecure --embed-mode lexical --data-dir ~/xerj-data
xerj autoindex .
xerj search "where is the CSRF origin check"
```

`--embed-mode lexical` keeps it offline and CPU-only; the neural embedder downloads model weights and is not needed for keyword-style lookups.

---

## Repository layout

```
backend/            Express API
  src/controllers/  request handlers
  src/routes/       route tables + authorize() guards
  src/db/           Drizzle schema, migrations, seed
  src/middleware/   auth, roles, validation, security
  src/__tests__/    Jest + Supertest
  api/index.ts      Vercel serverless entry
admin/              React admin (Vite)
website/            Next.js public site
python-services/    FastAPI SEO/spam service
docs/               deployment guide, database design, test plan
```

---

## Licence

MIT — see [LICENSE](LICENSE). All application code was written for this project; third-party dependencies are used as published packages and listed in [NOTICE](NOTICE).
