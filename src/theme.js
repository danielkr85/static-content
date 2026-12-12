// Runs in <head> before the page paints, so a dark-theme visitor never sees a white flash.
// Preference: 'light', 'dark' or auto (no value), stored per browser.
(function () {
  var pref = null;
  try { pref = localStorage.getItem('library-theme'); } catch (e) {}
  var dark = pref ? pref === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();
