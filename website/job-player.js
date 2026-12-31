import { cycle } from './job-paths.js';
import { createJobEditor } from './job-editor.js?v=1';

// One clock and one set of controls for both renderers, including the pitch cycle.
export function startPlayer(container, selected, reduced, advance) {
  const print = matchMedia('print');
  const control = container.querySelector('.job-playback');
  let canvas = container.querySelector('.job-motion');
  let draw, frame, last, deadline, transition, width, height;
  let visible = false, paused = false, loading = false, time = 0;
  let pixels = !window.yugoScenes || window.yugoScenes.compact || window.yugoScenes.lite;
  const editor = createJobEditor(container, selected, () => {
    // Playback reads the latest settings on its next frame. When paused,
    // coalesce drag events into one redraw without advancing the clock.
    if (!paused) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(sync);
  });

  function setHidden(hidden) {
    canvas.hidden = control.hidden = hidden;
    editor.setHidden(hidden);
  }
  function render(job) {
    draw(job, time, width, height, editor.tools[job].angle * Math.PI / 180);
  }

  function usePixels() {
    // A canvas that has already acquired WebGL cannot acquire a 2D context.
    cancelAnimationFrame(frame);
    transition?.cancel();
    setHidden(true);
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
          const {createStudio} = await import('./job-motion.js?v=skills-3');
          draw = createStudio(canvas);
          canvas.addEventListener('webglcontextlost', usePixels, {once:true});
        } else pixels = true;
      }
      if (pixels) {
        const {createPixels} = await import('./job-pixels.js?v=skills-3');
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
      const job = canvas.dataset.job;
      time += Math.min(now-last,100) * editor.tools[job].speed / 1000;
      last = now;
      if (time >= cycle && advance?.()) return sync();
      render(job);
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (reduced.matches || print.matches) {
      setHidden(true);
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
    try { render(job); }
    catch {
      if (!pixels) usePixels();
      else setHidden(true);
      return;
    }
    setHidden(false);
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
