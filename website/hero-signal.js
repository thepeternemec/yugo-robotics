// Keep the example transition independent of the WebGL renderer.
(() => {
  const word = document.querySelector('[data-hero-rotator]');
  if (!word) return;
  const words = [word.textContent, 'Change a routine', 'Adapt a skill'];
  const suffix = word.nextElementSibling;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let index = 0, visible = false, timer;
  function rotate() {
    const before = suffix.getBoundingClientRect().left;
    index = (index + 1) % words.length;
    word.textContent = words[index];
    const delta = before - suffix.getBoundingClientRect().left;
    const timing = {duration: 360, easing: 'cubic-bezier(.15,.7,.25,1)'};
    word.animate?.([{transform:'translateY(.2em)', opacity:.65}, {transform:'translateY(0)', opacity:1}], timing);
    suffix.animate?.([{transform:'translateX(' + delta + 'px)'}, {transform:'translateX(0)'}], timing);
  }
  function sync() {
    clearInterval(timer);
    if (visible && !document.hidden && !reduced.matches) timer = setInterval(rotate, 2850);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(word.parentElement);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
})();
