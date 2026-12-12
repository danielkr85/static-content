// Added to every document by the build: a small "Library" button in the bottom-left corner.
// It lives in a shadow root, so the document's CSS can't restyle it and its CSS can't leak into the document.
// Turn it off for one document with <meta name="library-nav" content="off">.
(function () {
  if (window.top !== window || document.getElementById('library-nav')) return;
  var host = document.createElement('div');
  host.id = 'library-nav';
  var root = host.attachShadow({ mode: 'open' });
  root.innerHTML =
    '<style>' +
    ':host{all:initial}' +
    'a{position:fixed;left:14px;bottom:14px;z-index:2147483000;display:flex;align-items:center;gap:6px;' +
    'padding:7px 12px 7px 9px;border-radius:999px;font:500 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;' +
    'color:#fff;background:rgba(23,26,33,.78);text-decoration:none;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);' +
    'box-shadow:0 4px 14px rgba(0,0,0,.18);opacity:.72;transition:opacity .15s,transform .15s}' +
    'a:hover,a:focus-visible{opacity:1;transform:translateY(-1px)}' +
    'a:focus-visible{outline:2px solid #7aa2ff;outline-offset:2px}' +
    'svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '@media print{a{display:none}}' +
    '</style>' +
    '<a href="/" title="Back to the library"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg>Library</a>';
  (document.body || document.documentElement).appendChild(host);
})();
