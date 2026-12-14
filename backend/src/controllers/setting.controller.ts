import type { Request, Response } from 'express';
import { z } from 'zod';
import { ok } from '../utils/apiResponse';
import { getSettings, resetSettings, saveSettings } from '../services/settings.service';
import { logActivity } from '../services/activity.service';
import type { AuthenticatedRequest } from '../types/express';

const navigationItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(50),
  url: z.string().min(1).max(500),
  order: z.number().int().min(0).default(0),
  target: z.enum(['_blank', '_self']).optional(),
});

/**
 * A whitelist rather than passthrough: unknown keys are dropped, so a client
 * cannot stuff arbitrary JSON into the settings document.
 */
export const updateSettingsSchema = z
  .object({
    siteName: z.string().max(100),
    siteDescription: z.string().max(300),
    siteUrl: z.string().url(),
    siteLogo: z.string().max(500),
    siteFavicon: z.string().max(500),
    primaryColor: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/),
    secondaryColor: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/),
    accentColor: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/),
    fontFamily: z.string().max(100),
    footerText: z.string().max(500),
    customFooter: z.string().max(5000),
    customHead: z.string().max(5000),
    customCss: z.string().max(20000),
    customJs: z.string().max(20000),
    homePageLayout: z.enum(['grid', 'list', 'masonry']),
    postsPerPage: z.number().int().min(1).max(100),
    timeZone: z.string().max(60),
    dateFormat: z.string().max(40),
    timeFormat: z.string().max(40),
    analyticsId: z.string().max(60),
    googleSiteVerification: z.string().max(200),
    facebookUrl: z.string().max(300),
    twitterUrl: z.string().max(300),
    instagramUrl: z.string().max(300),
    youtubeUrl: z.string().max(300),
    linkedinUrl: z.string().max(300),
    githubUrl: z.string().max(300),
    contactEmail: z.string().max(200),
    contactPhone: z.string().max(50),
    contactAddress: z.string().max(300),
    maintenanceMode: z.boolean(),
    maintenanceMessage: z.string().max(500),
    enableComments: z.boolean(),
    enableGdpr: z.boolean(),
    enableAnalytics: z.boolean(),
    navigationMenu: z.array(navigationItemSchema).max(20),
  })
  .partial();

export const navigationSchema = z.object({
  navigation: z.array(navigationItemSchema).max(20),
});

export async function readSettings(_req: Request, res: Response): Promise<Response> {
  return ok(res, await getSettings());
}

export async function readNavigation(_req: Request, res: Response): Promise<Response> {
  const settings = await getSettings();
  return ok(res, settings.navigationMenu);
}

export async function updateSettings(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const patch = req.body as z.infer<typeof updateSettingsSchema>;
  const next = await saveSettings(patch);

  await logActivity({
    userId: authReq.user.id,
    action: 'settings.update',
    entityType: 'settings',
    entityId: '1',
    description: `Updated settings: ${Object.keys(patch).join(', ')}`,
    ipAddress: req.ip,
  });

  return ok(res, next, 'Settings updated');
}

export async function updateNavigation(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const { navigation } = req.body as z.infer<typeof navigationSchema>;
  const next = await saveSettings({ navigationMenu: navigation });

  await logActivity({
    userId: authReq.user.id,
    action: 'settings.navigation',
    entityType: 'settings',
    entityId: '1',
    description: 'Updated navigation menu',
    ipAddress: req.ip,
  });

  return ok(res, next.navigationMenu, 'Navigation updated');
}

export async function reset(req: Request, res: Response): Promise<Response> {
  const authReq = req as AuthenticatedRequest;
  const next = await resetSettings();

  await logActivity({
    userId: authReq.user.id,
    action: 'settings.reset',
    entityType: 'settings',
    entityId: '1',
    ipAddress: req.ip,
  });

  return ok(res, next, 'Settings reset to defaults');
}
