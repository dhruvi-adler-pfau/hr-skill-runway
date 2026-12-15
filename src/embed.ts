/**
 * Embed mode (?embed=1): the tool runs inside an <iframe> on the main website (see public/embed.js).
 * - hides the tool's own header links, hero and footer branding (CSS: .sr-embed)
 * - tells the parent page its content height so the iframe can grow and shrink
 * - keeps ?embed=1 on internal links (legal pages)
 * - places dialogs in the part of the iframe the visitor can actually see
 * Only layout numbers are exchanged with the parent; never any user data.
 */
const MSG = 'wings49-skill-runway:';

export function startEmbed() {
  const html = document.documentElement;
  html.classList.add('sr-embed');

  // Internal links keep embed mode.
  document.addEventListener('click', e => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || a.target === '_blank' || a.origin !== location.origin || a.hash && a.pathname === location.pathname) return;
    const url = new URL(a.href);
    if (!url.searchParams.has('embed')) { url.searchParams.set('embed', '1'); a.href = url.toString(); }
  }, true);

  if (window.parent === window) return;

  let last = 0;
  const send = () => {
    // body height (not documentElement.scrollHeight, which never drops below the iframe height)
    const h = Math.ceil(document.body.getBoundingClientRect().height);
    if (!h || h === last) return;
    last = h;
    window.parent.postMessage({ type: MSG + 'height', height: h }, '*');
  };
  new ResizeObserver(send).observe(document.body);
  window.addEventListener('load', send);
  send();

  // The parent reports which part of the iframe is on screen; dialogs open there.
  window.addEventListener('message', e => {
    if (e.source !== window.parent) return;
    const d = e.data as { type?: string; top?: unknown; height?: unknown } | null;
    if (!d || d.type !== MSG + 'viewport' || typeof d.top !== 'number' || typeof d.height !== 'number') return;
    if (!Number.isFinite(d.top) || !Number.isFinite(d.height)) return;
    html.style.setProperty('--sr-vp-top', Math.max(0, Math.round(d.top)) + 'px');
    html.style.setProperty('--sr-vp-h', Math.max(200, Math.round(d.height)) + 'px');
  });
  window.parent.postMessage({ type: MSG + 'ready' }, '*');
}
