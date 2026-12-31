// The native radio group works on its own. Scroll only changes the shot
// while the visitor is watching, never while they are choosing a tool.
(() => {
  const stage = document.querySelector('.job-stage');
  const section = stage.closest('#teach');
  // Native radio controls work independently of enhanced scrolling and 3D.
  if (!window.IntersectionObserver || !window.ResizeObserver) return;
  const picker = stage.querySelector('.job-picker');
  const choices = [...picker.querySelectorAll('input')];
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 635px)');
  let manual = false, frame, updateShot, inset, distance;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const photos = stage.querySelector('.job-photos');
  const selected = () => choices.find(input => input.checked);
  // A presenter can let the three jobs play through or hold one by
  // selecting it. Never move a radio selection under keyboard focus.
  function advance() {
    if (manual || picker.matches(':focus-within')) return false;
    choices[(choices.indexOf(selected()) + 1) % choices.length].checked = true;
    return true;
  }
  // Load the studio only as it approaches the viewport. The radio group
  // and photos stay functional if modules or WebGL are unavailable.
  const preload = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    preload.disconnect();
    async function load() {
      if (reduced.matches) return;
      reduced.removeEventListener('change', load);
      await window.yugoScenes?.cover;
      if (!window.yugoScenes?.canRender(photos.querySelector('canvas'))) return;
      import('./job-motion.js?v=adaptive-1').then(({ startStudio }) => {
        updateShot = startStudio(photos, selected, reduced, stage.hasAttribute('data-cycle') ? advance : null);
      }).catch(() => { /* Keep the native photo picker. */ });
    }
    reduced.addEventListener('change', load);
    load();
  }, {rootMargin:'250px 0px'});
  if (window.yugoScenes && !window.yugoScenes.lite) preload.observe(photos);
  picker.addEventListener('click', () => { manual = true; });
  picker.addEventListener('change', () => { manual = true; updateShot?.(); });
  if (!section) return;

  function show() {
    frame = 0;
    const rect = section.getBoundingClientRect();
    if (rect.top >= innerHeight || rect.bottom <= 0) {
      manual = false;
      return;
    }
    if (manual || picker.matches(':focus-within')) return;
    if (!distance || !Number.isFinite(inset)) return;
    const progress = (inset - rect.top) / distance;
    const next = choices[progress < .23 ? 0 : progress < .72 ? 1 : 2];
    if (!next.checked) {
      next.checked = true;
      updateShot?.();
    }
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(show);
  }
  function measure() {
    if (!motion.matches) return;
    inset = parseFloat(getComputedStyle(stage).top);
    distance = section.offsetHeight - stage.offsetHeight;
    schedule();
  }
  const sizes = new ResizeObserver(measure);
  let inView = false;
  const visibility = new IntersectionObserver(entries => {
    inView = entries[entries.length - 1].isIntersecting;
    if (!inView) manual = false;
    sync();
  });
  function sync() {
    // Keep the sticky track's height stable, but only measure it while on screen.
    section.toggleAttribute('data-scroll', motion.matches);
    if (motion.matches && inView) {
      window.addEventListener('scroll', schedule, {passive:true});
      sizes.observe(section);
      sizes.observe(stage);
      measure();
    } else {
      window.removeEventListener('scroll', schedule);
      sizes.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  motion.addEventListener('change', sync);
  sync();
  visibility.observe(section);
})();
