// Three illustrative shifts, each eight hours long, starting at 06:00.
(() => {
  const panel = document.querySelector('#productivity');
  const group = panel.querySelector('[data-ring]');
  const indicator = panel.querySelector('[data-indicator]');
  const buttons = panel.querySelectorAll('[data-shifts]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const steps = 144;
  const ticks = Array.from({length: steps}, (_, i) => {
    const path = document.createElementNS(group.namespaceURI,'path');
    const long = i % 6 === 0;
    path.setAttribute('d', long ? 'M377 240H436' : 'M385 240H426');
    path.setAttribute('stroke-width',long ? '3.8' : '3');
    path.setAttribute('transform','rotate(' + i * 360 / steps + ' 240 240)');
    path.setAttribute('stroke', i < 48 ? '#eef4ff' : 'hsl(' + (215 + (i-48)/5) + ' 100% ' + (72 - (i-48)/6) + '%)');
    group.append(path);
    return path;
  });
  let current = 0, frame;
  function paint(value) {
    current = value;
    ticks.forEach((tick, i) => tick.setAttribute('opacity', i < value * 6 ? '1' : '.19'));
    indicator.style.transform = 'rotate(' + value * 15 + 'deg)';
  }
  function select(shifts, animate) {
    const hours = shifts * 8;
    buttons.forEach(b => b.setAttribute('aria-pressed',String(Number(b.dataset.shifts) === shifts)));
    panel.querySelector('[data-hours]').textContent = hours;
    panel.querySelector('[data-gain]').textContent = shifts === 1 ? '8 hours' : '+' + (hours-8) + ' hours';
    panel.querySelector('[data-context]').textContent = shifts === 1 ? 'per day · baseline' : 'per day vs. one shift';
    cancelAnimationFrame(frame);
    if (!animate || reduced.matches) return paint(hours);
    const start = performance.now(), from = current;
    function draw(now) {
      const t = Math.min(1,Math.max(0,(now-start)/820));
      paint(from + (hours-from) * (1-(1-t)**3));
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }
  panel.querySelector('.shift-selector').hidden = false;
  buttons.forEach(b => b.addEventListener('click', () => select(Number(b.dataset.shifts),true)));
  select(3,false);
  if (!reduced.matches && 'IntersectionObserver' in window) {
    const reveal = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      reveal.disconnect();
      const selected = panel.querySelector('[data-shifts][aria-pressed=true]');
      paint(0);
      select(Number(selected.dataset.shifts),true);
    },{threshold:.18});
    reveal.observe(panel.querySelector('.shift-face'));
  }
})();
