(() => {
  'use strict';
  const progress = document.getElementById('reading-progress');
  const article = document.getElementById('article-content');
  if (!progress || !article) return;
  let queued = false;
  function update() {
    queued = false;
    const loading = article.getAttribute('aria-busy') === 'true' || !!article.querySelector('.error-state');
    progress.hidden = loading;
    if (loading) return;
    const top = document.querySelector('.site-header').getBoundingClientRect().bottom;
    const rect = article.getBoundingClientRect();
    const travel = rect.height - (innerHeight - top);
    const fraction = travel > 0 ? Math.max(0, Math.min(1, (top - rect.top) / travel)) : rect.bottom <= innerHeight ? 1 : 0;
    const percent = Math.round(fraction * 100);
    progress.style.setProperty('--reading-progress', String(fraction));
    progress.setAttribute('aria-valuenow', String(percent));
    progress.setAttribute('aria-valuetext', `${percent}% 已阅读`);
  }
  function schedule() {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }
  addEventListener('scroll', schedule, {passive: true});
  addEventListener('resize', schedule, {passive: true});
  new MutationObserver(schedule).observe(article, {childList: true, attributes: true, attributeFilter: ['aria-busy']});
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(article);
  schedule();
})();

(() => {
  'use strict';
  const root = document.documentElement;
  const toggle = document.getElementById('toc-toggle');
  function updateToggle() {
    const expanded = root.dataset.toc !== 'collapsed';
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.title = expanded ? '收起本页内容' : '展开本页内容';
    toggle.setAttribute('aria-label', toggle.title);
  }
  if (toggle) {
    updateToggle();
    toggle.addEventListener('click', () => {
      const collapsed = root.dataset.toc !== 'collapsed';
      root.dataset.toc = collapsed ? 'collapsed' : 'expanded';
      try { localStorage.setItem('vt-toc-collapsed', String(collapsed)); } catch {}
      updateToggle();
    });
  }

  bindResize('sidebar', 1000, 220, 560, 1);
  bindResize('toc', 1101, 144, 300, -1);

  function bindResize(name, breakpoint, min, max, direction) {
    const panel = document.querySelector('.' + name);
    const resizer = document.getElementById(name + '-resizer');
    if (!panel || !resizer) return;
    const desktop = matchMedia(`(min-width: ${breakpoint}px)`);
    const storageKey = `vt-${name}-width`;
    const property = `--${name}-width`;
    let preferredWidth = null;
    let drag = null;
    try {
      const saved = Number(localStorage.getItem(storageKey));
      if (Number.isFinite(saved) && saved >= min && saved <= max) preferredWidth = saved;
    } catch {}

    const maximumWidth = () => name === 'sidebar' ? Math.min(max, innerWidth - 560) : max;
    const clampWidth = width => Math.round(Math.max(min, Math.min(maximumWidth(), width)));
    function persist() {
      try {
        if (preferredWidth === null) localStorage.removeItem(storageKey);
        else localStorage.setItem(storageKey, String(preferredWidth));
      } catch {}
    }
    function update() {
      resizer.hidden = !desktop.matches;
      if (desktop.matches && preferredWidth !== null) root.style.setProperty(property, `${clampWidth(preferredWidth)}px`);
      else root.style.removeProperty(property);
      if (!desktop.matches) return;
      const width = Math.round(panel.getBoundingClientRect().width);
      resizer.setAttribute('aria-valuemin', String(min));
      resizer.setAttribute('aria-valuemax', String(maximumWidth()));
      resizer.setAttribute('aria-valuenow', String(width));
      resizer.setAttribute('aria-valuetext', `${width} 像素`);
    }
    function resize(width) {
      preferredWidth = clampWidth(width);
      update();
    }
    function finishDrag(cancel = false) {
      if (!drag) return;
      const previous = drag;
      drag = null;
      document.body.classList.remove('sidebar-resizing');
      if (cancel) preferredWidth = previous.preferredWidth;
      if (resizer.hasPointerCapture(previous.pointerId)) resizer.releasePointerCapture(previous.pointerId);
      update();
      persist();
    }
    resizer.addEventListener('pointerdown', event => {
      if (!desktop.matches || root.dataset[name] === 'collapsed' || !event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      drag = { pointerId: event.pointerId, startX: event.clientX, startWidth: panel.getBoundingClientRect().width, preferredWidth };
      resizer.focus({ preventScroll: true });
      resizer.setPointerCapture(event.pointerId);
      document.body.classList.add('sidebar-resizing');
    });
    resizer.addEventListener('pointermove', event => {
      if (drag && event.pointerId === drag.pointerId) resize(drag.startWidth + direction * (event.clientX - drag.startX));
    });
    resizer.addEventListener('pointerup', event => { if (drag?.pointerId === event.pointerId) finishDrag(); });
    resizer.addEventListener('pointercancel', event => { if (drag?.pointerId === event.pointerId) finishDrag(true); });
    resizer.addEventListener('lostpointercapture', event => { if (drag?.pointerId === event.pointerId) finishDrag(); });
    resizer.addEventListener('dblclick', () => {
      if (!desktop.matches) return;
      preferredWidth = null;
      update();
      persist();
    });
    resizer.addEventListener('keydown', event => {
      if (!desktop.matches) return;
      if (event.key === 'Escape' && drag) { event.preventDefault(); finishDrag(true); return; }
      const width = panel.getBoundingClientRect().width;
      const step = direction * (event.shiftKey ? 40 : 16);
      const next = { ArrowLeft: width - step, ArrowRight: width + step, Home: min, End: maximumWidth() }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      resize(next);
      persist();
    });
    addEventListener('resize', () => {
      if (!desktop.matches && drag) finishDrag(true);
      update();
    }, { passive: true });
    if (name === 'toc' && 'ResizeObserver' in window) new ResizeObserver(() => {
      if (desktop.matches && root.dataset.toc !== 'collapsed' && panel.offsetWidth) update();
    }).observe(panel);
    update();
  }
})();
