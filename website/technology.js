// Only trace paths while the demonstration is visible.
(() => {
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, intersectionRatio} of entries) {
      if (!isIntersecting) target.classList.remove('in-view');
      else if (intersectionRatio >= .2) target.classList.add('in-view');
    }
  }, {threshold: [0, .2]});
  document.querySelectorAll('.software-blocks, #example-view').forEach(el => observer.observe(el));
})();

// The examples only change the illustration, highlighted branch and description.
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
      task: '“Take a wider turn. Keep the start and end points.”',
      test: 'Simulate a reach limit',
      pass: 'The wider turn stays within reach. The endpoints stay fixed.',
      hold: 'The turn exceeds the arm’s reach. The path needs revision.'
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
  function setFault(hold) {
    const example = examples[view.dataset.task];
    fault.setAttribute('aria-pressed', String(hold));
    view.classList.toggle('on-hold', hold);
    outcome.textContent = hold ? example.hold : example.pass;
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
