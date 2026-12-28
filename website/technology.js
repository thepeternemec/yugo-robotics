// Start the entrance only when the illustration comes into view.
(() => {
  const blocks = document.querySelector('.software-blocks');
  if (!blocks || !('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) blocks.classList.remove('in-view');
    else if (entry.intersectionRatio >= .2) blocks.classList.add('in-view');
  }, {threshold: [0, .2]});
  observer.observe(blocks);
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
  const bars = chart.querySelectorAll('.speed-scale i');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function play() {
    if (reduced.matches) return;
    bars.forEach(bar => {
      bar.getAnimations().forEach(animation => animation.cancel());
      bar.animate([{transform:'scaleX(0)'}, {transform:'scaleX(1)'}],
        {duration:1250, easing:'cubic-bezier(.27,.5,.5,1)'});
    });
  }
  if ('IntersectionObserver' in window && Element.prototype.animate) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      play();
    }, {threshold:.5});
    observer.observe(chart);
    chart.querySelector('[data-replay]').addEventListener('click', play);
  } else chart.querySelector('[data-replay]').hidden = true;
})();
