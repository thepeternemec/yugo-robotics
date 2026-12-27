(() => {
  const trial = document.querySelector('.trial');
  const buttons = trial.querySelectorAll('[data-trial]');
  const row = trial.querySelector('.trial-row');
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const simple = button.dataset.trial === 'simple';
      const successes = simple ? 9 : 3;
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      trial.querySelector('[data-prompt]').textContent = simple
        ? 'Put the cube and the banana in the bowl.'
        : 'Move every tool to the right bin except the hammer.';
      row.querySelector('i').style.setProperty('--success', successes);
      row.querySelector('b').textContent = successes + ' / 9';
    });
  }

  const jump = document.querySelector('.journal-jump');
  jump.hidden = false;
  jump.addEventListener('click', () => {
    jump.setAttribute('aria-expanded', String(jump.getAttribute('aria-expanded') !== 'true'));
  });
  const links = Array.from(document.querySelectorAll('.journal-toc a'));
  for (const link of links) {
    link.addEventListener('click', () => jump.setAttribute('aria-expanded', 'false'));
  }
  const sections = links.map(link => document.getElementById(link.hash.slice(1)));
  let current = -1;
  function highlight() {
    const next = sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * .34);
    if (current === next) return;
    if (current >= 0) links[current].removeAttribute('aria-current');
    if (next >= 0) links[next].setAttribute('aria-current', 'location');
    current = next;
  }
  window.addEventListener('scroll', highlight, {passive:true});
  window.addEventListener('resize', highlight);
  highlight();
})();
