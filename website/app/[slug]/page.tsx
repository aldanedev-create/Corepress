import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPageBySlug, getPages } from '@/lib/api';

export const revalidate = 60;

interface CmsPageProps {
  params: { slug: string };
}

/** Pre-renders every published page at build time. */
export async function generateStaticParams() {
  const pages = await getPages();
  return pages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }: CmsPageProps): Promise<Metadata> {
  const page = await getPageBySlug(params.slug);
  if (!page) return { title: 'Page not found' };

  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription,
  };
}

export default async function CmsPage({ params }: CmsPageProps) {
  const page = await getPageBySlug(params.slug);
  if (!page) notFound();

  return (
    <article className="container-page py-14">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900 md:text-4xl dark:text-gray-50">
          {page.title}
        </h1>
        <div
          className="prose-corepress mt-8"
          dangerouslySetInnerHTML={{ __html: page.content }}
        />
      </div>
    </article>
  );
}
