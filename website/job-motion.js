import * as T from './assets/three.module.min.js';
import { environment, shot } from './job-studio.js';
import { createWeld } from './job-weld.js?v=skills-3';
import { createField } from './job-field.js?v=field-1';
import { createPaint } from './job-paint.js?v=skills-3';
import { createAssembly } from './job-assemble.js?v=skills-3';

const builders = { weld: createWeld, paint: createPaint, assemble: createAssembly };

export function createStudio(canvas) {
  const renderer = new T.WebGLRenderer({canvas, alpha:false, antialias:false, powerPreference:'low-power'});
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const field = createField(renderer);
  const reflection = environment(renderer);
  const shots = {};
  let current, lastWidth, lastHeight;
  return (job, time, width, height, angle) => {
    const next = shots[job] ??= shot(builders[job], reflection);
    if (next !== current || width !== lastWidth || height !== lastHeight) {
      current = next;
      lastWidth = width;
      lastHeight = height;
      const ratio = Math.min(devicePixelRatio, 1.75, 1100/width);
      const w = Math.round(width * ratio), h = Math.round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) renderer.setSize(w,h,false);
      field.resize(width, height);
      const aspect = width/height;
      const x = Math.max(332, 240*aspect), y = x/aspect;
      Object.assign(current.camera, {left:-x, right:x, top:y, bottom:-y});
      current.camera.updateProjectionMatrix();
    }
    current.animate(time, angle);
    field.render(current, job, time);
  };
}
