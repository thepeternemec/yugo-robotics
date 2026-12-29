// The SVG contains the three projected layouts, so each instruction also
// works without scripting. Animate the same twelve points between layouts.
(() => {
  const section = document.querySelector('#teach');
  const plot = section?.querySelector('.lesson-plot');
  if (!plot || !window.IntersectionObserver) return;

  const choices = [...section.querySelectorAll('input[name="lesson"]')];
  const layouts = {};
  const plane = plot.querySelector('.lesson-layouts').transform.baseVal.getItem(0).matrix;
  for (const line of plot.querySelectorAll('[data-layout]')) {
    layouts[line.dataset.layout] = Array.from(line.points, point => point.matrixTransform(plane));
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const play = section.querySelector('.lesson-play');
  const tool = plot.querySelector('.lesson-tool');
  const drawing = plot.querySelector('.lesson-paths');
  function add(tag, attributes) {
    const node = document.createElementNS(plot.namespaceURI, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    drawing.appendChild(node);
    return node;
  }

  const selected = () => choices.find(choice => choice.checked).value;
  let points = layouts[selected()];
  const floor = add('path', { stroke:'#8ba2cd', 'stroke-width':1.25, 'stroke-dasharray':'4 5' });
  const targets = points.map(() => {
    const group = add('g', {'data-target':''});
    const pin = document.createElementNS(plot.namespaceURI, 'use');
    pin.setAttribute('href', '#teach-mark');
    pin.setAttribute('transform','scale(1 .53)');
    group.appendChild(pin);
    return group;
  });
  const curtains = points.slice(1).map(() => add('path', {fill:'url(#teach-beam)'}));
  const strands = Array.from({length: 10}, (_, i) => add('path', {
    stroke: '#225bff', 'stroke-width': 1, 'stroke-opacity': .05 + i * .022
  }));
  const track = add('path', {stroke:'#164afa','stroke-width':2.8,'stroke-linecap':'round'});
  const bright = add('path', {stroke:'#102fa6','stroke-width':4,'stroke-linecap':'round'});
  let stops = [];

  // Approach each fastener vertically, rounding into the traverse at clearance.
  function draw(layout, lift) {
    points = layout;
    const paths = Array(strands.length + 1).fill('');
    floor.setAttribute('d', 'M' + points.map(p => p.x + ' ' + p.y).join('L'));
    points.forEach(({x, y}, i) => {
      targets[i].setAttribute('transform', 'translate(' + x + ' ' + y + ')');
      if (!i) return;
      const a = points[i - 1];
      for (let j = 0; j < paths.length; j++) {
        const height = lift * (.32 + .68 * j / strands.length);
        const segment = 'C'+a.x+' '+(a.y-height)+' '+x+' '+(y-height)+' '+x+' '+y;
        paths[j] += (i === 1 ? 'M'+a.x+' '+a.y : '') + segment;
        if (j === strands.length) curtains[i-1].setAttribute('d', 'M'+a.x+' '+a.y+segment+'Z');
      }
    });
    strands.forEach((path, i) => path.setAttribute('d', paths[i]));
    track.setAttribute('d', paths.at(-1));
    bright.setAttribute('d', paths.at(-1));
  }

  let frame = 0, visible = false, paused = false, manual = false, entered = false;
  let transition, travel = 0, last = 0;
  function settle() {
    transition = null;
    const name = selected();
    draw(layouts[name], 85);
    // Each filled arc closes with a straight baseline. Subtract that chord
    // to locate each contact on the continuous tool path.
    stops = [0];
    curtains.forEach((arc, i) => {
      const a = points[i], b = points[i+1];
      stops.push(stops[i] + arc.getTotalLength() - Math.hypot(b.x-a.x,b.y-a.y));
    });
    travel = 0;
    bright.setAttribute('stroke-dasharray', '84 ' + (stops.at(-1) + 84));
    bright.setAttribute('stroke-dashoffset', 84);
    tool.setAttribute('transform', targets[0].getAttribute('transform'));
    tool.setAttribute('visibility', 'visible');
    plot.dataset.pose = name;
  }
  function change(intro = false) {
    if (paused || motion.matches || !visible || document.hidden) return settle();
    const destination = layouts[selected()];
    const from = intro ? destination.map(({x,y}) => ({
      x:380+(x-380)*.60+(y-256)*.75, y:256+(y-256)*.60-(x-380)*.21
    })) : points;
    transition = {from, destination, start:performance.now(), duration:intro ? 950 : 680};
    tool.setAttribute('visibility', 'hidden');
    bright.setAttribute('visibility', 'hidden');
    delete plot.dataset.pose;
  }
  function tick(now) {
    if (transition) {
      const {from, destination, start, duration} = transition;
      const t = Math.max(0, (now-start)/duration);
      if (t >= 1) settle();
      else {
        const mix = t*t*(3-2*t);
        draw(from.map((p,i) => ({
          x:p.x+(destination[i].x-p.x)*mix,
          y:p.y+(destination[i].y-p.y)*mix
        })), 85 - 26 * Math.sin(Math.PI * mix));
      }
    } else {
      // Arrive gently and dwell at each fastener before lifting again.
      // The first frame timestamp can precede the observer that resumed it.
      const dt = Math.max(0, Math.min(now-last, 50));
      travel = (travel + dt) % (stops.length * 570);
      const i = Math.floor(travel / 570);
      const t = Math.max(0, (travel % 570 - 120) / 450);
      const distance = stops[i] + ((stops[i+1] ?? stops[i])-stops[i]) * t*t*(3-2*t);
      const p = track.getPointAtLength(distance);
      bright.setAttribute('visibility','visible');
      bright.setAttribute('stroke-dashoffset', 84-distance);
      tool.setAttribute('transform','translate('+p.x+' '+p.y+')');
    }
    last = now;
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    play.hidden = motion.matches;
    if (motion.matches || paused || !visible || document.hidden) {
      if (transition) settle();
      return;
    }
    if (!entered && !manual) change(true);
    entered = true;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  // Scroll through the examples until the visitor chooses one. Direct input
  // always wins, including keyboard navigation and a click on the active row.
  function followScroll() {
    if (!visible || manual || paused || motion.matches) return;
    const rect = plot.getBoundingClientRect();
    const center = (rect.top + rect.height / 2) / innerHeight;
    const next = choices[center < .29 ? 2 : center < .45 ? 1 : 0];
    if (next.checked) return;
    next.checked = true;
    change();
  }
  const instructions = section.querySelector('fieldset');
  const takeControl = () => { manual = true; };
  instructions.addEventListener('focusin', takeControl);
  instructions.addEventListener('pointerdown', takeControl);
  section.addEventListener('change', () => { manual = true; change(); });
  play.addEventListener('click', () => {
    paused = !paused;
    play.classList.toggle('paused', paused);
    play.setAttribute('aria-label', paused ? 'Play motion preview' : 'Pause motion preview');
    sync();
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .15;
    sync();
  }, {threshold:.15});
  observer.observe(plot);
  window.addEventListener('scroll', followScroll, {passive:true});
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  plot.dataset.ready = '';
  settle();
  sync();
})();
