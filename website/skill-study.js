// Both end states and the caption remain visible without JavaScript.
(() => {
  const study = document.querySelector('.skill-study');
  if (!study) return;
  const svg = study.querySelector('svg');
  const traces = svg.querySelector('.study-traces');
  const pulse = svg.querySelector('.study-pulse');
  const replay = study.querySelector('button');
  const saved = svg.querySelector('#study-saved');
  const revised = svg.querySelector('#study-new');
  const finalShape = revised.getAttribute('d');
  const length = revised.getTotalLength();

  // Both outlines consist of one move and three cubic curves. Keep the two
  // endpoints locked while the control points sweep into the new position.
  const positions = path => path.getAttribute('d').match(/-?[\d.]+/g).map(Number);
  const a = positions(saved);
  const b = positions(revised);
  function contour(t) {
    const bow = Math.sin(Math.PI * t);
    const points = a.map((v, j) => {
      const fixed = j < 2 || j >= a.length - 2;
      const shift = fixed ? 0 : bow * (j % 2 === 0 ? -94 : -36);
      return (v + (b[j] - v) * t + shift).toFixed(2);
    });
    return 'M' + points.slice(0, 2).join(' ') + 'C' + points.slice(2).join(' ');
  }

  // Draw the intermediate positions once, like a long exposure.
  const strokes = document.createDocumentFragment();
  for (let i = 1; i < 80; i++) {
    const t = (1 - Math.cos(Math.PI * i / 80)) / 2;
    const trace = document.createElementNS(svg.namespaceURI, 'path');
    trace.setAttribute('d', contour(t));
    trace.setAttribute('stroke-opacity', .19 + .51 * t);
    trace.setAttribute('stroke-width', i % 8 ? .8 : 1.15);
    if (i % 8) trace.setAttribute('stroke-dasharray', '1.2 2.8');
    strokes.appendChild(trace);
  }
  traces.appendChild(strokes);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  function finish() {
    cancelAnimationFrame(frame);
    revised.setAttribute('d', finalShape);
    traces.setAttribute('opacity', 1);
    pulse.setAttribute('opacity', 0);
    replay.hidden = reduced.matches;
  }
  function play() {
    if (reduced.matches || document.hidden) return;
    cancelAnimationFrame(frame);
    const start = performance.now();
    function draw(now) {
      const elapsed = Math.max(0, now - start);
      if (elapsed < 1500) {
        const t = .5 - .5 * Math.cos(Math.PI * elapsed / 1500);
        revised.setAttribute('d', contour(t));
        traces.setAttribute('opacity', t);
        pulse.setAttribute('opacity', 0);
      } else if (elapsed < 4400) {
        if (revised.getAttribute('d') !== finalShape) {
          revised.setAttribute('d', finalShape);
          traces.setAttribute('opacity', 1);
        }
        const t = (elapsed - 1500) / 2900;
        const point = revised.getPointAtLength(length * t * t * (3 - 2 * t));
        pulse.setAttribute('transform', 'translate(' + point.x + ' ' + point.y + ')');
        pulse.setAttribute('opacity', Math.min(1, t * 9, (1 - t) * 9));
      } else {
        finish();
        return;
      }
      frame = requestAnimationFrame(draw);
    }
    draw(start);
  }

  finish();
  replay.addEventListener('click', play);
  reduced.addEventListener('change', finish);
  document.addEventListener('visibilitychange', finish);
  if ('IntersectionObserver' in window) {
    let introduced = false;
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) finish();
      else if (!introduced && entry.intersectionRatio >= .4) {
        introduced = true;
        play();
      }
    }, {threshold: [0, .4]}).observe(svg);
  }
})();
