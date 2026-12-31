// Keep existing links to the old interactive section useful.
if (location.hash === '#sketch') location.replace('#recovery');

// The three numeric literals are the only editable parts of the example.
// Send a bounded pose to the local simulation at most once per display frame.
(() => {
  const host = document.querySelector('[data-duet-editor]');
  const editor = document.querySelector('.duet-editor');
  const help = editor.querySelector('.duet-help');
  const play = host.querySelector('.scene-play');
  const prompt = help.textContent;
  const fields = [...editor.querySelectorAll('input[type="number"]')];
  const ranges = [...editor.querySelectorAll('input[type="range"]')];
  let pending;
  function status() {
    editor.disabled = host.dataset.render !== 'ready' && !host.classList.contains('has-pixels');
    if (editor.disabled) return;
    const custom = host.classList.contains('custom-pose');
    const playing = play.getAttribute('aria-pressed') === 'true';
    const caption = !custom ? prompt :
      play.disabled || playing ? 'Wrist angles and tip spacing locked.' : 'Press play to move with these settings.';
    if (help.textContent !== caption) help.textContent = caption;
  }
  const state = new MutationObserver(status);
  state.observe(host, {attributes:true, attributeFilter:['data-render','class']});
  state.observe(play, {attributes:true, attributeFilter:['aria-pressed','disabled']});
  status();

  function drawSlider(range) {
    const progress = (range.valueAsNumber - range.min) / (range.max - range.min);
    range.style.setProperty('--fill', (progress * 100) + '%');
  }
  function showPose(custom) {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      ranges.forEach(drawSlider);
      const detail = custom ? ranges.map(input => input.valueAsNumber) : null;
      host.classList.toggle('custom-pose', custom);
      host.dispatchEvent(new CustomEvent('duetedit', {detail}));
    });
  }
  ranges.forEach((range,i) => {
    const field = fields[i];
    drawSlider(range);
    range.addEventListener('input', () => {
      field.value = range.value;
      showPose(true);
    });
    field.addEventListener('input', () => {
      // Allow incomplete input, including a leading minus sign.
      if (field.value === '' || !field.validity.valid) return;
      range.value = field.value;
      showPose(true);
    });
    field.addEventListener('blur', () => {
      if (field.value !== '' && !field.validity.valid) {
        range.value = field.value;
        showPose(true);
      }
      field.value = range.value;
    });
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter') field.blur();
    });
  });
  editor.querySelector('[data-reset-duet]').addEventListener('click', () => {
    ranges.forEach((range,i) => { fields[i].value = range.value = range.defaultValue; });
    showPose(false);
  });
})();

// Animate the stack only while it is visible.
(() => {
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, intersectionRatio} of entries) {
      if (!isIntersecting) target.classList.remove('in-view');
      else if (intersectionRatio >= .2) target.classList.add('in-view');
    }
  }, {threshold: [0, .2]});
  document.querySelectorAll('.software-blocks').forEach(el => observer.observe(el));
})();

// Each scene loads on approach. Only the renderer and decoded YAM meshes are shared.
(() => {
  if (!('IntersectionObserver' in window)) return;
  function observeScene(host, module) {
    if (!window.yugoScenes || window.yugoScenes.lite) {
      host.dataset.render = 'fallback';
      return;
    }
    host.dataset.render = 'pending';
    const near = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      try {
        const factory = await window.yugoScenes.cover;
        if (!factory?.studioModels || !window.yugoScenes.canRender(host.querySelector('canvas'))) {
          host.dataset.render = 'fallback';
          return;
        }
        const skills = await import(module);
        factory.initializeFactory(host, {models: factory.studioModels, skills, studioFinish: true});
      } catch (error) {
        host.dataset.render = 'fallback';
        console.warn('Using the static fallback for ' + host.id, error);
      }
    }, {rootMargin:'350px'});
    near.observe(host);
  }
  observeScene(document.querySelector('#example-view'), './skills-3d.js?v=policy-1');
  observeScene(document.querySelector('#recovery'), './recovery-3d.js?v=1');
})();

// One selection drives the motion preview, Python branch and description.
// Copy reads the visible Python directly from #policy-code via story.js.
(() => {
  const view = document.querySelector('#example-view');
  const code = view.querySelector('#policy-code');
  const programs = { mirror: code.firstElementChild };
  view.querySelectorAll('template').forEach(template => {
    programs[template.id.slice('example-'.length)] = template.content.firstElementChild;
  });
  const instruction = view.querySelector('[data-instruction]');
  const test = view.querySelector('[data-fault] span');
  const outcome = view.querySelector('[data-outcome]');
  const examples = {
    mirror: {
      task: instruction.textContent,
      test: test.textContent,
      pass: outcome.textContent,
      hold: 'The right arm falls behind. Both arms pause.'
    },
    path: {
      task: '“Raise the arc. Keep the start and end points.”',
      test: 'Simulate a reach limit',
      pass: 'The higher arc stays within reach. The endpoints stay fixed.',
      hold: 'The arc exceeds the arm’s reach. The path needs revision.'
    },
    transfer: {
      task: '“Adapt this skill for the other line. It uses a different robot brand.”',
      test: 'Simulate an unsupported command',
      pass: 'The new controller supports the skill. The adapted plan is ready for review.',
      hold: 'The controller lacks a required command. The skill stays on the original line.'
    }
  };
  const fault = view.querySelector('[data-fault]');
  const choices = document.querySelectorAll('[data-example]');
  const status = view.querySelector('[data-branch]');
  for (const program of Object.values(programs)) {
    // Keep literal line breaks in the clipboard. CSS supplies the line numbers.
    program.innerHTML = program.innerHTML.split('\n').map(line =>
      '<span class="policy-line">' + line + '</span>').join('\n');
    for (const mark of program.querySelectorAll('mark')) {
      const hold = mark.hasAttribute('data-hold');
      mark.setAttribute('role','button');
      mark.tabIndex = 0;
      mark.setAttribute('aria-pressed',String(!hold));
      mark.addEventListener('click', () => setFault(hold));
      mark.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        if (!event.repeat) setFault(hold);
      });
    }
  }
  function setFault(hold) {
    const example = examples[view.dataset.task];
    fault.setAttribute('aria-pressed', String(hold));
    view.classList.toggle('on-hold', hold);
    status.textContent = hold ? 'Fault path' : 'Normal path';
    for (const mark of code.querySelectorAll('mark')) {
      mark.setAttribute('aria-pressed',String(mark.hasAttribute('data-hold') === hold));
    }
    outcome.textContent = hold ? example.hold : example.pass;
    view.querySelector('.skill-label').textContent = hold ? 'Simulation paused' : '3D simulation';
    view.dispatchEvent(new Event('skillchange'));
  }
  fault.addEventListener('click', () => setFault(fault.getAttribute('aria-pressed') !== 'true'));
  for (const button of choices) {
    button.addEventListener('click', () => {
      const key = button.dataset.example;
      if (key === view.dataset.task) return;
      choices.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      view.dataset.task = key;
      instruction.textContent = examples[key].task;
      test.textContent = examples[key].test;
      code.replaceChildren(programs[key]);
      view.querySelector('#example-file').textContent = key + '.py';
      view.querySelector('[data-copy-code]').textContent = 'Copy';
      setFault(false);
    });
  }
})();

(() => {
  const chart = document.querySelector('.race');
  const replay = chart.querySelector('[data-replay]');
  const score = document.querySelector('.score');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (!('IntersectionObserver' in window) || !Element.prototype.animate) {
    replay.hidden = true;
    return;
  }

  // Use one easing and duration for both bars to preserve the measured ratio.
  const ease = 'cubic-bezier(.22,.72,.24,1)';
  function draw(target) {
    if (reduced.matches) return;
    if (target === score) {
      score.querySelector('.score-arc').animate(
        [{strokeDashoffset: '96'}, {strokeDashoffset: '0'}],
        {duration: 1350, easing: ease}
      );
      return;
    }
    const plot = chart.querySelector('.speed-plot');
    plot.getAnimations({subtree:true}).forEach(animation => animation.cancel());
    for (const bar of plot.querySelectorAll('.speed-scale i')) {
      bar.animate([{transform:'scaleX(0)'}, {transform:'scaleX(1)'}],
        {duration: 1450, easing: ease});
    }
    for (const value of plot.querySelectorAll('strong')) {
      value.animate([{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'none'}],
        {duration: 520, delay: 410, easing: ease, fill: 'backwards'});
    }
  }
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting || entry.intersectionRatio < .3) continue;
      observer.unobserve(entry.target);
      draw(entry.target);
    }
  }, {threshold: .3});
  observer.observe(chart);
  observer.observe(score);
  replay.addEventListener('click', () => {
    observer.unobserve(chart);
    draw(chart);
    if (!reduced.matches) replay.querySelector('svg').animate(
      [{transform:'rotate(-360deg)'}, {transform:'rotate(0deg)'}],
      {duration: 640, easing: ease}
    );
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      for (const target of [chart, score]) {
        target.getAnimations({subtree:true}).forEach(animation => animation.cancel());
      }
    }
  });
})();
