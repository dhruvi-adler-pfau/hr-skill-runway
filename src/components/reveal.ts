/**
 * Scroll reveal: elements with class "reveal" ease in when they first scroll into view.
 * Progressive: the page is fully visible without JavaScript, with prefers-reduced-motion, and in print.
 * Only the "in" class is added; React never sets it, so re-renders do not undo it (use on static classNames only).
 */
export function startReveal(): () => void {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return () => {};
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};

  const els = Array.from(document.querySelectorAll<HTMLElement>('.reveal:not(.in)'));
  // Whatever is already on screen stays shown, so nothing blinks out after the first paint.
  const vh = window.innerHeight;
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (r.top < vh && r.bottom > 0) el.classList.add('in');
  }
  document.documentElement.classList.add('sr-anim');

  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  els.forEach(el => { if (!el.classList.contains('in')) io.observe(el); });
  return () => io.disconnect();
}
