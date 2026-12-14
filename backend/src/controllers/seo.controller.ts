import type { Request, Response } from 'express';
import { z } from 'zod';
import { ok } from '../utils/apiResponse';
import { badRequest } from '../utils/errors';
import { analyzeSeo } from '../services/seo.service';
import { pythonService } from '../services/python.service';
import { getSettings } from '../services/settings.service';
import { db } from '../db';
import { pages, posts } from '../db/schema';
import { and, desc, eq } from 'drizzle-orm';

export const analyzeSchema = z.object({
  title: z.string().min(1).max(200),
  content: z.string().min(1),
  seoDescription: z.string().max(300).optional(),
  keywords: z.array(z.string().max(60)).max(20).optional(),
  hasFeaturedImage: z.boolean().optional(),
});

export const validateSeoSchema = z.object({
  title: z.string().optional(),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  keywords: z.array(z.string()).optional(),
});

export async function analyze(req: Request, res: Response): Promise<Response> {
  const input = req.body as z.infer<typeof analyzeSchema>;
  const report = await analyzeSeo(input);
  return ok(res, report);
}

/** Fast structural checks with no external dependency. */
export async function validateSeo(req: Request, res: Response): Promise<Response> {
  const input = req.body as z.infer<typeof validateSeoSchema>;
  const errors: string[] = [];
  const warnings: string[] = [];

  const title = input.seoTitle ?? input.title ?? '';
  if (!title) errors.push('A title or SEO title is required');
  else if (title.length > 60) warnings.push('SEO title is longer than 60 characters');
  else if (title.length < 30) warnings.push('SEO title is shorter than 30 characters');

  if (!input.seoDescription) errors.push('SEO description is required');
  else if (input.seoDescription.length > 160) errors.push('SEO description exceeds 160 characters');
  else if (input.seoDescription.length < 70) warnings.push('SEO description is shorter than 70 characters');

  return ok(res, { valid: errors.length === 0, errors, warnings });
}

export async function generatePostSeo(req: Request, res: Response): Promise<Response> {
  const [post] = await db
    .select()
    .from(posts)
    .where(eq(posts.id, req.params.id as string))
    .limit(1);

  if (!post) throw badRequest('Post not found');

  const report = await analyzeSeo({
    title: post.title,
    content: post.content,
    seoDescription: post.seoDescription ?? post.excerpt ?? undefined,
    keywords: post.tags,
    hasFeaturedImage: Boolean(post.featuredImage),
  });

  return ok(res, {
    postId: post.id,
    suggestedTitle: post.seoTitle || post.title.slice(0, 60),
    suggestedDescription:
      post.seoDescription || (post.excerpt ?? '').slice(0, 160) || post.title.slice(0, 160),
    keywords: post.tags,
    report,
  });
}

export async function sitemap(req: Request, res: Response): Promise<Response> {
  const settings = await getSettings();
  const baseUrl = settings.siteUrl || `${req.protocol}://${req.get('host')}`;

  const publishedPosts = await db
    .select({ slug: posts.slug, updatedAt: posts.updatedAt })
    .from(posts)
    .where(eq(posts.status, 'published'))
    .orderBy(desc(posts.publishedAt))
    .limit(5000);

  const publishedPages = await db
    .select({ slug: pages.slug, updatedAt: pages.updatedAt })
    .from(pages)
    .where(and(eq(pages.status, 'published'), eq(pages.isHomepage, false)));

  const urls = [
    { loc: `${baseUrl}/`, lastmod: new Date().toISOString() },
    { loc: `${baseUrl}/blog`, lastmod: new Date().toISOString() },
    ...publishedPosts.map((p) => ({
      loc: `${baseUrl}/blog/${p.slug}`,
      lastmod: p.updatedAt.toISOString(),
    })),
    ...publishedPages.map((p) => ({
      loc: `${baseUrl}/${p.slug}`,
      lastmod: p.updatedAt.toISOString(),
    })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (url) => `  <url>
    <loc>${escapeXml(url.loc)}</loc>
    <lastmod>${url.lastmod}</lastmod>
  </url>`
  )
  .join('\n')}
</urlset>`;

  res.type('application/xml').send(xml);
  return res;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function robots(req: Request, res: Response): Promise<Response> {
  const settings = await getSettings();
  const baseUrl = settings.siteUrl || `${req.protocol}://${req.get('host')}`;

  const body = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/

Sitemap: ${baseUrl}/api/seo/sitemap.xml
`;

  res.type('text/plain').send(body);
  return res;
}

/** Exposed so /api/health can report whether the optional service is up. */
export async function pythonHealth(_req: Request, res: Response): Promise<Response> {
  if (!pythonService.enabled) {
    return ok(res, { enabled: false, reachable: false });
  }
  const probe = await pythonService.checkSpam({ content: 'health probe' });
  return ok(res, { enabled: true, reachable: probe !== null });
}
