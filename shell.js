/* Unified shell behaviour: DESIGN.md §8. Markup is static in each page; this only adds behaviour.
   Loaded in <head> (no defer) so ?main is applied before first paint. */
(() => {
  const root = document.documentElement;
  root.classList.add('js');

  // Theme (opt-in light mode, DESIGN.md §2): stored choice system | light | dark; default dark. Applied before paint.
  const THEME_KEY = 'theme';
  const lightQuery = window.matchMedia('(prefers-color-scheme: light)');
  const storedTheme = () => { try { return localStorage.getItem(THEME_KEY) || 'dark'; } catch { return 'dark'; } };
  function applyTheme(choice) {
    const light = choice === 'light' || (choice === 'system' && lightQuery.matches);
    if (light) root.dataset.theme = 'light'; else delete root.dataset.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = light ? '#e4e8f0' : '#04060f';
  }
  applyTheme(storedTheme());
  lightQuery.addEventListener('change', () => { if (storedTheme() === 'system') applyTheme('system'); });
  document.addEventListener('DOMContentLoaded', () => {
    const select = document.querySelector('.shell-theme select');
    if (!select) return;
    select.value = storedTheme();
    select.addEventListener('change', () => {
      try { localStorage.setItem(THEME_KEY, select.value); } catch {}
      applyTheme(select.value);
    });
  });

  // ?main=true hides the shell; ?main=false shows it on pages that hide it by default (<html data-main="true">)
  const main = new URLSearchParams(location.search).get('main');
  if (main === 'true') root.dataset.main = 'true';
  if (main === 'false') delete root.dataset.main;

  // SPA page lifetime: page scripts pass shellPage.signal to window/document listeners, so an
  // in-place page swap (below) can remove them. Without the SPA it simply never aborts.
  let life = new AbortController();
  window.shellPage = { get signal() { return life.signal; } };

  document.addEventListener('DOMContentLoaded', () => {
    const top = document.querySelector('.shell-top');
    if (!top || root.dataset.main === 'true') return;

    const nav = top.querySelector('.shell-nav');
    const input = top.querySelector('.shell-search input');
    const results = top.querySelector('.shell-results');
    const HOLD_MS = 500;
    let savedY = 0;

    // Header height for sticky sub-bars
    const setH = () => root.style.setProperty('--shell-h', top.offsetHeight + 'px');
    setH();
    new ResizeObserver(setH).observe(top);

    const isTyping = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
    const scrollToY = y => window.scrollTo({ top: y, behavior: 'instant' });

    // Mark current page
    const norm = path => path.replace(/index\.html$/, '');
    function markCurrent() {
      const here = norm(location.pathname);
      nav.querySelectorAll('a').forEach(a => {
        if (a.origin === location.origin && a.pathname === here) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    }
    markCurrent();

    // Search index = the nav's own links (+ data-keywords); sub-page links carry their parent's label
    const items = [...nav.querySelectorAll('a')].map(a => {
      const parent = a.closest('.shell-sub')?.parentElement.querySelector(':scope > a');
      const label = a.textContent.trim();
      const parentLabel = parent ? parent.textContent.trim() : '';
      return {
        href: a.getAttribute('href'),
        label,
        parentLabel,
        text: `${label} ${parentLabel} ${a.dataset.keywords || ''}`.toLowerCase(),
      };
    });

    // Headings and cards on the current page are searchable too (read live, so SPA swaps stay current)
    function pageItems() {
      const seen = new Set(items.map(it => it.label.toLowerCase()));
      const out = [];
      document.querySelectorAll('main h1, main h2, main h3').forEach(h => {
        const label = h.textContent.replace(/\s+/g, ' ').replace(/^\d+ \/\s*/, '').trim();
        const id = h.id || (h.closest('[id]') || {}).id;
        if (!label || !id || seen.has(label.toLowerCase())) return;
        seen.add(label.toLowerCase());
        const card = h.closest('article, section');
        out.push({ href: location.pathname + '#' + id, label, parentLabel: 'This page', text: `${label} ${card ? card.textContent : ''}`.replace(/\s+/g, ' ').toLowerCase() });
      });
      return out;
    }

    // Full-site index (generated from content/*.toml into /search-index.json): loaded once, on first use
    let extra = [];
    let indexRequested = false;
    function loadIndex() {
      if (indexRequested) return;
      indexRequested = true;
      fetch('/search-index.json').then(r => r.ok ? r.json() : []).then(list => {
        extra = list.map(e => ({ href: e.href, label: e.label, parentLabel: e.crumb, text: e.text }));
        if (input.value.trim()) render(input.value.replace(/^\s+/, ''));
      }).catch(() => {});
    }
    input.addEventListener('focus', loadIndex);

    function render(query) {
      loadIndex();
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      const seen = new Set();
      const pool = [...items, ...extra, ...pageItems()].filter(it => {
        const k = it.label.toLowerCase();
        return seen.has(k) ? false : (seen.add(k), true);
      });
      const hits = pool.filter(it => words.every(w => it.text.includes(w)));
      const count = document.createElement('p');
      count.className = 'shell-count';
      count.textContent = hits.length ? `${hits.length} result${hits.length > 1 ? 's' : ''}` : 'No matches';
      const list = document.createElement('ul');
      for (const it of hits) {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = it.href;
        if (it.parentLabel) {
          const crumb = document.createElement('span');
          crumb.className = 'shell-crumb';
          crumb.textContent = `${it.parentLabel} /`;
          a.append(crumb);
        }
        a.append(it.label);
        li.append(a);
        list.append(li);
      }
      results.replaceChildren(count, list);
    }

    // Searching hides the page; clearing restores it at the remembered scroll position
    function setSearching(on) {
      if (on === root.classList.contains('shell-searching')) return;
      if (on) {
        savedY = window.scrollY;
        root.classList.add('shell-searching');
        results.hidden = false;
        scrollToY(0);
      } else {
        root.classList.remove('shell-searching');
        results.hidden = true;
        results.replaceChildren();
        scrollToY(savedY);
      }
    }

    function update() {
      const value = input.value.replace(/^\s+/, ''); // ignore leading spaces
      if (value !== input.value) input.value = value;
      setSearching(value !== '');
      if (value) render(value);
    }

    function clearSearch() {
      input.value = '';
      update();
    }

    input.addEventListener('input', update);

    // Nav dropdown
    const menuLinks = () => [...nav.querySelectorAll('.shell-menu > li > a')];
    function openNav() {
      nav.open = true;
      const links = menuLinks();
      (links.find(a => a.hasAttribute('aria-current')) || links[0]).focus();
    }
    function closeNav(refocus) {
      if (!nav.open) return;
      nav.open = false;
      if (refocus) input.focus({ preventScroll: true });
    }

    // Outside click only closes the menu; nothing underneath reacts
    const outside = e => nav.open && !nav.contains(e.target);
    document.addEventListener('mousedown', e => { if (outside(e)) e.preventDefault(); }, true);
    document.addEventListener('click', e => {
      if (!outside(e)) return;
      e.preventDefault();
      e.stopPropagation();
      closeNav(false);
    }, true);

    function moveFocus(list, step) {
      if (!list.length) return;
      const i = list.indexOf(document.activeElement);
      list[(i + step + list.length) % list.length].focus();
    }

    // Esc: tap (< 0.5s) toggles menu; hold (>= 0.5s) clears search, with ring shown while held (CSS delays it 0.1s)
    let escDown = false;
    let escHeld = false;
    let escTimer;
    const stopHold = () => {
      clearTimeout(escTimer);
      root.classList.remove('shell-holding');
    };

    document.addEventListener('keydown', e => {
      if (frame && modalOpen()) { // focus slipped out of the modal: Esc closes it, nothing else reacts
        if (e.key === 'Escape') leaveConnect();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault(); // also stops type=search clearing itself on tap
        if (escDown) return; // ignore auto-repeat
        escDown = true;
        escHeld = false;
        root.classList.add('shell-holding');
        escTimer = setTimeout(() => {
          escHeld = true;
          stopHold();
          clearSearch();
          input.focus({ preventScroll: true });
        }, HOLD_MS);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // Menu open: keys never reach search. A page's first letter (underlined) jumps to it
      if (nav.open && e.key.length === 1) {
        e.preventDefault();
        const key = e.key.toLowerCase();
        const hit = menuLinks().find(a => a.textContent.trim().toLowerCase().startsWith(key));
        if (hit) {
          closeNav(false);
          hit.click();
        }
        return;
      }

      // Space: focus search without typing it; inside search, leading spaces are ignored
      if (e.key === ' ') {
        if (e.target === input) {
          if (!input.value) e.preventDefault();
        } else if (!isTyping(e.target)) {
          e.preventDefault();
          closeNav(false);
          input.focus({ preventScroll: true });
        }
        return;
      }

      // Any other typing goes to search
      if (e.key.length === 1 && !isTyping(e.target)) {
        e.preventDefault();
        closeNav(false);
        input.focus({ preventScroll: true });
        input.value += e.key;
        update();
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const step = e.key === 'ArrowDown' ? 1 : -1;
        if (nav.open) {
          e.preventDefault();
          moveFocus(menuLinks(), step);
        } else if (e.target === input || results.contains(e.target)) {
          e.preventDefault();
          moveFocus([input, ...results.querySelectorAll('a')], step);
        }
        return;
      }

      if (e.key === 'Enter' && e.target === input) {
        const first = results.querySelector('a');
        if (first) first.click();
      }
    });

    document.addEventListener('keyup', e => {
      if (e.key !== 'Escape' || !escDown) return;
      escDown = false;
      stopHold();
      if (escHeld) return;
      if (nav.open) closeNav(true);
      else openNav();
    });

    window.addEventListener('blur', () => {
      escDown = false;
      stopHold();
    });

    /* ---------- SPA (DESIGN.md §8.4): main pages swap <main> in place ----------
       Pages stay separate files (no-JS visitors and direct links load them normally).
       With JS, links between SPA pages fetch the target page and swap its <main>, title,
       stylesheets and page scripts in, with a quick fade. Anything else loads normally. */
    const SPA = new Set(['/', '/about/', '/projects/', '/blog/']);
    const FADE_MS = 50;
    const wait = ms => new Promise(r => setTimeout(r, ms));
    let current = norm(location.pathname);
    let navSeq = 0;

    function resetShell() {
      closeNav(false);
      input.value = '';
      root.classList.remove('shell-searching');
      results.hidden = true;
      results.replaceChildren();
    }

    function loadSheet(href, before) {
      return new Promise(resolve => {
        const l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = href;
        l.onload = l.onerror = resolve;
        document.head.insertBefore(l, before);
      });
    }

    /* ---------- Connect modal (DESIGN.md §9.6) ----------
       From an SPA page, /connect/ opens in an overlay iframe (keeps its own CSS isolated) and the
       URL becomes /connect/. Its backdrop/Esc close it (Back does too); its Home button goes Home. */
    const CONNECT = '/connect/';
    let frame = null;
    const modalOpen = () => root.classList.contains('shell-modal-open');

    function openConnect(push = true) {
      navSeq++; // cancel any in-flight page swap so history stays in order
      root.classList.remove('shell-leaving');
      resetShell();
      if (!frame) {
        frame = document.createElement('iframe');
        frame.className = 'shell-modal';
        frame.title = 'Contact card';
        frame.setAttribute('role', 'dialog');
        frame.setAttribute('aria-modal', 'true');
        frame.setAttribute('aria-label', 'Contact card');
        frame.src = CONNECT;
        frame.addEventListener('load', () => {
          frame.classList.add('is-loaded');
          if (modalOpen()) frame.focus();
        });
        document.body.append(frame);
      }
      root.classList.add('shell-modal-open');
      document.querySelectorAll('body > :not(.shell-modal)').forEach(el => { el.inert = true; }); // focus trap
      frame.focus();
      if (push) {
        history.replaceState({ ...history.state, y: window.scrollY }, '');
        history.pushState({ connect: true }, '', CONNECT);
      }
    }

    function closeConnect() {
      if (!modalOpen()) return;
      root.classList.remove('shell-modal-open');
      document.querySelectorAll('body > [inert]').forEach(el => { el.inert = false; });
      if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    }

    function leaveConnect() {
      if (history.state && history.state.connect) {
        history.back(); // popstate closes it
      } else {
        closeConnect();
        history.replaceState({ y: window.scrollY }, '', current);
      }
    }

    window.addEventListener('message', e => {
      if (!frame || e.source !== frame.contentWindow) return;
      const what = e.data && e.data.connect;
      if (what === 'close') leaveConnect();
      if (what === 'home') {
        closeConnect();
        if (current === '/') {
          history.replaceState({ y: 0 }, '', '/');
          scrollToY(0);
        } else {
          go(new URL('/', location.href), { replace: true });
        }
      }
    });

    // replace: swap the current history entry instead of adding one (y = scroll to restore)
    async function go(url, { push = true, replace = false, y = 0 } = {}) {
      const seq = ++navSeq;
      closeConnect();
      const fromY = root.classList.contains('shell-searching') ? savedY : window.scrollY; // search scrolls to top
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      resetShell();
      root.classList.add('shell-leaving');
      let doc;
      try {
        const [res] = await Promise.all([fetch(url.pathname), wait(reduce ? 0 : FADE_MS)]);
        if (!res.ok) throw new Error(res.status);
        doc = new DOMParser().parseFromString(await res.text(), 'text/html');
      } catch {
        location.href = url.href;
        return;
      }
      if (seq !== navSeq) return;
      const fresh = doc.querySelector('main');
      const old = document.querySelector('main');
      if (!fresh || !old) {
        location.href = url.href;
        return;
      }

      // Stylesheets: load the new page's first (kept before shell.css, as in the page), drop the rest after the swap
      const shellCss = document.querySelector('link[rel="stylesheet"][href="/shell.css"]');
      const want = [...doc.querySelectorAll('head link[rel="stylesheet"]')].map(l => new URL(l.getAttribute('href'), url).href);
      const have = [...document.querySelectorAll('head link[rel="stylesheet"]')];
      await Promise.all(want.filter(h => !have.some(l => l.href === h)).map(h => loadSheet(h, shellCss)));
      if (seq !== navSeq) return;

      if (replace) history.replaceState({ y: 0 }, '', url.href);
      else if (push) {
        history.replaceState({ ...history.state, y: fromY }, '');
        history.pushState({ y: 0 }, '', url.href);
      }
      current = norm(url.pathname);
      document.title = doc.title;
      const desc = doc.querySelector('meta[name="description"]');
      document.querySelector('meta[name="description"]')?.setAttribute('content', desc ? desc.content : '');
      document.body.className = doc.body.className;
      life.abort();
      life = new AbortController();
      old.replaceWith(document.importNode(fresh, true));
      have.forEach(l => { if (l !== shellCss && !want.includes(l.href)) l.remove(); });
      markCurrent();

      // Page scripts run again on each visit (a new <script> element always executes)
      document.querySelectorAll('script[data-shell-page]').forEach(s => s.remove());
      for (const s of doc.querySelectorAll('script[src]')) {
        const src = new URL(s.getAttribute('src'), url).href;
        if (new URL(src).pathname === '/shell.js') continue;
        const el = document.createElement('script');
        el.src = src;
        el.async = false;
        el.dataset.shellPage = '';
        document.body.append(el);
      }

      const target = url.hash && document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (target) target.scrollIntoView();
      else scrollToY(y);
      requestAnimationFrame(() => root.classList.remove('shell-leaving'));
    }

    document.addEventListener('click', e => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.origin !== location.origin) return;
      const path = norm(a.pathname);
      if (!SPA.has(current)) return;                   // tools and other pages: no SPA
      if (path === CONNECT) {
        e.preventDefault();
        openConnect();
        return;
      }
      if (!SPA.has(path)) return;                      // tools load normally
      if (path === current && a.hash) { resetShell(); return; } // in-page anchor: native jump, search closed
      e.preventDefault();
      if (path === current) {
        resetShell();
        scrollToY(0);
        return;
      }
      go(new URL(a.href));
    });

    if (SPA.has(current)) {
      history.scrollRestoration = 'manual';
      history.replaceState({ ...history.state, y: window.scrollY }, '');
      window.addEventListener('popstate', e => {
        const path = norm(location.pathname);
        if (path === CONNECT) {
          openConnect(false);
          return;
        }
        closeConnect();
        if (path === current) return; // hash change within the page, or the modal closing
        if (SPA.has(path)) go(new URL(location.href), { push: false, y: (e.state && e.state.y) || 0 });
        else location.reload();
      });
    }

    // Focused by default (skip on touch: it would pop the on-screen keyboard)
    if (window.matchMedia('(pointer: fine)').matches && !isTyping(document.activeElement)) {
      input.focus({ preventScroll: true });
    }
  });
})();
