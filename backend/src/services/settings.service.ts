import { eq } from 'drizzle-orm';
import { db } from '../db';
import { settings } from '../db/schema';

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
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontFamily: string;
  footerText: string;
  customFooter: string;
  customHead: string;
  customCss: string;
  customJs: string;
  homePageLayout: 'grid' | 'list' | 'masonry';
  postsPerPage: number;
  timeZone: string;
  dateFormat: string;
  timeFormat: string;
  analyticsId: string;
  googleSiteVerification: string;
  facebookUrl: string;
  twitterUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  linkedinUrl: string;
  githubUrl: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  enableComments: boolean;
  enableGdpr: boolean;
  enableAnalytics: boolean;
  navigationMenu: NavigationItem[];
}

export const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'CorePress',
  siteDescription: 'A headless CMS built with Express, Postgres and Next.js.',
  siteUrl: 'http://localhost:3000',
  siteLogo: '',
  siteFavicon: '',
  primaryColor: '#2563eb',
  secondaryColor: '#64748b',
  accentColor: '#f59e0b',
  fontFamily: 'Inter',
  footerText: '© CorePress. All rights reserved.',
  customFooter: '',
  customHead: '',
  customCss: '',
  customJs: '',
  homePageLayout: 'grid',
  postsPerPage: 10,
  timeZone: 'UTC',
  dateFormat: 'MMM d, yyyy',
  timeFormat: 'HH:mm',
  analyticsId: '',
  googleSiteVerification: '',
  facebookUrl: '',
  twitterUrl: '',
  instagramUrl: '',
  youtubeUrl: '',
  linkedinUrl: '',
  githubUrl: '',
  contactEmail: '',
  contactPhone: '',
  contactAddress: '',
  maintenanceMode: false,
  maintenanceMessage: 'We are doing some maintenance. Back shortly.',
  enableComments: false,
  enableGdpr: false,
  enableAnalytics: false,
  navigationMenu: [
    { id: 'nav-home', label: 'Home', url: '/', order: 0, target: '_self' },
    { id: 'nav-blog', label: 'Blog', url: '/blog', order: 1, target: '_self' },
    { id: 'nav-about', label: 'About', url: '/about', order: 2, target: '_self' },
  ],
};

/** Reads the singleton row and merges it over the defaults. */
export async function getSettings(): Promise<SiteSettings> {
  const [row] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  const stored = (row?.data ?? {}) as Partial<SiteSettings>;
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(patch: Partial<SiteSettings>): Promise<SiteSettings> {
  const current = await getSettings();
  const next = { ...current, ...patch };

  await db
    .insert(settings)
    .values({ id: 1, data: next, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.id,
      set: { data: next, updatedAt: new Date() },
    });

  return next;
}

export async function resetSettings(): Promise<SiteSettings> {
  await db
    .insert(settings)
    .values({ id: 1, data: DEFAULT_SETTINGS, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.id,
      set: { data: DEFAULT_SETTINGS, updatedAt: new Date() },
    });
  return DEFAULT_SETTINGS;
}
