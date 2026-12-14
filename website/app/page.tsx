import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight, Database, Layers, ShieldCheck } from 'lucide-react';
import { getCategories, getPosts, getSettings } from '@/lib/api';
import { PostCard } from '@/components/PostCard';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return { title: settings.siteName, description: settings.siteDescription };
}

export default async function HomePage() {
  const [settings, posts, categories] = await Promise.all([
    getSettings(),
    getPosts({ limit: 7 }),
    getCategories(),
  ]);

  const [lead, ...rest] = posts.data;

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-gray-200 bg-gradient-to-b from-gray-50 to-white dark:border-gray-800 dark:from-gray-900 dark:to-gray-950">
        <div className="container-page py-20 md:py-28">
          <p className="badge bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
            Headless CMS · Postgres · Next.js
          </p>
          <h1 className="mt-5 max-w-3xl text-4xl font-bold tracking-tight text-gray-900 md:text-5xl dark:text-gray-50">
            {settings.siteName}
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-gray-600 dark:text-gray-400">
            {settings.siteDescription}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/blog"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-700"
            >
              Read the blog <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/about"
              className="inline-flex items-center gap-2 rounded-xl border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              About this project
            </Link>
          </div>
        </div>
      </section>

      {/* Latest posts */}
      <section className="container-page py-16">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
              Latest posts
            </h2>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
              Content served from Postgres through the Express API.
            </p>
          </div>
          <Link
            href="/blog"
            className="hidden text-sm font-medium text-brand-600 hover:text-brand-700 sm:inline dark:text-brand-300"
          >
            All posts →
          </Link>
        </div>

        {posts.data.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 p-12 text-center dark:border-gray-700">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              No published posts yet. Sign in to the admin and publish one, or run{' '}
              <code className="rounded bg-gray-100 px-1.5 py-0.5 font-mono text-xs dark:bg-gray-800">
                npm run db:seed
              </code>
              .
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            {lead && <PostCard post={lead} featured />}
            {rest.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="border-t border-gray-200 bg-gray-50 py-16 dark:border-gray-800 dark:bg-gray-900/40">
          <div className="container-page">
            <h2 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
              Browse by topic
            </h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((category) => (
                <Link
                  key={category.id}
                  href={`/blog?category=${category.slug}`}
                  className="rounded-xl border border-gray-200 bg-white p-5 transition-colors hover:border-brand-400 dark:border-gray-800 dark:bg-gray-900"
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: category.color }}
                  />
                  <p className="mt-3 font-medium text-gray-900 dark:text-gray-100">
                    {category.name}
                  </p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    {category.postCount} {category.postCount === 1 ? 'post' : 'posts'}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Architecture strip: honest about what this is */}
      <section className="container-page py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              Icon: Layers,
              title: 'Three deployables',
              body: 'Next.js site, React admin and an Express API, each deployed independently on Vercel.',
            },
            {
              Icon: Database,
              title: 'Postgres, not a document store',
              body: 'Drizzle ORM with committed SQL migrations, foreign keys and indexes on the columns queries use.',
            },
            {
              Icon: ShieldCheck,
              title: 'Cookie sessions',
              body: 'JWTs live in an httpOnly cookie, writes are origin-checked, and rich text is sanitized on the way in and out.',
            },
          ].map(({ Icon, title, body }) => (
            <div
              key={title}
              className="rounded-2xl border border-gray-200 p-6 dark:border-gray-800"
            >
              <Icon className="h-5 w-5 text-brand-600" />
              <p className="mt-3 font-medium text-gray-900 dark:text-gray-100">{title}</p>
              <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
