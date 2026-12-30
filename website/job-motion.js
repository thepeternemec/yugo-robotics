import * as T from './assets/three.module.min.js';
import { environment, shot } from './job-studio.js';
import { createWeld } from './job-weld.js?v=field-1';
import { createField } from './job-field.js?v=field-1';
import { createPaint } from './job-paint.js';
import { createAssembly } from './job-assemble.js';

const builders = { weld: createWeld, paint: createPaint, assemble: createAssembly };

export function startStudio(container, selected, reduced, advance) {
  const print = matchMedia('print');
  const compact = window.yugoScenes?.compact;
  const canvas = container.querySelector('canvas');
  const control = container.querySelector('button');
  const options = { alpha: false, antialias: false, powerPreference: 'low-power' };
  const context = canvas.getContext('webgl2', options);
  if (!context) return;

  // Share one context and one studio reflection across all three shots.
  const renderer = new T.WebGLRenderer({canvas, context, ...options});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const field = createField(renderer);
  let reflection = environment(renderer);
  const shots = {};
  let current, frame, last, visible = false, paused = false, time = 0;
  let transition;

  function draw() {
    current.animate(time);
    field.render(current, canvas.dataset.job, time);
  }
  function tick(now) {
    if (now - last >= 1000/30 - 1) {
      time += Math.min(now - last, 150) / 1000;
      last = now;
      // Use animation time so the bearing seats and the jaws fully retract
      // before advancing, even after a pause or a hidden slide.
      if (time >= 5.3 && advance?.()) {
        sync();
        return;
      }
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    const fallback = reduced.matches || print.matches || context.isContextLost();
    if (fallback) {
      canvas.hidden = control.hidden = true;
      return;
    }
    if (!visible || document.hidden) return;
    const input = selected();
    const job = input.value;
    const width = container.clientWidth, height = container.clientHeight;
    if (!width || !height) return;
    if (canvas.dataset.job !== job) {
      current = shots[job] ??= shot(builders[job], reflection);
      time = 0;
      canvas.dataset.job = job;
      canvas.setAttribute('aria-label', input.getAttribute('aria-label') + ' — 3D simulation');
      transition?.cancel();
      transition = canvas.animate([
        {opacity:.65, transform:'scale(1.025)'}, {opacity:1, transform:'scale(1)'}
      ], {duration:380, easing:'cubic-bezier(.2,.7,.25,1)'});
    }
    const ratio = Math.min(devicePixelRatio, compact ? 1.25 : 1.75, (compact ? 720 : 1100)/width);
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w,h,false);
    field.resize(width, height);
    const aspect = width/height;
    const x = Math.max(332, 240*aspect), y = x/aspect;
    Object.assign(current.camera, {left:-x, right:x, top:y, bottom:-y});
    current.camera.updateProjectionMatrix();
    draw();
    canvas.hidden = control.hidden = false;
    last = performance.now();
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
  new ResizeObserver(sync).observe(container);
  reduced.addEventListener('change', sync);
  print.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', sync);
  canvas.addEventListener('webglcontextrestored', () => {
    reflection.dispose();
    reflection = environment(renderer);
    for (const {scene} of Object.values(shots)) scene.environment = reflection.texture;
    sync();
  });
  return sync;
}
