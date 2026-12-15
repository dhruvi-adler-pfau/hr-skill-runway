import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { I18nContext, isLang, translate, type I18n, type Lang } from './i18n';
import { pathFor, SITE_URL, type Page } from './routes';
import { SiteFooter, SiteHeader } from './components/Layout';
import { CalculatorPage } from './pages/CalculatorPage';
import { LegalPage } from './pages/LegalPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { startReveal } from './components/reveal';

export const LANG_STORAGE_KEY = 'sr_lang';

export function pageTitle(page: Page, lang: Lang): string {
  const name = 'Wings49 HR Skill Runway';
  if (page === 'privacy') return translate(lang, 'legalPrivacy') + ' – ' + name;
  if (page === 'imprint') return translate(lang, 'legalImprint') + ' – ' + name;
  if (page === 'notFound') return translate(lang, 'notFoundH') + ' – ' + name;
  return translate(lang, 'metaTitle');
}

export const pageDescription = (lang: Lang) => translate(lang, 'metaDesc');

/** Language from a URL path: /de/... or /en/... (after the base path). */
export function langFromPath(path: string): Lang | null {
  const m = /\/(de|en)(\/|$)/.exec(path);
  return m && isLang(m[1]) ? m[1] : null;
}

export function App({ page, initialLang }: { page: Page; initialLang: Lang }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const langRef = useRef(lang);
  langRef.current = lang;
  const remember = (l: Lang) => { try { localStorage.setItem(LANG_STORAGE_KEY, l); } catch { /* storage blocked: ignore */ } };

  // The switch changes texts in place and updates the address (/de ↔ /en) without a reload,
  // so the team list and the results stay. Side effects run once, outside the state updater.
  const setLang = useCallback((l: Lang) => {
    if (langRef.current === l) return;
    langRef.current = l;
    remember(l);
    if (page !== 'notFound') history.pushState({ lang: l }, '', pathFor(l, page) + location.search + location.hash);
    setLangState(l);
  }, [page]);

  useEffect(() => {
    const onPop = () => { const l = langFromPath(location.pathname); if (l) { remember(l); setLangState(l); } };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = pageTitle(page, lang);
    document.querySelector('meta[name="description"]')?.setAttribute('content', pageDescription(lang));
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', pageTitle(page, lang));
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', pageDescription(lang));
    if (page !== 'notFound') document.querySelector('link[rel="canonical"]')?.setAttribute('href', SITE_URL + pathFor(lang, page));
  }, [lang, page]);

  useEffect(() => startReveal(), []);

  const i18n = useMemo<I18n>(() => ({ lang, setLang, t: (k, ...a) => translate(lang, k, ...a) }), [lang, setLang]);

  return (
    <I18nContext.Provider value={i18n}>
      <div className="sr-app">
        <a className="skip" href="#sr-main">{i18n.t('skip')}</a>
        <SiteHeader page={page} />
        <main id="sr-main" tabIndex={-1}>
          {page === 'calculator' && <CalculatorPage />}
          {(page === 'privacy' || page === 'imprint') && <LegalPage page={page} />}
          {page === 'notFound' && <NotFoundPage />}
        </main>
        <SiteFooter />
      </div>
    </I18nContext.Provider>
  );
}
