/*
 * Wings49 HR Skill Runway: embed on another page (e.g. the Adler & Pfau / Wings49 website).
 *
 *   <div data-skill-runway data-lang="de"></div>
 *   <script src="https://YOUR-TOOL-HOST/embed.js" defer></script>
 *
 * Creates an iframe that grows and shrinks with its content. Only layout numbers are exchanged.
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var origin = new URL(script.src).origin;
  var base = script.src.replace(/embed\.js(\?.*)?$/, '');
  var MSG = 'wings49-skill-runway:';
  document.querySelectorAll('[data-skill-runway]').forEach(function (el) {
    if (el.getAttribute('data-skill-runway-ready')) return;
    el.setAttribute('data-skill-runway-ready', '1');
    var lang = el.getAttribute('data-lang') === 'en' ? 'en' : 'de';
    var f = document.createElement('iframe');
    f.src = base + lang + '/?embed=1';
    f.title = lang === 'de' ? 'Wings49 HR Skill Runway – Rechner' : 'Wings49 HR Skill Runway – calculator';
    f.style.cssText = 'width:100%;border:0;display:block;min-height:600px;height:1200px';
    el.appendChild(f);

    var viewport = function () {
      if (!f.contentWindow) return;
      var r = f.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight;
      f.contentWindow.postMessage({ type: MSG + 'viewport', top: Math.max(0, -r.top), height: Math.min(vh, Math.max(0, r.bottom) - Math.max(0, r.top)) || vh }, origin);
    };
    var raf = 0;
    var schedule = function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; viewport(); }); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);

    window.addEventListener('message', function (e) {
      if (e.origin !== origin || e.source !== f.contentWindow) return;
      var d = e.data;
      if (!d || typeof d.type !== 'string') return;
      if (d.type === MSG + 'height' && typeof d.height === 'number' && isFinite(d.height)) {
        f.style.height = Math.max(400, Math.min(d.height, 100000)) + 'px';
        schedule();
      } else if (d.type === MSG + 'ready') viewport();
    });
  });
})();
