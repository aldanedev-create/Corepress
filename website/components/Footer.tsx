import Link from 'next/link';
import { Github, Linkedin, Twitter, Youtube } from 'lucide-react';
import type { SiteSettings } from '@/lib/api';

export function Footer({ settings }: { settings: SiteSettings }) {
  const socials = [
    { href: settings.githubUrl, label: 'GitHub', Icon: Github },
    { href: settings.twitterUrl, label: 'Twitter', Icon: Twitter },
    { href: settings.linkedinUrl, label: 'LinkedIn', Icon: Linkedin },
    { href: settings.youtubeUrl, label: 'YouTube', Icon: Youtube },
  ].filter((social) => Boolean(social.href));

  return (
    <footer className="mt-20 border-t border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950">
      <div className="container-page flex flex-col gap-8 py-12 md:flex-row md:justify-between">
        <div className="max-w-sm">
          <p className="text-base font-semibold text-gray-900 dark:text-gray-100">
            {settings.siteName}
          </p>
          <p className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-400">
            {settings.siteDescription}
          </p>
          {socials.length > 0 && (
            <div className="mt-4 flex gap-3">
              {socials.map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg p-2 text-gray-500 hover:bg-gray-200 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-100"
                  aria-label={label}
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-12 text-sm">
          <div>
            <p className="font-medium text-gray-900 dark:text-gray-100">Site</p>
            <ul className="mt-3 space-y-2 text-gray-600 dark:text-gray-400">
              {settings.navigationMenu.map((item) => (
                <li key={item.id}>
                  <Link href={item.url} className="hover:text-brand-600 dark:hover:text-brand-300">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="font-medium text-gray-900 dark:text-gray-100">Contact</p>
            <ul className="mt-3 space-y-2 text-gray-600 dark:text-gray-400">
              {settings.contactEmail && (
                <li>
                  <a href={`mailto:${settings.contactEmail}`} className="hover:text-brand-600">
                    {settings.contactEmail}
                  </a>
                </li>
              )}
              {settings.contactPhone && <li>{settings.contactPhone}</li>}
              {settings.contactAddress && <li className="max-w-[14rem]">{settings.contactAddress}</li>}
              {!settings.contactEmail && !settings.contactPhone && !settings.contactAddress && (
                <li>Set contact details in the admin.</li>
              )}
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-200 py-6 dark:border-gray-800">
        <p className="container-page text-xs text-gray-500 dark:text-gray-400">
          {settings.footerText}
        </p>
      </div>
    </footer>
  );
}
