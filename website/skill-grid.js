// Simulated routing. Each column holds one batch, numbered top to bottom.
// The expression in the editor and the output map always change together.
(() => {
  const section = document.querySelector('#skill-grid');
  if (!section) return;
  const canvas = section.querySelector('[data-grid]');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const batches = 50, rows = 7, total = batches * rows;
  const batchOf = n => Math.ceil(n / rows);
  // Capture the interval for each revision so later edits can't change a running rule.
  const every = interval => ({
    expression: 'part.number % ' + interval + ' == 0',
    inspect: n => n % interval === 0
  });
  const rules = {
    sample: every(5),
    start: { expression: 'part.position <= 2', inspect: n => (n-1) % rows < 2 },
    batch: { expression: 'batch.number % 4 == 0', inspect: n => batchOf(n) % 4 === 0 }
  };
  const options = section.querySelector('.routing-options');
  const buttons = [...options.querySelectorAll('button[data-rule]')];
  const adjustments = options.querySelectorAll('[data-adjust]');
  const ordinal = section.querySelector('[data-ordinal]');
  let interval = 5;
  const editor = section.querySelector('code');
  const condition = editor.querySelector('[data-expression]');
  const steps = [...editor.children].filter(line => !line.hasAttribute('data-previous'));
  const play = section.querySelector('[data-grid-play]');
  const detail = section.querySelector('[data-route-detail]');
  const preview = section.querySelector('[data-part-view]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // WebKit can start the deferred script before custom properties resolve.
  const packing = '#497df4', inspection = '#92f5de';
  section.style.setProperty('--packing', packing);
  section.style.setProperty('--inspect', inspection);

  // Miniatures of the actual patterns help compare instructions before switching.
  for (const button of buttons) {
    const rule = rules[button.dataset.rule];
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox','0 0 31 27');
    svg.setAttribute('aria-hidden','true');
    for (let x=0; x<8; x++) for (let y=0; y<rows; y++) {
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
  let active, paused = false;
  let visible = !window.IntersectionObserver, timer = 0, last = 0, elapsed = 0, hovered = -1;
  // Show the first part affected by the new rule, including with reduced motion.
  let currentLine, lastPart, firstPart = preview ? 4 : 0;
  const partMs = 3000;
  let armVisible = !window.IntersectionObserver;
  const running = () => visible && !document.hidden && !paused && !reduced.matches;

  // The reference cell never changes. Only Cell 02 accepts a simulated release.
  const reference = section.querySelector('[data-reference]');
  const approve = section.querySelector('[data-approve]');
  const baseline = every(10);
  let deployed = baseline;
  let proposal;

  function updateRelease(rule) {
    proposal = rule;
    const pending = deployed.expression !== rule.expression;
    const restored = !pending && deployed === baseline;
    const previous = section.querySelector('[data-previous]');
    previous.textContent = '    if ' + deployed.expression + ':';
    previous.hidden = !pending;
    section.dataset.release = pending ? 'preview' : restored ? 'original' : 'applied';
    section.querySelector('[data-release]').textContent = pending ? 'Preview' : restored ? 'Original' : 'Applied';
    const changed = active.reduce((sum, inspect, i) => sum + (inspect !== deployed.inspect(i + 1)), 0);
    section.querySelector('[data-check]').textContent = pending
      ? changed + ' parts would change destination on Cell 02.'
      : restored ? 'Original rule restored on both cells.' : 'Cell 02 updated. Cell 01 is unchanged.';
    approve.textContent = pending ? 'Apply to Cell 02' : restored ? 'Preview a change' : 'Restore original';
    approve.closest('.release-bar').hidden = false;

    // Run the displayed function with an offline test double, never a controller.
    const source = steps.map(line => line.textContent).join('\n');
    const script = `"""Yugo routing example. Run with Python 3. No hardware or network required."""
from collections import Counter
from types import SimpleNamespace


class SimulatedArm:
    def __init__(self):
        self.routes = {}

    def pick(self, part):
        self.part = part

    def place(self, destination):
        self.routes[self.part.number] = destination


arm = SimulatedArm()


${source}


if __name__ == "__main__":
    for i in range(${total}):
        part = SimpleNamespace(number=i + 1, position=i % ${rows} + 1)
        batch = SimpleNamespace(number=i // ${rows} + 1)
        route(part, batch)
    counts = Counter(arm.routes.values())
    assert len(arm.routes) == ${total}
    assert counts["inspection"] == ${active.filter(Boolean).length}
    print(dict(counts))
`;
    const download = section.querySelector('[data-download]');
    download.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(script);
    download.hidden = false;
  }

  approve?.addEventListener('click', () => {
    firstPart = Math.max(0, lastPart);
    if (proposal.expression !== deployed.expression) {
      deployed = proposal;
      updateRelease(deployed);
      elapsed = paused ? .72*partMs : 0;
    } else if (deployed === baseline) {
      choose(interval === 10 ? 1 : 0);
    } else {
      deployed = baseline;
      choose(-1);
    }
    sync();
  });

  function drawReference() {
    reference.width = canvas.width;
    reference.height = canvas.height;
    const fixed = reference.getContext('2d');
    if (!fixed) return;
    cells.forEach((cell, i) => {
      fixed.fillStyle = baseline.inspect(i + 1) ? inspection : packing;
      fixed.fill(cell);
    });
  }

  function resize() {
    if (!canvas.clientWidth) return;
    // Stack batches only in layouts that reserve space for two bands.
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
    if (reference) drawReference();
    draw();
  }

  function choose(index) {
    const button = buttons[index];
    const key = button?.dataset.rule || 'original';
    section.dataset.rule = key;
    for (const item of buttons) item.setAttribute('aria-pressed',String(item === button));
    const rule = key === 'original' ? baseline : rules[key];
    condition.textContent = rule.expression;
    const result = section.querySelector('[data-result]');
    result.setAttribute('aria-live', active ? 'polite' : 'off');
    const previous = active;
    active = Array.from({length:total}, (_,i) => rule.inspect(i+1));
    // Demonstrate a rerouted part immediately unless the visitor pinned one.
    if (previous && !paused && previous[firstPart] === active[firstPart]) {
      const changed = active.findIndex((inspect,i) => inspect !== previous[i]);
      if (changed !== -1) firstPart = changed;
    }
    if (reference) updateRelease(rule);
    const count = active.filter(Boolean).length;
    section.querySelector('[data-inspected]').textContent = count;
    section.querySelector('[data-packed]').textContent = total-count;
    const request = button?.textContent || 'Inspect every tenth part.';
    result.textContent = request + ' ' + count +
      ' parts go to inspection and ' + (total-count) + ' to packing.';
    lastPart = -1;
    elapsed = paused ? .72*partMs : 0;
    if (previous && running() && condition.animate) {
      condition.animate([{clipPath:'inset(0 100% 0 0)'}, {clipPath:'inset(0)'}],
        {duration: 380, easing: 'steps('+rule.expression.length+')'});
    }
  }

  function draw(frameOnly = false) {
    if (!cells) return;
    const still = reduced.matches;
    const part = hovered >= 0 ? hovered : (Math.floor(elapsed/partMs) + firstPart) % total;
    const t = elapsed%partMs / partMs;
    const phase = hovered >= 0 || still ? .72 : t;
    const line = phase<.24 ? 1 : phase<.31 ? 2 : active[part] ? 3 : 5;
    if (armVisible && !document.hidden) preview?.drawCycle?.(phase, active[part]);
    // The grid needs a repaint only during its reveal or on a code step.
    if (frameOnly && elapsed>900 && line===currentLine && part===lastPart) return;
    if (currentLine !== line) {
      steps[currentLine]?.classList.remove('executing');
      steps[line].classList.add('executing');
      currentLine = line;
    }
    if (lastPart !== part) {
      const two = n => String(n).padStart(2,'0');
      detail.textContent = 'Batch ' + two(batchOf(part+1)) + ' / Part ' + String(part+1).padStart(3,'0') +
        (active[part] ? ' → Inspection' : ' → Packing');
      if (preview) {
        preview.dataset.route = active[part] ? 'inspection' : 'packing';
        preview.querySelector('[data-part-id]').textContent = 'Part ' + String(part+1).padStart(3,'0');
        preview.querySelector('[data-destination]').textContent = active[part] ? 'Inspection' : 'Packing';
      }
      canvas.setAttribute('aria-valuenow',part+1);
      canvas.setAttribute('aria-valuetext',detail.textContent);
      lastPart = part;
    }
    // The full plan is visible from the start. Only brightness changes as the
    // cursor moves through it. Never show a stale route after a rule change.
    const batch = Math.floor(part / rows);
    const sweep = still || paused || hovered >= 0 ? 1 : Math.min(1, elapsed / 850);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    for (let i=0; i<total; i++) {
      const col = Math.floor(i / rows);
      const age = sweep * (batches + 6) - col;
      const brightness = age < 0 ? .35 : age < 6 ? 1 : .78;
      ctx.fillStyle = active[i] ? inspection : packing;
      ctx.globalAlpha = col === batch ? 1 : brightness;
      ctx.fill(cells[i]);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#f2f7ff';
    ctx.lineWidth = Math.max(1, size * (line === 1 ? .10 : line === 2 ? .18 : .28));
    ctx.stroke(cells[part]);
  }

  function tick(now) {
    timer = requestAnimationFrame(tick);
    if (now-last < 31) return;
    elapsed += Math.min(80,now-last);
    last = now;
    draw(true);
  }

  function sync() {
    cancelAnimationFrame(timer);
    if (preview) preview.toggleAttribute('data-playing', running() && hovered < 0);
    play.hidden = reduced.matches;
    play.setAttribute('aria-pressed',String(!paused));
    play.setAttribute('aria-label',paused ? 'Play simulation' : 'Pause simulation');
    play.querySelector('path').setAttribute('d',paused ? 'M5 3l11 7-11 7Z' : 'M5 4h3.5v12H5zm6.5 0H15v12h-3.5z');
    last = performance.now();
    draw();
    if (running() && hovered<0) timer = requestAnimationFrame(tick);
  }

  buttons.forEach((button,index) => button.addEventListener('click', () => {
    // Keep a selected part pinned so the visitor can compare its routes.
    firstPart = Math.max(0, lastPart);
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
    rules.sample = every(interval);
    buttons[0].querySelectorAll('rect').forEach((square, i) => {
      square.setAttribute('opacity', rules.sample.inspect(i + 1) ? 1 : .26);
    });
    ordinal.textContent = interval + (interval === 2 ? 'nd' : interval === 3 ? 'rd' : 'th');
    firstPart = Math.max(0, lastPart);
    choose(0);
    sync();
  }));
  play.addEventListener('click', () => {
    paused = !paused;
    sync();
  });
  function cellAt(event) {
    const rect = canvas.getBoundingClientRect();
    const col = Math.floor((event.clientX-rect.left)*columns/rect.width);
    const row = Math.floor((event.clientY-rect.top)*columns/rect.width);
    const band = Math.floor(row / (rows+1));
    if (col < 0 || col >= columns || row < 0 || row % (rows+1) === rows) return -1;
    const i = (col + band * columns) * rows + row % (rows+1);
    return i < total ? i : -1;
  }
  function selectPart(i) {
    if (i<0 || i>=total) return;
    paused = true;
    hovered = -1;
    firstPart = i;
    elapsed = .72*partMs;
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
    const increments = { ArrowRight:1, ArrowLeft:-1, ArrowUp:1, ArrowDown:-1, PageUp:rows, PageDown:-rows };
    if (event.key==='Home') selectPart(0);
    else if (event.key==='End') selectPart(total-1);
    else if (increments[event.key]) selectPart(lastPart + increments[event.key]);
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
    if (preview) new IntersectionObserver(([entry]) => {
      armVisible = entry.isIntersecting;
      if (armVisible) draw();
    }).observe(preview);
    new IntersectionObserver(([entry]) => { visible=entry.isIntersecting; sync(); }).observe(section.querySelector('.routing-demo'));
  }
  sync();
})();
