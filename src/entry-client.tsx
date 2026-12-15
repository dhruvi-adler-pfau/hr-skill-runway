import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App, langFromPath } from './App';
import { DEFAULT_LANG, isLang } from './i18n';
import { LEGAL_PAGES, type Page } from './routes';
import { startEmbed } from './embed';
import '@fontsource/roboto/latin-300.css';
import '@fontsource/roboto/latin-400.css';
import '@fontsource/roboto/latin-500.css';
import '@fontsource/roboto/latin-700.css';
import '@fontsource/roboto/latin-ext-400.css';
import '@fontsource/roboto/latin-ext-700.css';
import './styles/app.css';

const root = document.getElementById('root')!;
const pages: Page[] = ['calculator', 'privacy', 'imprint', 'notFound'];

// Embedded in another site (iframe with ?embed=1): compact layout and height reporting.
if (new URLSearchParams(location.search).has('embed')) startEmbed();

const ssrPage = root.dataset.page as Page;
const ssrLang = root.dataset.lang;

if (root.firstElementChild && pages.includes(ssrPage) && isLang(ssrLang)) {
  hydrateRoot(root, <StrictMode><App page={ssrPage} initialLang={ssrLang} /></StrictMode>);
} else {
  // Dev server (no prerendered HTML): work the page out from the address.
  const path = location.pathname;
  const lang = langFromPath(path) ?? DEFAULT_LANG;
  const page: Page = !LEGAL_PAGES ? 'calculator' : /datenschutz|privacy/.test(path) ? 'privacy' : /impressum|imprint/.test(path) ? 'imprint' : 'calculator';
  createRoot(root).render(<StrictMode><App page={page} initialLang={lang} /></StrictMode>);
}
