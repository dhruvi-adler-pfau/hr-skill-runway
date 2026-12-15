import { renderToString } from 'react-dom/server';
import { App, pageDescription, pageTitle } from './App';
import type { Lang } from './i18n';
import { allPages, pathFor, SITE_URL, type Page } from './routes';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export { allPages };

export function render(page: Page, lang: Lang): { html: string; head: string } {
  const html = renderToString(<App page={page} initialLang={lang} />);
  const title = pageTitle(page, lang);
  const desc = pageDescription(lang);
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(desc)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Wings49 HR Skill Runway">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:locale" content="${lang === 'de' ? 'de_DE' : 'en_GB'}">`,
  ];
  if (page === 'notFound') head.push('<meta name="robots" content="noindex">');
  else {
    head.push(
      `<link rel="canonical" href="${esc(SITE_URL + pathFor(lang, page))}">`,
      `<link rel="alternate" hreflang="de" href="${esc(SITE_URL + pathFor('de', page))}">`,
      `<link rel="alternate" hreflang="en" href="${esc(SITE_URL + pathFor('en', page))}">`,
      `<link rel="alternate" hreflang="x-default" href="${esc(SITE_URL + pathFor('de', page))}">`,
    );
  }
  return { html, head: head.join('\n') };
}
