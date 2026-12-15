// Start address: opens German unless the visitor chose English before (handover section 7).
(function () {
  var lang = 'de';
  try { if (localStorage.getItem('sr_lang') === 'en') lang = 'en'; } catch (e) {}
  var base = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
  location.replace(base + lang + '/' + location.search + location.hash);
})();
