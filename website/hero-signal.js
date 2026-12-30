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

// A fan of related paths, like successive positions of the same motion.
// Generate the linework once. The browser only moves the finished layers.
(() => {
  const field = document.querySelector('.motion-field');
  if (!field) return;
  const ns = field.namespaceURI;
  const appendSvg = (parent, tag, attributes) => {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  };
  const gradient = appendSvg(appendSvg(field, 'defs', {}), 'linearGradient', {id:'signal', x1:'2%', x2:'90%', y1:'52%', y2:'40%'});
  ['#152135','#365aff','#86c5ff','#196bff','#4446ff','#5244ff'].forEach((color, i) => {
    appendSvg(gradient, 'stop', {offset:i/5, 'stop-color':color, 'stop-opacity':[0,.14,.95,.98,.95,.1][i]});
  });
  for (let layer = 0; layer < 3; layer++) {
    const group = appendSvg(field, 'g', {fill:'none', stroke:'url(#signal)'});
    const count = 64;
    for (let i=0; i<=count; i++) {
      const t = (i/count + layer) / 3;
      const weight = Math.sin(i / count * Math.PI);
      const d = 'M-60 566 C 261 ' + (740-360*t) + ', 405 ' + (209+330*t) + ', 647 ' + (298+108*t)
        + ' S 1010 ' + (-195+465*t) + ', 1200 ' + (-270+625*t)
        + ' S 1470 40, 1810 -400';
      appendSvg(group,'path',{d, 'stroke-width': i%16 === 0 ? 1.6 : 1,
        opacity: .25 + .66*weight**3});
    }
  }
})();
