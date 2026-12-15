const publicSiteUrl = (import.meta.env.VITE_SITE_URL || 'http://localhost:3000').replace(
  /\/+$/,
  ''
);

export function getPublicPostUrl(slug: string): string {
  return `${publicSiteUrl}/blog/${encodeURIComponent(slug)}`;
}

export function getPublicPageUrl(slug: string): string {
  return `${publicSiteUrl}/${encodeURIComponent(slug)}`;
}
