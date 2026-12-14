import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Clock, Eye } from 'lucide-react';
import { formatDate, getPostBySlug, getRelatedPosts, readingTimeLabel } from '@/lib/api';
import { PostCard } from '@/components/PostCard';

export const revalidate = 60;

interface PostPageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const post = await getPostBySlug(params.slug);
  if (!post) return { title: 'Post not found' };

  return {
    title: post.seoTitle || post.title,
    description: post.seoDescription || post.excerpt,
    openGraph: {
      type: 'article',
      title: post.seoTitle || post.title,
      description: post.seoDescription || post.excerpt,
      publishedTime: post.publishedAt ?? undefined,
      images: post.featuredImage ? [{ url: post.featuredImage }] : undefined,
    },
  };
}

export default async function PostPage({ params }: PostPageProps) {
  const post = await getPostBySlug(params.slug);
  if (!post) notFound();

  const related = await getRelatedPosts(post.id, 2);

  return (
    <article className="container-page py-14">
      <div className="mx-auto max-w-3xl">
        <Link href="/blog" className="text-sm text-brand-600 hover:text-brand-700 dark:text-brand-300">
          ← Back to blog
        </Link>

        {post.category && (
          <Link
            href={`/blog?category=${post.category.slug}`}
            className="badge mt-6 block w-fit bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300"
          >
            {post.category.name}
          </Link>
        )}

        <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-gray-900 md:text-4xl dark:text-gray-50">
          {post.title}
        </h1>

        {post.excerpt && (
          <p className="mt-4 text-lg leading-8 text-gray-600 dark:text-gray-400">{post.excerpt}</p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-4 border-y border-gray-200 py-4 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
          {post.author && (
            <span className="font-medium text-gray-700 dark:text-gray-300">{post.author.name}</span>
          )}
          <span>{formatDate(post.publishedAt ?? post.createdAt)}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-4 w-4" /> {readingTimeLabel(post.readingTime)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-4 w-4" /> {post.views}
          </span>
        </div>

        {post.featuredImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.featuredImage}
            alt={post.title}
            className="mt-8 w-full rounded-2xl object-cover"
          />
        )}

        {/* Content is sanitized by the API (sanitize-html) before it is stored and again on read. */}
        <div
          className="prose-corepress mt-10"
          dangerouslySetInnerHTML={{ __html: post.content }}
        />

        {post.tags.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <Link
                key={tag}
                href={`/blog?search=${encodeURIComponent(tag)}`}
                className="badge bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
              >
                #{tag}
              </Link>
            ))}
          </div>
        )}
      </div>

      {related.length > 0 && (
        <section className="mx-auto mt-16 max-w-3xl">
          <h2 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            Related posts
          </h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {related.map((item) => (
              <PostCard key={item.id} post={item} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
