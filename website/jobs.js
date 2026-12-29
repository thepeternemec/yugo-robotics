// The native radio group works on its own. Scroll only changes the shot
// while the visitor is watching, never while they are choosing a tool.
(() => {
  const section = document.getElementById('teach');
  const stage = section.querySelector('.job-stage');
  const picker = stage.querySelector('.job-picker');
  const choices = [...picker.querySelectorAll('input')];
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 635px)');
  let manual = false, frame;
  function show() {
    frame = 0;
    const rect = section.getBoundingClientRect();
    if (rect.top >= innerHeight || rect.bottom <= 0) {
      manual = false;
      return;
    }
    if (manual || picker.matches(':focus-within')) return;
    const distance = rect.height - stage.offsetHeight;
    const progress = (parseFloat(getComputedStyle(stage).top) - rect.top) / distance;
    const next = choices[progress < .23 ? 0 : progress < .72 ? 1 : 2];
    if (!next.checked) next.checked = true;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(show);
  }
  function sync() {
    section.toggleAttribute('data-scroll', motion.matches);
    if (motion.matches) {
      window.addEventListener('scroll', schedule, {passive:true});
      window.addEventListener('resize', schedule);
      schedule();
    } else {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  picker.addEventListener('click', () => { manual = true; });
  picker.addEventListener('change', () => { manual = true; });
  motion.addEventListener('change', sync);
  sync();
})();
