import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { db, pool } from './index';
import { categories, pages, posts, settings, users } from './schema';
import { hashPassword } from '../services/auth.service';
import { DEFAULT_SETTINGS } from '../services/settings.service';
import { readingTimeMinutes, plainTextExcerpt, slugify } from '../utils/slug';
import { sanitizeRichText } from '../utils/sanitize';

/**
 * Idempotent seed: safe to run against a fresh database or an existing one.
 * Passwords come from env so no credential ever lands in git.
 */
async function upsertUser(input: {
  name: string;
  email: string;
  password: string;
  role: 'super_admin' | 'admin' | 'editor' | 'author' | 'viewer';
  bio: string;
}) {
  const [existing] = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
  if (existing) {
    console.log(`  user exists: ${input.email}`);
    return existing;
  }
  const [created] = await db
    .insert(users)
    .values({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      bio: input.bio,
    })
    .returning();
  console.log(`  user created: ${input.email} (${input.role})`);
  return created;
}

async function upsertCategory(name: string, description: string, color: string) {
  const slug = slugify(name);
  const [existing] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(categories)
    .values({ name, slug, description, color })
    .returning();
  console.log(`  category: ${name}`);
  return created;
}

const POSTS = [
  {
    title: 'Designing a Headless CMS That Stays Out of the Way',
    excerpt:
      'Why CorePress separates content from presentation, and what that buys you when the front end changes every two years.',
    tags: ['architecture', 'headless-cms', 'nextjs'],
    category: 'Engineering',
    daysAgo: 2,
    content: `
      <p>A headless CMS is only useful if it removes work. Too many of them replace one coupling problem with three: a rigid content model, a proprietary query language, and a front end that can only be deployed their way.</p>
      <h2>Content is data, not a page</h2>
      <p>Every post in CorePress is a row with a title, a slug, sanitized rich text, an author, and an optional category. Nothing about that row assumes it will be rendered by a blog template. The same record can feed a marketing site, a mobile app, or an RSS feed.</p>
      <h2>Keep the API boring</h2>
      <p>Boring is a feature. The API answers with one envelope shape, one pagination shape, and stable ids. When the front end is rewritten in three years, the contract still holds.</p>
      <blockquote><p>The best integration is the one you never have to think about again.</p></blockquote>
      <h2>What this buys you</h2>
      <ul><li>Swap the site without touching the CMS.</li><li>Add a second channel without duplicating content.</li><li>Test the API independently of any UI.</li></ul>
      <p>That is the whole argument. Everything else is implementation detail.</p>
    `,
  },
  {
    title: 'Postgres for a CMS: Schemas, Slugs and the Cost of Convenience',
    excerpt:
      'Moving from Mongoose to Drizzle meant writing real migrations and thinking about indexes. It was worth it.',
    tags: ['postgres', 'drizzle', 'database'],
    category: 'Engineering',
    daysAgo: 6,
    content: `
      <p>Document databases make the first week pleasant and the second year expensive. Once content has relationships — authors, categories, media — you want foreign keys that actually enforce something.</p>
      <h2>The schema is the documentation</h2>
      <p>Seven tables, explicit enums, and indexes on the columns that queries filter by. A new contributor can read the schema file and understand the domain in five minutes.</p>
      <h2>Slugs need a uniqueness strategy</h2>
      <p>Two posts titled "Hello World" must not collide. The slug helper appends a counter until the candidate is free, and a unique index is the backstop if two requests race.</p>
      <h2>Migrations are not optional</h2>
      <p>Generated SQL lives in the repository, is reviewed like code, and runs before the app boots. On a serverless platform that discipline is the difference between a deploy and an outage.</p>
    `,
  },
  {
    title: 'Cookie Auth on Serverless: httpOnly, SameSite and the CSRF Tax',
    excerpt:
      'Storing JWTs in localStorage is convenient until an XSS bug turns it into account takeover. Here is the alternative, and what it costs.',
    tags: ['security', 'auth', 'jwt'],
    category: 'Security',
    daysAgo: 11,
    content: `
      <p>localStorage is readable by any script on the page. That is the entire problem. An httpOnly cookie is not readable by JavaScript, so a single XSS bug no longer hands over a session.</p>
      <h2>The cross-site problem</h2>
      <p>When the admin app and the API live on different domains, the cookie must be <code>SameSite=None; Secure</code>. Browsers then send it on cross-site requests, which reopens CSRF. The mitigation here is an Origin allowlist check on every mutating request.</p>
      <h2>What you give up</h2>
      <ul><li>No token in JavaScript means no client-side expiry inspection.</li><li>Every write needs the Origin header, which breaks some naive curl scripts.</li><li>Local development needs http fallbacks.</li></ul>
      <p>Those are acceptable costs for not shipping a session token into the same context as user-generated HTML.</p>
    `,
  },
  {
    title: 'Shipping Three Apps on Free Tiers Without Lying to Yourself',
    excerpt:
      'A realistic deployment plan for Vercel plus Neon: what fits, what breaks, and which limits are actually hard.',
    tags: ['deployment', 'vercel', 'neon'],
    category: 'DevOps',
    daysAgo: 18,
    content: `
      <p>Free tiers are generous until they are not. The useful exercise is to write down the hard limits before you design around them.</p>
      <h2>Vercel: 4.5 MB request bodies</h2>
      <p>That cap decides your upload strategy. Streaming a 40 MB photo through a serverless function is not possible; the file has to go to object storage, and the function only handles metadata.</p>
      <h2>Neon: connection limits</h2>
      <p>Serverless functions scale horizontally and each instance wants a connection. Use the pooled connection string, cap the pool at a handful of connections, and cache the pool between invocations.</p>
      <h2>Three projects, one database</h2>
      <p>Site, admin, and API deploy separately. The only shared state is Postgres and the environment variables that describe each other's URLs. Deploy the API first so the front ends have something to talk to.</p>
    `,
  },
  {
    title: 'What I Learned Rewriting a 970-Line README',
    excerpt:
      'A README that describes features you have not built is a liability. Cutting it in half made the project look stronger.',
    tags: ['documentation', 'career'],
    category: 'Product',
    daysAgo: 25,
    content: `
      <p>The original README promised real-time collaboration, a plugin marketplace, and multi-language content. None of it existed. A reviewer finds that out in four minutes and stops trusting everything else.</p>
      <h2>Claim only what runs</h2>
      <p>Every feature listed now has a route, a test, or a screenshot behind it. If a claim cannot be demonstrated in the deployed app, it was deleted.</p>
      <h2>Structure beats length</h2>
      <p>Pitch, demo links, credentials, architecture, quick start, deployment. Someone evaluating the project should reach a working local instance in under five minutes.</p>
      <h2>The uncomfortable part</h2>
      <p>Deleting features feels like deleting work. It is not. It is deleting the gap between what the project is and what it says it is.</p>
    `,
  },
];

const PAGES = [
  {
    title: 'About',
    slug: 'about',
    content: `
      <p>CorePress is a headless CMS built as a portfolio project: an Express API on Postgres, a React admin, a Next.js site, and a small FastAPI service for SEO analysis.</p>
      <h2>What it is</h2>
      <p>A working content pipeline you can deploy for free: write a post in the admin, store it in Postgres, render it on the public site. No mock data, no fake dashboards.</p>
      <h2>What it is not</h2>
      <p>It is not a WordPress replacement. There is no plugin ecosystem, no multi-site, no visual page builder. Those are deliberate omissions, listed in the README.</p>
    `,
  },
  {
    title: 'Privacy',
    slug: 'privacy',
    content: `
      <p>This demo stores the content you see and nothing else. There is no analytics script, no third-party tracker, and no advertising pixel on this site.</p>
      <h2>Data we keep</h2>
      <p>Published posts, pages, categories, and media metadata. Admin sessions are held in an httpOnly cookie that expires after seven days.</p>
      <h2>Your rights</h2>
      <p>This is a demonstration deployment with seeded content. If you create an account on a self-hosted copy, the operator of that copy is responsible for your data.</p>
    `,
  },
];

async function main(): Promise<void> {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@corepress.dev';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const demoEmail = process.env.SEED_DEMO_EMAIL ?? 'demo@corepress.dev';
  const demoPassword = process.env.SEED_DEMO_PASSWORD;

  if (!adminPassword || adminPassword.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be set (min 8 chars) before seeding');
  }
  if (!demoPassword || demoPassword.length < 8) {
    throw new Error('SEED_DEMO_PASSWORD must be set (min 8 chars) before seeding');
  }

  console.log('Seeding CorePress…');

  const admin = await upsertUser({
    name: 'Site Admin',
    email: adminEmail,
    password: adminPassword,
    role: 'admin',
    bio: 'Site administrator.',
  });

  // The demo account is `editor`: it can exercise the whole content workflow
  // (create, edit anyone's post, publish, media, categories) while Users and
  // Settings stay admin-only. A `viewer` would be a wall of 403s, because the
  // admin UI only hides sections by role, not individual buttons.
  await upsertUser({
    name: 'Demo Editor',
    email: demoEmail,
    password: demoPassword,
    role: 'editor',
    bio: 'Shared demo account for reviewers. Content is reset periodically.',
  });

  const engineering = await upsertCategory(
    'Engineering',
    'Architecture, databases and the unglamorous parts of shipping software.',
    '#2563eb'
  );
  const security = await upsertCategory(
    'Security',
    'Threat models, auth, and the trade-offs behind them.',
    '#dc2626'
  );
  const devops = await upsertCategory(
    'DevOps',
    'Deployment, infrastructure and free-tier arithmetic.',
    '#059669'
  );
  const product = await upsertCategory(
    'Product',
    'Decisions, documentation and what users actually notice.',
    '#7c3aed'
  );

  const categoryMap: Record<string, typeof engineering> = {
    Engineering: engineering,
    Security: security,
    DevOps: devops,
    Product: product,
  };

  for (const post of POSTS) {
    const slug = slugify(post.title);
    const [existing] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1);
    if (existing) {
      console.log(`  post exists: ${slug}`);
      continue;
    }
    const content = sanitizeRichText(post.content.trim());
    const publishedAt = new Date(Date.now() - post.daysAgo * 24 * 60 * 60 * 1000);

    await db.insert(posts).values({
      title: post.title,
      slug,
      content,
      excerpt: post.excerpt || plainTextExcerpt(content),
      status: 'published',
      authorId: admin.id,
      categoryId: categoryMap[post.category]?.id ?? null,
      tags: post.tags,
      seoTitle: post.title.slice(0, 60),
      seoDescription: (post.excerpt || plainTextExcerpt(content, 155)).slice(0, 160),
      readingTime: readingTimeMinutes(content),
      views: Math.floor(Math.random() * 400) + 40,
      likes: Math.floor(Math.random() * 40),
      publishedAt,
      createdAt: publishedAt,
      updatedAt: publishedAt,
    });
    console.log(`  post: ${slug}`);
  }

  for (const page of PAGES) {
    const [existing] = await db.select().from(pages).where(eq(pages.slug, page.slug)).limit(1);
    if (existing) {
      console.log(`  page exists: ${page.slug}`);
      continue;
    }
    await db.insert(pages).values({
      title: page.title,
      slug: page.slug,
      content: sanitizeRichText(page.content.trim()),
      status: 'published',
      template: 'default',
      seoTitle: page.title,
      seoDescription: `${page.title} — CorePress`,
      authorId: admin.id,
    });
    console.log(`  page: ${page.slug}`);
  }

  await db
    .insert(settings)
    .values({ id: 1, data: DEFAULT_SETTINGS, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.id,
      set: { data: DEFAULT_SETTINGS, updatedAt: new Date() },
    });
  console.log('  settings: defaults written');

  console.log('\nDone.');
  console.log(`  admin: ${adminEmail}`);
  console.log(`  demo (read-only): ${demoEmail}`);
}

main()
  .catch(async (error) => {
    console.error('Seed failed:', error);
    await pool.end().catch(() => undefined);
    process.exit(1);
  })
  .then(async () => {
    await pool.end();
    process.exit(0);
  });
