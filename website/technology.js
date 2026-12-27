// The examples only change the illustration, highlighted branch and description.
// Copy reads the visible Python directly from #policy-code via story.js.
(() => {
  const view = document.querySelector('#example-view');
  const code = view.querySelector('#policy-code');
  const programs = { assembly: code.firstElementChild };
  view.querySelectorAll('template').forEach(template => {
    programs[template.id.slice('example-'.length)] = template.content.firstElementChild;
  });
  const examples = {
    assembly: {
      task: 'Fit an insert into the housing.',
      test: 'Simulate a bad fit',
      pass: 'Insert seated. The line advances.',
      hold: 'Insert too high. The cell pauses for review.'
    },
    kitting: {
      task: 'Fill every slot in the tray.',
      test: 'Simulate a missing part',
      pass: 'Tray complete. The line releases the kit.',
      hold: 'One slot is empty. The kit stays on hold.'
    },
    tending: {
      task: 'Load a blank into the fixture.',
      test: 'Simulate a busy machine',
      pass: 'Machine ready. The arm loads the blank.',
      hold: 'Machine busy. The arm waits outside.'
    }
  };
  const fault = view.querySelector('[data-fault]');
  const choices = document.querySelectorAll('[data-example]');
  function setFault(hold) {
    const example = examples[view.dataset.task];
    fault.setAttribute('aria-pressed', String(hold));
    view.classList.toggle('on-hold', hold);
    view.querySelector('[data-outcome]').textContent = hold ? example.hold : example.pass;
  }
  fault.addEventListener('click', () => setFault(fault.getAttribute('aria-pressed') !== 'true'));
  for (const button of choices) {
    button.addEventListener('click', () => {
      const key = button.dataset.example;
      if (key === view.dataset.task) return;
      choices.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      view.dataset.task = key;
      view.querySelector('[data-instruction]').textContent = examples[key].task;
      fault.querySelector('span').textContent = examples[key].test;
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
