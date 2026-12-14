# Database design

Postgres 15+ (Neon). Schema lives in `backend/src/db/schema.ts`; the committed
SQL is `backend/migrations/0000_init.sql`. Migrations are generated with
`npm run db:generate` and applied with `npm run db:migrate`.

## Tables

### users

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid | PK, `gen_random_uuid()` |
| name | text | |
| email | text | unique index |
| password_hash | text | bcrypt, cost 12 |
| role | `user_role` enum | `super_admin`, `admin`, `editor`, `author`, `viewer` |
| avatar, bio | text | nullable |
| is_active | boolean | default true; checked on every request |
| last_login_at | timestamptz | set on successful login |
| created_at, updated_at | timestamptz | |

Index: `users_email_unique`, `users_role_idx`.

### categories

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid | PK |
| name, slug | text | `slug` unique |
| description | text | nullable |
| color | text | hex, used by the admin chips |
| parent_id | uuid | FK → categories.id, `on delete set null` |

Index: `categories_slug_unique`, `categories_parent_idx`.

### posts

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid | PK |
| title, slug | text | `slug` unique |
| content | text | sanitized HTML |
| excerpt | text | auto-derived when omitted |
| status | `post_status` enum | `draft`, `published`, `archived` |
| featured_image | text | Cloudinary URL |
| author_id | uuid | FK → users.id, `on delete restrict` |
| category_id | uuid | FK → categories.id, `on delete set null` |
| tags | text[] | GIN-friendly array, default `{}` |
| seo_title, seo_description | text | length-checked by zod |
| reading_time | integer | minutes, 200 wpm |
| views, likes | integer | counters |
| published_at | timestamptz | set when first published |
| created_at, updated_at | timestamptz | |

Indexes: `posts_slug_unique`, `posts_status_idx`, `posts_published_at_idx`,
`posts_author_idx`, `posts_category_idx`.

`author_id` uses `on delete restrict` on purpose: deleting a user would orphan
content, so the API deactivates users instead.

### pages

Same shape as posts minus tags/views, plus `template`
(`default`, `full-width`, `landing`, `contact`) and `is_homepage` (only one row
may be true; enforced in the controller).

Indexes: `pages_slug_unique`, `pages_status_idx`.

### media

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid | PK |
| file_name | text | original name |
| url | text | Cloudinary secure URL |
| public_id | text | unique; needed to delete the remote asset |
| resource_type | text | image / video / raw |
| mime_type, file_size | text, integer | |
| width, height | integer | nullable |
| alt_text | text | nullable |
| uploaded_by_id | uuid | FK → users.id, `on delete set null` |

Indexes: `media_public_id_unique`, `media_created_at_idx`.

### settings

Singleton row (`id = 1`) with a `jsonb` document. The API flattens `data` so
clients receive a plain settings object. A JSON column avoids a 40-column table
that would need a migration for every new option; the trade-off is that settings
are not queryable per field, which nothing needs.

### activity_logs

Append-only audit trail: `user_id` (nullable, `on delete set null`), `action`,
`entity_type`, `entity_id`, `description`, `ip_address`, `user_agent`,
`metadata jsonb`, `created_at`.

Indexes: `activity_logs_created_at_idx`, `activity_logs_user_idx`.

## Relationships

```
users 1─┬─* posts ─*─1 categories (self-referencing parent)
        ├─* pages
        └─* media

activity_logs *─1 users
```

## Why relational here

Content has real relationships (author, category, media). Foreign keys make
"delete a category with 12 posts" a decision instead of an accident, and the
unique index on `slug` is the backstop when two requests race to claim the same
one — the application-level `uniqueSlug()` helper handles the common case.

## Migrations

`drizzle-kit generate` diffs the TypeScript schema and writes plain SQL into
`migrations/`. That SQL is reviewed like code and applied before the app boots
(`npm run db:migrate`). Never edit an applied migration; add a new one.
