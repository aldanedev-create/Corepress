/**
 * Read-only client for the CorePress API.
 *
 * Every call degrades gracefully: if the API is unreachable (for example while
 * building on Vercel before the backend is deployed) the site still renders,
 * with empty states instead of a build failure.
 */

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

export interface Author {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
}

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
  color?: string;
}

export interface Post {
  id: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  status: 'draft' | 'published' | 'archived';
  featuredImage: string;
  author: Author | null;
  category: CategoryRef | null;
  categories: CategoryRef[];
  tags: string[];
  seoTitle: string;
  seoDescription: string;
  readingTime: number;
  views: number;
  likes: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Page {
  id: string;
  title: string;
  slug: string;
  content: string;
  status: 'draft' | 'published';
  template: string;
  seoTitle: string;
  seoDescription: string;
  isHomepage: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  color: string;
  postCount: number;
}

export interface NavigationItem {
  id: string;
  label: string;
  url: string;
  order: number;
  target?: '_blank' | '_self';
}

export interface SiteSettings {
  siteName: string;
  siteDescription: string;
  siteUrl: string;
  siteLogo: string;
  siteFavicon: string;
  footerText: string;
  navigationMenu: NavigationItem[];
  postsPerPage: number;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  twitterUrl: string;
  githubUrl: string;
  linkedinUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  analyticsId: string;
  googleSiteVerification: string;
  enableAnalytics: boolean;
  enableComments: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
}

interface Envelope<T> {
  success: boolean;
  data: T;
  message: string;
}

export interface Paginated<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export const FALLBACK_SETTINGS: SiteSettings = {
  siteName: 'CorePress',
  siteDescription: 'A headless CMS built with Express, Postgres and Next.js.',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  siteLogo: '',
  siteFavicon: '',
  footerText: '© CorePress. Built as a portfolio project.',
  navigationMenu: [
    { id: 'home', label: 'Home', url: '/', order: 0 },
    { id: 'blog', label: 'Blog', url: '/blog', order: 1 },
    { id: 'about', label: 'About', url: '/about', order: 2 },
  ],
  postsPerPage: 10,
  contactEmail: '',
  contactPhone: '',
  contactAddress: '',
  twitterUrl: '',
  githubUrl: '',
  linkedinUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  analyticsId: '',
  googleSiteVerification: '',
  enableAnalytics: false,
  enableComments: false,
  maintenanceMode: false,
  maintenanceMessage: '',
};

async function request<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate },
    });

    if (!response.ok) return null;

    const payload = (await response.json()) as Envelope<T>;
    return payload?.success ? payload.data : null;
  } catch {
    // API not reachable: render an empty state rather than crashing the build.
    return null;
  }
}

export async function getSettings(): Promise<SiteSettings> {
  const settings = await request<SiteSettings>('/settings', 300);
  if (!settings) return FALLBACK_SETTINGS;
  return {
    ...FALLBACK_SETTINGS,
    ...settings,
    navigationMenu: settings.navigationMenu?.length
      ? [...settings.navigationMenu].sort((a, b) => a.order - b.order)
      : FALLBACK_SETTINGS.navigationMenu,
  };
}

export async function getPosts(
  params: { limit?: number; page?: number; category?: string; tag?: string; search?: string } = {}
): Promise<Paginated<Post>> {
  const query = new URLSearchParams({ status: 'published' });
  if (params.limit) query.set('limit', String(params.limit));
  if (params.page) query.set('page', String(params.page));
  if (params.category) query.set('category', params.category);
  if (params.tag) query.set('tag', params.tag);
  if (params.search) query.set('search', params.search);

  const result = await request<Paginated<Post>>(`/posts?${query.toString()}`);
  return (
    result ?? {
      data: [],
      pagination: { page: 1, limit: params.limit ?? 10, total: 0, totalPages: 0, hasNext: false, hasPrev: false },
    }
  );
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
  return request<Post>(`/posts/slug/${encodeURIComponent(slug)}`);
}

export async function getRelatedPosts(id: string, limit = 3): Promise<Post[]> {
  return (await request<Post[]>(`/posts/${id}/related?limit=${limit}`)) ?? [];
}

export async function getPages(): Promise<Page[]> {
  return (await request<Page[]>('/pages')) ?? [];
}

export async function getPageBySlug(slug: string): Promise<Page | null> {
  return request<Page>(`/pages/slug/${encodeURIComponent(slug)}`);
}

export async function getCategories(): Promise<Category[]> {
  return (await request<Category[]>('/categories')) ?? [];
}

/** Rough reading time when the API value is missing (200 wpm). */
export function readingTimeLabel(minutes: number): string {
  const value = minutes > 0 ? minutes : 3;
  return `${value} min read`;
}

export function formatDate(value: string | null, locale = 'en-US'): string {
  if (!value) return '';
  return new Date(value).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
