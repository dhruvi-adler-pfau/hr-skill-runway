import type { Lang } from './i18n';

export type Page = 'calculator' | 'privacy' | 'imprint' | 'notFound';

/**
 * Datenschutz / Impressum. Off for now: the pages are not built, not linked and not in the sitemap.
 * To publish them, fill the [placeholders] in src/pages/LegalPage.tsx and set this to true.
 */
export const LEGAL_PAGES = false;

/** URL slugs per language. /de/... and /en/... (handover section 7). */
export const SLUGS: Record<Exclude<Page, 'notFound'>, Record<Lang, string>> = {
  calculator: { de: '', en: '' },
  privacy: { de: 'datenschutz/', en: 'privacy/' },
  imprint: { de: 'impressum/', en: 'imprint/' },
};

export const BASE: string = (import.meta.env?.BASE_URL as string | undefined) ?? '/';

export function pathFor(lang: Lang, page: Page): string {
  if (page === 'notFound') return BASE + lang + '/';
  return BASE + lang + '/' + SLUGS[page][lang];
}

/** All prerendered pages: [page, lang, output path relative to dist]. */
export function allPages(): [Exclude<Page, 'notFound'>, Lang, string][] {
  const out: [Exclude<Page, 'notFound'>, Lang, string][] = [];
  (Object.keys(SLUGS) as Exclude<Page, 'notFound'>[]).filter(p => LEGAL_PAGES || p === 'calculator').forEach(p => {
    (['de', 'en'] as Lang[]).forEach(l => out.push([p, l, l + '/' + SLUGS[p][l] + 'index.html']));
  });
  return out;
}

/** Site origin used for canonical and hreflang links. Set SITE_URL at build time. */
export const SITE_URL: string = ((import.meta.env?.VITE_SITE_URL as string | undefined) || 'https://wings49.com').replace(/\/$/, '');
