import type { Metadata } from 'next';
import Link from 'next/link';
import { getCategories, getPosts } from '@/lib/api';
import { PostCard } from '@/components/PostCard';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Every published post, newest first.',
};

interface BlogIndexProps {
  searchParams: { page?: string; category?: string; search?: string };
}

export default async function BlogPage({ searchParams }: BlogIndexProps) {
  const page = Math.max(1, Number(searchParams.page ?? 1) || 1);
  const category = searchParams.category;
  const search = searchParams.search;

  const [posts, categories] = await Promise.all([
    getPosts({ page, limit: 9, category, search }),
    getCategories(),
  ]);

  const activeCategory = categories.find((item) => item.slug === category);

  return (
    <div className="container-page py-14">
      <header className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
          {activeCategory ? activeCategory.name : 'Blog'}
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          {activeCategory?.description ||
            'Long-form notes on architecture, security and shipping software.'}
        </p>
      </header>

      <div className="mt-8 flex flex-wrap gap-2">
        <Link
          href="/blog"
          className={`badge border px-3 py-1.5 ${
            !category
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800'
          }`}
        >
          All
        </Link>
        {categories.map((item) => (
          <Link
            key={item.id}
            href={`/blog?category=${item.slug}`}
            className={`badge border px-3 py-1.5 ${
              category === item.slug
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800'
            }`}
          >
            {item.name}
            <span className="ml-1.5 opacity-60">{item.postCount}</span>
          </Link>
        ))}
      </div>

      {posts.data.length === 0 ? (
        <p className="mt-12 rounded-2xl border border-dashed border-gray-300 p-12 text-center text-sm text-gray-600 dark:border-gray-700 dark:text-gray-400">
          Nothing published here yet.
        </p>
      ) : (
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.data.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {posts.pagination.totalPages > 1 && (
        <nav className="mt-12 flex items-center justify-center gap-2" aria-label="Pagination">
          {Array.from({ length: posts.pagination.totalPages }, (_, index) => index + 1).map(
            (number) => {
              const query = new URLSearchParams();
              if (category) query.set('category', category);
              query.set('page', String(number));
              const active = number === posts.pagination.page;

              return (
                <Link
                  key={number}
                  href={`/blog?${query.toString()}`}
                  className={`grid h-9 w-9 place-items-center rounded-lg text-sm ${
                    active
                      ? 'bg-brand-600 text-white'
                      : 'border border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800'
                  }`}
                >
                  {number}
                </Link>
              );
            }
          )}
        </nav>
      )}
    </div>
  );
}
