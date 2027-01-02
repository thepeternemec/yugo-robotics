/* Landing-only enhancement: copy the illustrative policy without a backend. */
(() => {
  // Feature split: the accordion changes the product visual.
  const featureSection = document.querySelector('[data-feature-section]');
  if (featureSection) {
    const tabs = [...featureSection.querySelectorAll('[data-feature-tab]')];
    const panels = [...featureSection.querySelectorAll('[data-feature-panel]')];
    const stage = featureSection.querySelector('#feature-stage');
    function selectFeature(tab, focus = false) {
      if (!tab) return;
      const key = tab.dataset.featureTab;
      tabs.forEach((item) => {
        const selected = item === tab;
        item.classList.toggle('active', selected);
        item.setAttribute('aria-selected', String(selected));
        item.tabIndex = selected ? 0 : -1;
        const plus = item.querySelector('.cx-feature-plus');
        if (plus) plus.textContent = selected ? '−' : '+';
      });
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.featurePanel !== key;
      });
      if (stage) stage.setAttribute('aria-labelledby', 'feature-tab-' + key);
      if (focus) tab.focus();
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectFeature(tab));
      tab.addEventListener('keydown', (event) => {
        let next = index;
        if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else return;
        event.preventDefault();
        selectFeature(tabs[next], true);
      });
    });
    selectFeature(tabs[0]);
  }

  const button = document.querySelector('[data-copy-code]');
  if (!button) return;
  const legacyCopy = (text) => {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    area.remove();
    return copied;
  };
  button.addEventListener('click', async () => {
    const source = document.querySelector('#policy-code');
    if (!source) return;
    const text = source.innerText;
    let copied = legacyCopy(text);
    if (!copied && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    button.textContent = copied ? 'Copied' : 'Copy';
    button.setAttribute('aria-live', 'polite');
    setTimeout(() => {
      button.textContent = 'Copy';
    }, 1600);
  });
})();

// Cached dot geometry with a blue light sweep. Render only while the footer is visible.
(() => {
  const canvas = document.querySelector('#halftone');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const printing = matchMedia('print');
  const base = document.createElement('canvas');
  const dots = base.getContext('2d');
  const mask = document.createElement('canvas');
  const ink = mask.getContext('2d', { willReadFrequently: true });
  if (!ink || !dots) return;
  const wordmark = document.querySelector('.footer-lead .brand, .pitch-header .brand').textContent.trim();
  const cycleMs = 5300, sweepMs = cycleMs * .76;
  let w = 0, h = 0, visible = false, frame = 0, rest = 0, start = 0, last = 0;
  function paint(time = 0) {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(base, 0, 0, w, h);
    if (!time || reduced.matches || printing.matches) return;
    const t = (time - start) / sweepMs;
    const eased = t * (.45 + .55 * t * (3 - 2 * t));
    const center = (-.24 + 1.55 * eased) * w;
    const band = w * .17;
    const light = ctx.createLinearGradient(center - band, 0, center + band, h * .3);
    light.addColorStop(0, 'rgba(40,77,255,0)');
    light.addColorStop(.28, 'rgba(80,125,255,.25)');
    light.addColorStop(.5, 'rgba(230,242,255,.84)');
    light.addColorStop(.62, 'rgba(140,184,255,.64)');
    light.addColorStop(1, 'rgba(40,77,255,0)');
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  function tick(time) {
    // Leave the cached wordmark untouched between sweeps.
    if (time - start >= sweepMs) {
      paint();
      rest = setTimeout(sync, Math.max(0, cycleMs - (time - start)));
      return;
    }
    if (time - last >= 32) { paint(time); last = time; }
    frame = requestAnimationFrame(tick);
  }
  function stop() {
    cancelAnimationFrame(frame);
    clearTimeout(rest);
  }
  function sync() {
    stop();
    if (visible && !document.hidden && !reduced.matches && !printing.matches) {
      start = performance.now();
      last = 0;
      frame = requestAnimationFrame(tick);
    } else paint();
  }
  function resize() {
    w = canvas.clientWidth;
    h = Math.round(w / 6);
    if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = base.width = Math.round(w * dpr);
    canvas.height = base.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots.setTransform(dpr, 0, 0, dpr, 0, 0);
    mask.width = w;
    mask.height = h;
    ink.font = '650 100px Geist, sans-serif';
    ink.letterSpacing = '-6px';
    const scale = (.995 * w) / ink.measureText(wordmark).width;
    ink.scale(scale, scale);
    ink.fillText(wordmark, (-.002 * w) / scale, (h * .72) / scale);
    const alpha = ink.getImageData(0, 0, w, h).data;
    const pitch = Math.max(2, Math.round(w / 300));
    const blue = dots.createLinearGradient(0, 0, 0, h);
    blue.addColorStop(0, '#d7e8ff');
    blue.addColorStop(.44, '#8aafff');
    blue.addColorStop(.85, '#386aff');
    blue.addColorStop(1, '#173781');
    dots.fillStyle = blue;
    dots.beginPath();
    for (let y = 0; y < h; y += pitch) {
      const r = pitch * (.47 - .17 * (y / h) ** 2);
      for (let x = 0; x < w; x += pitch) {
        if (alpha[(y * w + x) * 4 + 3] < 100) continue;
        dots.moveTo(x + r, y);
        dots.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    dots.fill();
    paint();
  }
  const sizing = new ResizeObserver(resize);
  const visibility = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible && !w) {
      resize();
      sizing.observe(canvas);
      if (document.fonts.status === 'loading') document.fonts.ready.then(resize);
    }
    sync();
  });
  visibility.observe(canvas);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  printing.addEventListener('change', sync);
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', sync);
})();

// Keep motion local to the visible section, including slides revealed by navigation.
(() => {
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      target.classList.toggle('in-frame', isIntersecting);
    }
  }, {rootMargin:'0px 0px -3% 0px'});
  document.querySelectorAll('.fleet-preview, #questions .faq-list, #faq .t-answers, #pilot .cx-final-inner, .tech-final, #next .round-plan, .site-footer .footer-grid')
    .forEach(section => observer.observe(section));
})();

// Reveal sections once with composited transforms. Content remains visible if scripts fail.
(() => {
  if (!('IntersectionObserver' in window)) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set();
  const landing = !!document.querySelector('.hero-camera');
  const technology = document.body.matches('.landing-page.technology-page');
  // home-motion.css follows scroll position without a JS scroll listener.
  if ((landing || technology) && CSS.supports('animation-timeline: view()') && CSS.supports('animation-range: cover 30% cover 70%')) return;
  function reveal(node, delay = 0, distance = 22) {
    if (reduced.matches || !node.animate) return;
    const animation = node.animate([
      {opacity:technology ? .52 : 0, transform:'translateY(' + distance + 'px)'},
      {opacity:1, transform:'translateY(0)'}
    ], {duration:760, delay, easing:'cubic-bezier(.16,1,.3,1)', fill:'backwards'});
    active.add(animation);
    animation.finished.then(() => active.delete(animation), () => active.delete(animation));
  }
  if (landing) {
    document.querySelectorAll('.hero-first, .hero-second, .hero-highlight, .hero-product, .hero-composio-inner .hero-actions')
      .forEach((node, i) => reveal(node, i * 95));
  }
  const observer = new IntersectionObserver(entries => {
    let order = 0;
    entries.forEach(({target, isIntersecting, boundingClientRect}) => {
      if (!isIntersecting) return;
      observer.unobserve(target);
      // An anchor jump or a fast swipe may already have brought this into view.
      if (reduced.matches || boundingClientRect.top < innerHeight * .8 || target.matches(':focus-within')) return;
      if (technology) {
        reveal(target, 0, 14);
        return;
      }
      if (target.hasAttribute('data-reveal')) {
        // Stagger only items that came into view together.
        reveal(target, Math.min(75 * order++, 225), 20);
        return;
      }
      const items = target.querySelectorAll(':scope > .section-heading, :scope > .tech-copy, :scope > .tech-code-card, :scope > .rank-chart, :scope > .motion-plot, :scope > .foundation-detail, :scope > .tech-steps, :scope > .tech-flow, :scope > .cx-demo, :scope > .origin-grid, :scope > .application-use-cases, :scope > .architecture-flow');
      const cards = landing ? target.querySelectorAll(':scope > .application-use-cases > article, :scope > .cx-integration-grid > .cx-integration, :scope > .origin-grid > article') : [];
      if (landing && cards.length) {
        const heading = target.querySelector(':scope > .section-heading');
        if (heading) reveal(heading);
        cards.forEach((card, i) => reveal(card, 100 + Math.min(i * 80, 320), 30));
        return;
      }
      if (landing && target.matches('.cx-final')) {
        target.querySelectorAll('.cx-final-inner > *').forEach((node, i) => reveal(node, i * 100));
        return;
      }
      const nodes = items.length ? [...items] : [target];
      nodes.forEach((node, i) => reveal(node, Math.min(i * 75, 225), 20));
    });
  }, {rootMargin:'0px 0px 24px 0px'});
  const sections = new Set([
    ...document.querySelectorAll('main .light-sections > section:not(#teach)'),
    ...document.querySelectorAll('main > section:not(.hero)')
  ]);
  sections.forEach(section => {
    // Reveal independent columns as they enter, including when stacked on mobile.
    if (technology) {
      // Keep canvases and controls fixed while their introductions enter.
      if (section.matches('.pilot-review')) observer.observe(section);
      section.querySelectorAll('.t-intro, .section-heading, .t-split > div:first-child, .case-chart, .tech-final > .t-frame')
        .forEach(part => observer.observe(part));
      return;
    }
    const parts = section.querySelectorAll('[data-reveal], .b-copy');
    for (const part of parts.length ? parts : [section]) {
      if (part.getBoundingClientRect().top >= innerHeight) observer.observe(part);
    }
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) active.forEach(animation => animation.cancel());
  });
  matchMedia('print').addEventListener('change', e => {
    if (e.matches) active.forEach(animation => animation.cancel());
  });
})();

// Both bars run for the same interval, with distance proportional to motion speed.
(() => {
  const chart = document.getElementById('motion-chart');
  if (!chart || !('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const replay = chart.querySelector('.speed-replay');
  const bars = [...chart.querySelectorAll('.track i')];
  let animations = [];
  function stop() {
    animations.forEach(animation => animation.cancel());
    animations = [];
  }
  function play() {
    stop();
    if (reduced.matches) return;
    animations = bars.map(bar => bar.animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: 1450, easing: 'cubic-bezier(.3,0,.18,1)' }
    ));
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.intersectionRatio < .45) return;
    observer.disconnect();
    play();
  }, { threshold: .45 });
  observer.observe(chart);
  replay.hidden = false;
  replay.addEventListener('click', play);
  reduced.addEventListener('change', stop);
})();
