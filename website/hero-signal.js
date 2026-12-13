// Rectangular scan lines in perspective, moving along the edges of the hero.
(() => {
  const canvas = document.querySelector('#hero-signal');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const host = canvas.closest('.hero, .p-hero-slide');
  const rotator = document.querySelector('[data-hero-rotator]');
  const words = [rotator?.textContent, 'pack kits', 'load fixtures', 'tighten bolts'];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 680px)');
  const clamp = (x) => Math.max(0, Math.min(1, x));
  let width, height, density, phone, depth, span, top, bottom;
  let frame,
    last = 0,
    clock = 0,
    index = 0,
    visible = true;

  // Cache the luminous core, phosphor fringe and top/bottom falloff of each stripe.
  const sprites = ['#121dff', '#342bff', '#2464ff', '#31ffbc', '#1d12eb'].map((color, i) => {
    const sprite = document.createElement('canvas');
    sprite.width = 24;
    sprite.height = 144;
    const c = sprite.getContext('2d');
    const strip = c.createLinearGradient(0, 0, 24, 0);
    strip.addColorStop(0, '#161bfc2c');
    strip.addColorStop(0.24, '#172aff64');
    strip.addColorStop(0.36, '#3e5bffbb');
    strip.addColorStop(0.44, color);
    strip.addColorStop(0.7, color);
    strip.addColorStop(0.78, i === 3 ? '#12bd7777' : '#361add83');
    strip.addColorStop(1, '#1329ff35');
    c.fillStyle = strip;
    c.fillRect(0, 0, 24, 144);
    c.globalCompositeOperation = 'destination-in';
    const fade = c.createLinearGradient(0, 0, 0, 144);
    for (const [at, alpha] of [
      [0, 0],
      [0.15, 0.06],
      [0.24, 0.15],
      [0.25, 0.84],
      [0.75, 1],
      [0.76, 0.18],
      [0.85, 0.06],
      [1, 0],
    ]) {
      fade.addColorStop(at, 'rgba(0,0,0,' + alpha + ')');
    }
    c.fillStyle = fade;
    c.fillRect(0, 0, 24, 144);
    return sprite;
  });

  // Offsets and thicknesses are fractions of the long edge. Different speeds
  // on the near and far layers keep the projections from moving in lockstep.
  const lanes = [
    [-0.34, 0.065, 0.69, 0],
    [-0.275, 0.099, 0.89, 2],
    [-0.226, 0.074, 0.52, 1],
    [-0.166, 0.055, 0.65, 0],
    [-0.105, 0.078, 1, 3],
    [-0.074, 0.12, 0.43, 4],
    [-0.019, 0.059, 0.76, 0],
    [0.038, 0.085, 0.45, 4],
    [0.093, 0.064, 0.89, 2],
    [0.144, 0.07, 0.72, 0],
    [0.202, 0.078, 0.55, 1],
    [0.268, 0.065, 0.51, 3],
    [0.322, 0.052, 0.39, 4],
  ];
  function edge(side) {
    ctx.save();
    if (phone) ctx.transform(0, side ? -1 : 1, 1, 0, 0, side ? height : 0);
    else if (side) ctx.transform(-1, 0, 0, 1, width, 0);
    const step = phone ? 4 : 6;
    const reach = phone ? (side ? bottom : top) : depth;
    const vanishing = phone ? height / 2 : width / 2;
    const center = span * (phone ? 0.5 : 0.494);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lanes.length; i++) {
      const [y, size, strength, hue] = lanes[i];
      const seed = i * 19.253 + side * 43.657;
      const t = clock * (0.68 + (i % 5) * 0.052) + seed;
      const inset = !phone && y < -0.025 && y > -0.26 ? 0.83 : 1;
      const end = inset * (0.64 + 0.3 * Math.sin(t) + 0.11 * Math.sin(2.42 * t));
      const start = Math.max(0, 0.37 * Math.cos(t * 1.24 + i) - 0.13);
      const gain = strength * (0.62 + 0.38 * Math.sin(1.71 * t + 1.4));
      const offset = y + 0.031 * Math.cos(t * 0.81);
      for (let x = step * Math.floor((start * reach) / step); x < end * reach; x += step) {
        const d = 1 - x / vanishing;
        const u = x / reach;
        const length = span * size * d * (phone ? 1.45 : 1);
        const mid = center + Math.round((offset * d * span) / 5) * 5;
        const light = Math.sin(u * 5 + t * 1.89);
        const tint = light > 0.74 ? (hue === 4 ? 1 : 3) : hue;
        ctx.globalAlpha = clamp(gain * (1 + light * 0.33) * clamp((1.05 - u) * 8));
        ctx.drawImage(sprites[tint], x, mid - length, step, length * 2);
      }
    }
    ctx.restore();
  }

  function paint() {
    ctx.clearRect(0, 0, width, height);
    edge(0);
    edge(1);
  }
  function resize() {
    if (!ctx) return;
    density = Math.min(2, window.devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    phone = narrow.matches;
    span = phone ? width : height;
    depth = Math.max(width * 0.16, (width - Math.min(730, width * 0.57)) / 2);
    top = Math.max(72, host.querySelector('h1').offsetTop - 25);
    bottom = Math.max(
      65,
      height -
        host.querySelector('.capability-track:last-child, [data-signal-bottom]').getBoundingClientRect().bottom +
        canvas.getBoundingClientRect().top +
        12,
    );
    canvas.width = width * density;
    canvas.height = height * density;
    ctx.setTransform(density, 0, 0, density, 0, 0);
    paint();
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - last < 1000 / 32) return;
    clock += Math.min(80, now - last) / 1000;
    last = now;
    const next = Math.floor(clock / 2.85) % words.length;
    if (rotator && next !== index) {
      index = next;
      const line = rotator.parentElement;
      const moving = [rotator, line.lastElementChild, line.firstElementChild];
      const before = moving.map((el) => el.getBoundingClientRect().left);
      rotator.textContent = words[index];
      const after = moving.map((el) => el.getBoundingClientRect().left);
      moving.forEach((el, i) => {
        const delta = before[i] - after[i];
        el.animate?.(
          [
            { transform: 'translate(' + delta + 'px,' + (i ? 0 : '.26em') + ')', opacity: i ? 1 : 0 },
            { transform: 'translate(0,0)', opacity: 1 },
          ],
          { duration: 360, easing: 'cubic-bezier(.15,.7,.25,1)' },
        );
      });
    }
    if (ctx) paint();
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !still.matches) frame = requestAnimationFrame(tick);
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  still.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  document.fonts.ready.then(resize);
  resize();
  sync();
})();
