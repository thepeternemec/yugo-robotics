import { cycle } from './job-paths.js';

// One clock and one set of controls for both renderers, including the pitch cycle.
export function startPlayer(container, selected, reduced, advance) {
  const print = matchMedia('print');
  const control = container.querySelector('.job-playback');
  let canvas = container.querySelector('.job-motion');
  let draw, frame, last, deadline, transition, width, height;
  let visible = false, paused = false, loading = false, time = 0;
  let pixels = !window.yugoScenes || window.yugoScenes.compact || window.yugoScenes.lite;

  function usePixels() {
    // A canvas that has already acquired WebGL cannot acquire a 2D context.
    cancelAnimationFrame(frame);
    transition?.cancel();
    canvas.hidden = control.hidden = true;
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
    pixels = true;
    draw = null;
    sync();
  }

  async function load() {
    loading = true;
    try {
      if (!pixels) {
        await window.yugoScenes.cover;
        if (window.yugoScenes.canRender(canvas)) {
          const {createStudio} = await import('./job-motion.js?v=skills-2');
          draw = createStudio(canvas);
          canvas.addEventListener('webglcontextlost', usePixels, {once:true});
        } else pixels = true;
      }
      if (pixels) {
        const {createPixels} = await import('./job-pixels.js');
        draw = await createPixels(canvas);
      }
    } catch {
      loading = false;
      if (!pixels) usePixels();
      return; // The selected still remains visible if artwork can't load.
    }
    loading = false;
    sync();
  }

  function tick(now) {
    if (now >= deadline - 1) {
      deadline = Math.max(deadline + 1000/30, now + 20);
      time += Math.min(now-last,100) / 1000;
      last = now;
      if (time >= cycle && advance?.()) return sync();
      draw(canvas.dataset.job, time, width, height);
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (reduced.matches || print.matches) {
      canvas.hidden = control.hidden = true;
      return;
    }
    if (!visible || document.hidden) return;
    if (!draw) {
      if (!loading) load();
      return;
    }
    width = container.clientWidth;
    height = container.clientHeight;
    if (!width || !height) return;
    const input = selected();
    const job = input.value;
    if (canvas.dataset.job !== job) {
      time = 0;
      canvas.dataset.job = job;
      canvas.setAttribute('aria-label', input.getAttribute('aria-label') + ' — robot simulation');
      transition?.cancel();
      transition = canvas.animate?.([
        {opacity:.65, transform:'scale(1.025)'}, {opacity:1, transform:'scale(1)'}
      ], {duration:380, easing:'cubic-bezier(.2,.7,.25,1)'});
    }
    try { draw(job, time, width, height); }
    catch {
      if (!pixels) usePixels();
      else canvas.hidden = control.hidden = true;
      return;
    }
    canvas.hidden = control.hidden = false;
    last = performance.now();
    deadline = last + 1000/30;
    if (!paused) frame = requestAnimationFrame(tick);
  }
  control.addEventListener('click', () => {
    paused = !paused;
    control.toggleAttribute('data-paused', paused);
    control.setAttribute('aria-label', paused ? 'Play job animation' : 'Pause job animation');
    sync();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(container);
  if (window.ResizeObserver) new ResizeObserver(sync).observe(container);
  else window.addEventListener('resize', sync);
  reduced.addEventListener('change', sync);
  print.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  return sync;
}
