/* Unified shell behaviour: DESIGN.md §8. Markup is static in each page; this only adds behaviour.
   Loaded in <head> (no defer) so ?main is applied before first paint. */
(() => {
  const root = document.documentElement;
  root.classList.add('js');

  // ?main=true hides the shell; ?main=false shows it on pages that hide it by default (<html data-main="true">)
  const main = new URLSearchParams(location.search).get('main');
  if (main === 'true') root.dataset.main = 'true';
  if (main === 'false') delete root.dataset.main;

  document.addEventListener('DOMContentLoaded', () => {
    const top = document.querySelector('.shell-top');
    if (!top || root.dataset.main === 'true') return;

    const nav = top.querySelector('.shell-nav');
    const input = top.querySelector('.shell-search input');
    const results = top.querySelector('.shell-results');
    const HOLD_MS = 500;
    let savedY = 0;

    const isTyping = el => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
    const scrollToY = y => window.scrollTo({ top: y, behavior: 'instant' });

    // Mark current page
    const here = location.pathname.replace(/index\.html$/, '');
    nav.querySelectorAll('a').forEach(a => {
      if (a.pathname === here) a.setAttribute('aria-current', 'page');
    });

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

    function render(query) {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = items.filter(it => words.every(w => it.text.includes(w)));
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
      if (refocus) input.focus();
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
          input.focus();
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
          input.focus();
        }
        return;
      }

      // Any other typing goes to search
      if (e.key.length === 1 && !isTyping(e.target)) {
        e.preventDefault();
        closeNav(false);
        input.focus();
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

    // Focused by default (skip on touch: it would pop the on-screen keyboard)
    if (window.matchMedia('(pointer: fine)').matches && !isTyping(document.activeElement)) {
      input.focus({ preventScroll: true });
    }
  });
})();
