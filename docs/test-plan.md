# Test plan

What is covered today, and what is deliberately not.

## Backend — Jest + supertest (`backend/src/__tests__`)

Runs against a real Postgres database (`TEST_DATABASE_URL`, default
`postgresql://postgres:postgres@localhost:5432/corepress_test`). Migrations are
applied once in `globalSetup`, then tables are truncated.

| Suite | Covers |
| --- | --- |
| `auth.test.ts` | wrong password, unknown email (no account enumeration), inactive account, httpOnly/SameSite cookie flags, no JWT in the response body, `/auth/me`, logout clears the cookie, payload validation, registration requires a session |
| `rbac.test.ts` | anonymous writes blocked, viewer cannot create posts, author cannot list users, role hierarchy admits admins, authors cannot delete other authors' posts, only super admins grant super admin |
| `posts.test.ts` | slug generation and de-duplication, HTML sanitization (`<script>`, `onclick`), validation errors, malformed UUID, update/publish/delete lifecycle, drafts hidden from anonymous readers, pagination, search excludes drafts |

Run:

```bash
cd backend
npm test            # needs Postgres running and TEST_DATABASE_URL
```

## Python service — pytest (`python-services/tests`)

| Suite | Covers |
| --- | --- |
| `test_health.py` | health payload, root endpoint |
| `test_seo.py` | well-formed article scores well, thin content flagged, missing keyword is an error, keyword stuffing penalised, `<script>` ignored in word counts, empty payload rejected (422) |
| `test_spam.py` | clean text passes, obvious spam flagged with reasons, link flood, short submissions, staff impersonation, score cap, configurable threshold, empty payload rejected |

```bash
cd python-services
pip install -r requirements-dev.txt
pytest
```

## Front ends

`admin` and `website` are covered by type-checking and a production build in CI
(`tsc --noEmit`, `vite build`, `next build`), plus ESLint. There are no component
tests: the surfaces are forms and lists whose behaviour is already asserted at the
API layer, and adding a jsdom test stack for them would cost more than it proves.

## Not covered

- Media upload against Cloudinary (requires real credentials; the code path is
  exercised manually).
- Rate limiting under load (express-rate-limit is configured and skipped in tests).
- Email flows: there are none. Password reset was removed rather than stubbed.

## Manual smoke test

1. `npm run dev:backend`, `npm run dev:admin`, `npm run dev:website`.
2. Sign in at `http://localhost:5173` with the seeded admin.
3. Create a post, publish it, confirm it appears at `http://localhost:3000/blog`.
4. Sign in as the demo user and confirm write actions return `403`.
5. Upload an image (requires Cloudinary env vars) and confirm it renders.
