// The HTML contains the source results, so every chart also works without animation.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Map();
  const figures = document.querySelectorAll('.b-study figure');

  // On phones, expanding the editor adds a row above the arms.
  const demo = document.querySelector('.motion-workbench');
  const edit = demo.querySelector('.duet-code');
  edit.addEventListener('click', () => {
    if (edit.getAttribute('aria-expanded') !== 'true' || !matchMedia('(max-width:900px)').matches) return;
    const rect = demo.getBoundingClientRect();
    if (rect.top < 64 || rect.bottom > innerHeight) {
      demo.scrollIntoView({block:'center', behavior:reduced.matches ? 'instant' : 'smooth'});
    }
  });

  function finish(figure) {
    const run = active.get(figure);
    if (!run) return;
    cancelAnimationFrame(run.frame);
    for (const row of run.rows) {
      row.bar.style.removeProperty('--fill');
      row.value.textContent = row.original;
    }
    active.delete(figure);
  }

  function play(figure, previous) {
    finish(figure);
    if (reduced.matches || document.hidden) return;
    const rows = Array.from(figure.querySelectorAll('ul:not([hidden]) li'), item => {
      const value = item.querySelector('b');
      const original = value.textContent;
      const end = parseFloat(original);
      const start = previous?.get(item.querySelector('span').textContent) ?? 0;
      return { bar: item.querySelector('i'), value, original, start, end };
    });
    const run = {rows};
    active.set(figure, run);
    const duration = previous ? 580 : 940;
    const stagger = previous ? 0 : 44;
    const started = performance.now();
    function draw(now) {
      rows.forEach(({bar, value, start, end, original}, index) => {
        const elapsed = now - started - index * stagger;
        const t = Math.min(1, Math.max(0, elapsed / duration));
        const score = end + (start - end) * Math.pow(1 - t, 3);
        bar.style.setProperty('--fill', end ? score / end : 0);
        const label = t === 1 ? original : score.toFixed(1) + '%';
        if (value.textContent !== label) value.textContent = label;
      });
      if (now - started < duration + (rows.length - 1) * stagger) {
        run.frame = requestAnimationFrame(draw);
      } else finish(figure);
    }
    draw(started);
  }

  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      if (entry.target.matches('.bench-overview')) entry.target.classList.add('in-view');
      else play(entry.target);
    }
  }, {threshold: .18});
  if (observer) observer.observe(document.querySelector('.bench-overview'));
  for (const figure of figures) {
    if (observer) observer.observe(figure);
    figure.querySelector('[data-replay]').addEventListener('click', () => play(figure));
  }
  reduced.addEventListener('change', () => active.forEach((_, figure) => finish(figure)));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) active.forEach((_, figure) => finish(figure));
  });

  // Match methods by name since results are omitted for some instruction styles.
  const lab = document.querySelector('#RoboLab-120 figure');
  const controls = lab.querySelectorAll('[data-style]');
  const lists = lab.querySelectorAll('ul');
  controls.forEach((button, index) => {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      const previous = new Map(Array.from(lab.querySelectorAll('ul:not([hidden]) li'), row =>
        [row.querySelector('span').textContent, parseFloat(row.querySelector('b').textContent)]
      ));
      controls.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      lists.forEach((list, i) => { list.hidden = i !== index; });
      play(lab, previous);
    });
  });
})();
