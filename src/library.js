// Landing page: filters the cards by category, tags (all must match) and search text.
// The filter lives in the URL hash (#category=guides&tag=woodworking&q=desk), so a filtered view can be linked.
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  var cards = $$('.card');
  var sideDocs = $$('.cat-docs li');
  var q = $('#q');
  var grid = $('#grid');
  var empty = $('#empty');
  var active = $('#active');
  var title = $('#view-title');
  var sub = $('#view-sub');
  var defaultTitle = title.textContent;
  var defaultSub = sub.textContent;
  var catLabels = {};
  $$('.cat').forEach(function (li) { catLabels[li.dataset.cat] = $('.lbl', li).textContent; });

  // Sidebar doc links carry the same data as their card, matched by URL.
  var cardByUrl = {};
  cards.forEach(function (c) { cardByUrl[$('h3 a', c).getAttribute('href')] = c; });

  var state = readHash();

  function readHash() {
    var p = new URLSearchParams(location.hash.slice(1));
    return {
      cat: p.get('category') || '',
      tags: p.getAll('tag').filter(Boolean),
      q: p.get('q') || '',
    };
  }

  function writeHash() {
    var p = new URLSearchParams();
    if (state.cat) p.set('category', state.cat);
    state.tags.forEach(function (t) { p.append('tag', t); });
    if (state.q) p.set('q', state.q);
    var h = p.toString();
    history.replaceState(null, '', h ? '#' + h : location.pathname);
  }

  function matches(card, useCat) {
    if (useCat && state.cat && card.dataset.cat !== state.cat) return false;
    var tags = card.dataset.tags.split(' ');
    for (var i = 0; i < state.tags.length; i++) if (tags.indexOf(state.tags[i]) === -1) return false;
    if (state.q) {
      var hay = card.dataset.search;
      var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var j = 0; j < words.length; j++) if (hay.indexOf(words[j]) === -1) return false;
    }
    return true;
  }

  function render() {
    var shown = 0;
    cards.forEach(function (c) {
      var ok = matches(c, true);
      c.hidden = !ok;
      if (ok) shown++;
    });
    // The sidebar keeps every category visible but narrows its links to the tags and search.
    sideDocs.forEach(function (li) {
      var c = cardByUrl[$('a', li).getAttribute('href')];
      li.hidden = c ? !matches(c, false) : false;
    });
    empty.hidden = shown > 0;
    grid.hidden = shown === 0;

    $$('[data-filter-all]', $('.side-nav')).forEach(function (b) { b.classList.toggle('on', !state.cat && !state.tags.length && !state.q); });
    $$('.cat-btn').forEach(function (b) { b.classList.toggle('on', b.dataset.filterCat === state.cat); });
    $$('.chip').forEach(function (b) { b.classList.toggle('on', state.tags.indexOf(b.dataset.filterTag) !== -1); });
    if (q.value !== state.q) q.value = state.q;

    if (state.cat) title.textContent = catLabels[state.cat] || state.cat;
    else if (state.tags.length) title.textContent = state.tags.map(function (t) { return '#' + t; }).join(' + ');
    else if (state.q) title.textContent = 'Search';
    else title.textContent = defaultTitle;
    var filtered = state.cat || state.tags.length || state.q;
    sub.textContent = filtered ? shown + (shown === 1 ? ' document' : ' documents') : defaultSub;
    document.title = filtered ? title.textContent + ' · ' + defaultTitle : defaultTitle;

    active.innerHTML = '';
    var pills = [];
    if (state.cat) pills.push(['category', state.cat, catLabels[state.cat] || state.cat]);
    state.tags.forEach(function (t) { pills.push(['tag', t, '#' + t]); });
    if (state.q) pills.push(['q', state.q, '“' + state.q + '”']);
    active.hidden = !pills.length;
    pills.forEach(function (p) {
      var span = document.createElement('span');
      span.className = 'pill';
      span.textContent = p[2];
      var x = document.createElement('button');
      x.type = 'button';
      x.setAttribute('aria-label', 'Remove filter ' + p[2]);
      x.textContent = '×';
      x.addEventListener('click', function () { remove(p[0], p[1]); });
      span.appendChild(x);
      active.appendChild(span);
    });
    if (pills.length > 1) {
      var clear = document.createElement('button');
      clear.type = 'button';
      clear.className = 'clear';
      clear.textContent = 'Clear all';
      clear.addEventListener('click', reset);
      active.appendChild(clear);
    }
  }

  function update() { writeHash(); render(); }
  function reset() { state = { cat: '', tags: [], q: '' }; update(); }
  function remove(kind, value) {
    if (kind === 'category') state.cat = '';
    else if (kind === 'tag') state.tags = state.tags.filter(function (t) { return t !== value; });
    else state.q = '';
    update();
  }

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-filter-cat],[data-filter-tag],[data-filter-all]');
    if (!b) return;
    if ('filterAll' in b.dataset) reset();
    else if (b.dataset.filterCat) {
      state.cat = state.cat === b.dataset.filterCat ? '' : b.dataset.filterCat;
      update();
    } else {
      var t = b.dataset.filterTag;
      var i = state.tags.indexOf(t);
      if (i === -1) state.tags.push(t); else state.tags.splice(i, 1);
      update();
    }
    if (b.closest('.sidebar')) closeSide();
    if (b.closest('.card')) window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  var typing;
  q.addEventListener('input', function () {
    state.q = q.value.trim();
    clearTimeout(typing);
    typing = setTimeout(update, 80);
  });
  q.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { state.q = ''; update(); q.blur(); }
    if (ev.key === 'Enter') {
      var first = cards.filter(function (c) { return !c.hidden; })[0];
      if (first) location.href = $('h3 a', first).href;
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === '/' && document.activeElement !== q && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      ev.preventDefault();
      q.focus();
    }
  });
  window.addEventListener('hashchange', function () { state = readHash(); render(); });

  // Collapsible categories, remembered per browser.
  var collapsed = {};
  try { collapsed = JSON.parse(localStorage.getItem('library-collapsed')) || {}; } catch (e) {}
  $$('.cat').forEach(function (li) {
    var btn = $('.cat-toggle', li);
    function set(c) {
      li.classList.toggle('collapsed', c);
      btn.setAttribute('aria-expanded', String(!c));
    }
    set(!!collapsed[li.dataset.cat]);
    btn.addEventListener('click', function () {
      collapsed[li.dataset.cat] = !collapsed[li.dataset.cat];
      set(collapsed[li.dataset.cat]);
      try { localStorage.setItem('library-collapsed', JSON.stringify(collapsed)); } catch (e) {}
    });
  });

  // Drawer on small screens.
  var side = $('#sidebar');
  var scrim = $('.scrim');
  function openSide() { side.classList.add('open'); scrim.hidden = false; }
  function closeSide() { side.classList.remove('open'); scrim.hidden = true; }
  $('.open-side').addEventListener('click', openSide);
  $('.close-side').addEventListener('click', closeSide);
  scrim.addEventListener('click', closeSide);

  // Theme: auto → light → dark.
  var themeBtn = $('#theme');
  var label = $('[data-theme-label]', themeBtn);
  function pref() { try { return localStorage.getItem('library-theme'); } catch (e) { return null; } }
  function applyTheme() {
    var p = pref();
    var dark = p ? p === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    label.textContent = 'Theme: ' + (p || 'auto');
  }
  themeBtn.addEventListener('click', function () {
    var next = { null: 'light', light: 'dark', dark: null }[pref()];
    try { next ? localStorage.setItem('library-theme', next) : localStorage.removeItem('library-theme'); } catch (e) {}
    applyTheme();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  applyTheme();

  render();
})();
