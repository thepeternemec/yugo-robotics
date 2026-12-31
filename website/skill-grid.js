// A scripted routing example. Each column holds one batch of seven parts.
// The expression in the editor and the output map always change together.
(() => {
  const section = document.querySelector('#skill-grid');
  if (!section) return;
  const canvas = section.querySelector('[data-grid]');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const batches = 50, rows = 7, total = batches * rows;
  const flagged = new Set([3, 7, 8, 16, 20, 25, 26, 34, 36, 41, 46, 49]);
  const rules = {
    sample: { expression: 'part.number % 5 == 0', inspect: n => n % 5 === 0 },
    start: { expression: 'part.position <= 2', inspect: n => (n-1) % rows < 2 },
    flagged: { expression: 'batch.flagged', inspect: n => flagged.has(Math.ceil(n/rows)) }
  };
  const options = section.querySelector('.routing-options');
  const buttons = [...options.querySelectorAll('button[data-rule]')];
  const adjustments = options.querySelectorAll('[data-adjust]');
  const ordinal = section.querySelector('[data-ordinal]');
  let interval = 5;
  const editor = section.querySelector('code');
  const condition = editor.querySelector('[data-expression]');
  const play = section.querySelector('[data-grid-play]');
  const detail = section.querySelector('[data-route-detail]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // WebKit can start the deferred script before custom properties resolve.
  const packing = '#497df4', inspection = '#92f5de';
  section.style.setProperty('--packing', packing);
  section.style.setProperty('--inspect', inspection);

  // Miniatures of the actual patterns help compare instructions before switching.
  for (const button of buttons) {
    const rule = rules[button.dataset.rule];
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox','0 0 31 19');
    svg.setAttribute('aria-hidden','true');
    for (let x=0; x<8; x++) for (let y=0; y<5; y++) {
      const square = document.createElementNS(svg.namespaceURI,'rect');
      square.setAttribute('x', x*4);
      square.setAttribute('y', y*4);
      square.setAttribute('width',3);
      square.setAttribute('height',3);
      square.setAttribute('fill','currentColor');
      if (!rule.inspect(x*rows+y+1)) square.setAttribute('opacity',.26);
      svg.append(square);
    }
    button.prepend(svg);
  }

  let columns, step, size, cells;
  let previous, active, selected = 0, manual = false, paused = false;
  let visible = !window.IntersectionObserver, timer = 0, last = 0, elapsed = 0, hovered = -1;
  let currentLine, lastPart, firstPart = 0;
  const partMs = 1350, exampleMs = rows * partMs;
  const running = () => visible && !document.hidden && !paused && !reduced.matches;

  function resize() {
    if (!canvas.clientWidth) return;
    // The homepage stacks two bands on phones. The shorter slide uses a single strip.
    columns = canvas.clientHeight > canvas.clientWidth * .3 ? batches/2 : batches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth*dpr);
    canvas.height = Math.round(canvas.clientHeight*dpr);
    step = canvas.width/columns;
    // Keep the entire cell clickable. On tight grids, leave at least 30% for spacing.
    size = ordinal ? step * .62 : Math.min(step * .70, Math.max(8.5 * dpr, step * .55));
    cells = Array.from({length:total}, (_,i) => {
      const col = Math.floor(i/rows);
      const x = (col%columns)*step + (step-size)/2;
      const y = (i%rows + Math.floor(col/columns)*(rows+1))*step + (step-size)/2;
      const path = new Path2D();
      if (path.roundRect) path.roundRect(x,y,size,size,size*.15);
      else path.rect(x,y,size,size);
      return path;
    });
    draw();
  }

  function choose(index) {
    selected = index;
    const button = buttons[index];
    const key = ordinal ? 'sample' : button.dataset.rule;
    section.dataset.rule = key;
    for (const item of buttons) item.setAttribute('aria-pressed',String(item === button));
    const rule = ordinal
      ? { expression: 'part.number % ' + interval + ' == 0', inspect: n => n % interval === 0 }
      : rules[key];
    condition.textContent = rule.expression;
    const result = section.querySelector('[data-result]');
    result.setAttribute('aria-live', manual ? 'polite' : 'off');
    previous = active;
    active = Array.from({length:total}, (_,i) => rule.inspect(i+1));
    const count = active.filter(Boolean).length;
    section.querySelector('[data-inspected]').textContent = count;
    section.querySelector('[data-packed]').textContent = total-count;
    const request = ordinal ? 'Inspect every ' + ordinal.textContent + ' part.' : button.textContent;
    result.textContent = request + ' ' + count +
      ' parts go to inspection and ' + (total-count) + ' to packing.';
    lastPart = -1;
    elapsed = 0;
    if (previous && running() && condition.animate) {
      condition.animate([{clipPath:'inset(0 100% 0 0)'}, {clipPath:'inset(0)'}],
        {duration: 380, easing: 'steps('+rule.expression.length+')'});
    }
  }

  function draw() {
    if (!cells) return;
    const still = reduced.matches;
    const part = hovered >= 0 ? hovered : (Math.floor(elapsed/partMs) + firstPart) % total;
    const t = elapsed%partMs / partMs;
    const line = hovered >= 0 || still || t>=.56 ? (active[part] ? 3 : 5) : t<.24 ? 1 : 2;
    if (currentLine !== line) {
      editor.children[currentLine]?.classList.remove('executing');
      editor.children[line].classList.add('executing');
      currentLine = line;
    }
    if (lastPart !== part) {
      const two = n => String(n).padStart(2,'0');
      detail.textContent = 'Batch ' + two(Math.floor(part/rows)+1) + ' / Part ' + String(part+1).padStart(3,'0') +
        (active[part] ? ' → Inspection' : ' → Packing');
      canvas.setAttribute('aria-valuenow',part+1);
      canvas.setAttribute('aria-valuetext',detail.textContent);
      lastPart = part;
    }
    // Sweep the new rule across the previous run. Brightness trails the active batch.
    const sweep = still || paused || hovered >= 0 ? 2 : elapsed/950;
    const batch = Math.floor(part/rows);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    for (let i=0; i<total; i++) {
      const col = Math.floor(i/rows);
      const age = sweep - col/batches - (i%rows)*.015;
      const inspect = age<0 && previous ? previous[i] : active[i];
      const focus = Math.max(0,1-Math.abs(batch-col)/5);
      const highlight = age>=0 && age<.14 ? 1-age/.14 : 0;
      const shade = .34 + .49*((i*31 + col*3 + i*i*11)%101)/100;
      ctx.fillStyle = highlight>.72 || i===part ? '#eef7ff' : inspect ? inspection : packing;
      ctx.globalAlpha = i===part ? 1 : Math.min(1, (inspect ? .91 : shade) + focus*.20 + highlight*.44);
      if (age<0 && !previous) ctx.globalAlpha *= .3;
      ctx.fill(cells[i]);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = active[part] ? inspection : '#7bafff';
    ctx.lineWidth = Math.max(1,size*.18);
    ctx.stroke(cells[part]);
  }

  function tick() {
    const now = performance.now();
    elapsed += now-last;
    last = now;
    if (buttons.length && !manual && elapsed >= exampleMs) {
      firstPart = (firstPart + rows) % total;
      choose((selected+1)%buttons.length);
    }
    draw();
    // Only the short transition needs continuous frames. Otherwise wake on a code step.
    const t = elapsed%partMs / partMs;
    const next = t<.24 ? .24 : t<.56 ? .56 : 1;
    timer = setTimeout(tick, elapsed < 1250 ? 1000/30 : Math.max(16,(next-t)*partMs+1));
  }

  function sync() {
    clearTimeout(timer);
    play.hidden = reduced.matches;
    play.setAttribute('aria-pressed',String(!paused));
    play.setAttribute('aria-label',paused ? 'Play simulation' : 'Pause simulation');
    play.querySelector('path').setAttribute('d',paused ? 'M5 3l11 7-11 7Z' : 'M5 4h3.5v12H5zm6.5 0H15v12h-3.5z');
    last = performance.now();
    if (running() && hovered<0) tick();
    else draw();
  }

  buttons.forEach((button,index) => button.addEventListener('click', () => {
    manual = true;
    firstPart = index === 2 ? 2*rows : 0;
    choose(index);
    sync();
  }));
  adjustments.forEach(button => button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    interval += Number(button.dataset.adjust);
    for (const control of adjustments) {
      const next = interval + Number(control.dataset.adjust);
      control.setAttribute('aria-disabled', String(next < 2 || next > 20));
    }
    ordinal.textContent = interval + (interval === 2 ? 'nd' : interval === 3 ? 'rd' : 'th');
    manual = true;
    firstPart = paused || reduced.matches ? lastPart : interval-1;
    choose(0);
    sync();
  }));
  play.addEventListener('click', () => {
    paused = !paused;
    if (paused) elapsed = Math.max(elapsed, 1140);
    sync();
  });
  function cellAt(event) {
    const rect = canvas.getBoundingClientRect();
    const col = Math.floor((event.clientX-rect.left)*columns/rect.width);
    const row = Math.floor((event.clientY-rect.top)*columns/rect.width);
    const i = (col + (row>rows ? columns : 0))*rows + row%(rows+1);
    return row!==rows && i>=0 && i<total ? i : -1;
  }
  function selectPart(i) {
    if (i<0 || i>=total) return;
    paused = true;
    hovered = -1;
    firstPart = i;
    elapsed = .88*partMs;
    sync();
  }
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || paused) return;
    const i = cellAt(event);
    if (i!==hovered) { hovered=i; sync(); }
  });
  canvas.addEventListener('pointerleave', () => {
    if (hovered!==-1) { hovered=-1; sync(); }
  });
  canvas.addEventListener('click', event => selectPart(cellAt(event)));
  canvas.addEventListener('keydown', event => {
    const steps = { ArrowRight:1, ArrowLeft:-1, ArrowUp:1, ArrowDown:-1, PageUp:rows, PageDown:-rows };
    if (event.key==='Home') selectPart(0);
    else if (event.key==='End') selectPart(total-1);
    else if (steps[event.key]) selectPart(lastPart + steps[event.key]);
    else return;
    event.preventDefault();
  });

  choose(0);
  options.hidden = section.querySelector('figure').hidden = false;
  resize();
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener('resize',resize);
  // An unvisited deck slide is hidden until print layout, so it has no pixel buffer yet.
  matchMedia('print').addEventListener('change',resize);
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  if (window.IntersectionObserver) {
    new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; sync(); }).observe(section.querySelector('.routing-demo'));
  }
  sync();
})();
