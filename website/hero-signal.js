/* Original vertical-bar ribbon animation inspired by the reference layout. */
(() => {
  const hero = document.querySelector('.hero-composio');
  const canvas = document.querySelector('#hero-signal');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!hero || !canvas) return;
  const context = canvas.getContext('2d');
  if (!context) return;

  let width = 0, height = 0, dpr = 1, frame = 0, visible = true, last = 0;
  const bar = 2;
  const layers = [
    {phase: 0.0, alpha: 0.30, step: 18, speed: 0.00022, colorA: '#00e5ff', colorB: '#2f4cff'},
    {phase: 1.7, alpha: 0.22, step: 30, speed: 0.00016, colorA: '#2f4cff', colorB: '#8a5cff'},
    {phase: 3.4, alpha: 0.16, step: 12, speed: 0.00028, colorA: '#22ffb0', colorB: '#00a8ff'}
  ];

  function draw(time) {
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = 'lighter';
    const sideWidth = width * 0.36;
    const columns = Math.ceil(sideWidth / bar);
    for (const layer of layers) {
      for (const side of [-1, 1]) {
        const sidePhase = side < 0 ? 0 : 2.3;
        for (let i = 0; i < columns; i++) {
          const edge = 1 - i / columns;
          if (edge < 0.04) continue;
          const x = side < 0 ? i * bar : width - (i + 1) * bar;
          const p = i / 42 + time * layer.speed + layer.phase + sidePhase;
          const wave =
            Math.sin(p) * 0.52 +
            Math.sin(p * 2.17 + 1.2) * 0.24 +
            Math.sin(p * 0.47 + 0.6) * 0.24;
          const raw = (0.16 + (wave * 0.5 + 0.5) * 0.34) * height;
          const h = Math.max(layer.step, Math.round(raw / layer.step) * layer.step);
          const drift = Math.sin(p * 0.78 + sidePhase) * height * 0.035;
          const y = height * 0.5 - h * 0.5 + drift;
          context.globalAlpha = layer.alpha * (0.35 + edge * 0.65);
          context.fillStyle = layer.gradient;
          context.fillRect(x, y, bar * 0.78, h);
        }
      }
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
  }

  function tick(time) {
    frame = 0;
    if (!visible || document.hidden || reduced.matches) return;
    if (time - last < 33) { frame = requestAnimationFrame(tick); return; }
    last = time;
    draw(time);
    frame = requestAnimationFrame(tick);
  }
  function start() {
    if (!frame && visible && !document.hidden && !reduced.matches) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  }
  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const layer of layers) {
      const gradient = context.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, layer.colorA);
      gradient.addColorStop(0.48, layer.colorB);
      gradient.addColorStop(1, layer.colorA);
      layer.gradient = gradient;
    }
    draw(0);
  }

  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (visible) start(); else stop();
  }, {threshold: 0.01});
  observer.observe(hero);
  const sizing = new ResizeObserver(resize);
  sizing.observe(hero);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  reduced.addEventListener('change', () => {
    if (reduced.matches) { stop(); draw(0); } else start();
  });
  resize();
  if (reduced.matches) draw(0); else start();
})();
