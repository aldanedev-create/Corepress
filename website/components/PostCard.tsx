import Link from 'next/link';
import { Clock, Eye } from 'lucide-react';
import { formatDate, readingTimeLabel, type Post } from '@/lib/api';

export function PostCard({ post, featured = false }: { post: Post; featured?: boolean }) {
  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition-shadow hover:shadow-lg dark:border-gray-800 dark:bg-gray-900 ${
        featured ? 'md:col-span-2 md:flex-row' : ''
      }`}
    >
      {post.featuredImage && (
        <Link
          href={`/blog/${post.slug}`}
          className={`relative block overflow-hidden bg-gray-100 dark:bg-gray-800 ${
            featured ? 'md:w-1/2' : ''
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.featuredImage}
            alt={post.title}
            className={`h-48 w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
              featured ? 'md:h-full' : ''
            }`}
          />
        </Link>
      )}

      <div className="flex flex-1 flex-col p-6">
        {post.category && (
          <Link
            href={`/blog?category=${post.category.slug}`}
            className="badge w-fit bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
          >
            {post.category.name}
          </Link>
        )}

        <h3 className="mt-3 text-lg font-semibold leading-snug tracking-tight text-gray-900 dark:text-gray-100">
          <Link href={`/blog/${post.slug}`} className="hover:text-brand-600 dark:hover:text-brand-300">
            {post.title}
          </Link>
        </h3>

        {post.excerpt && (
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-gray-600 dark:text-gray-400">
            {post.excerpt}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-4 pt-5 text-xs text-gray-500 dark:text-gray-400">
          <span>{formatDate(post.publishedAt ?? post.createdAt)}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {readingTimeLabel(post.readingTime)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3.5 w-3.5" />
            {post.views}
          </span>
        </div>
      </div>
    </article>
  );
}
