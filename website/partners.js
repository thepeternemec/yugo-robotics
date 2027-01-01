(() => {
  const hint = document.querySelector('#brief-title + p');
  const general = hint.textContent;
  const prompts = {
    manufacturer: 'Which products share a line? What makes the changeover slow or costly?',
    integrator: 'Which robot brands do you work with? What takes the most time on a new installation?'
  };
  document.querySelectorAll('[data-open-contact]').forEach(button => {
    button.addEventListener('click', () => {
      hint.textContent = prompts[button.dataset.partner] || general;
    });
  });

  // Without JavaScript, both trial outlines are readable.
  const picker = document.querySelector('.trial-pick');
  const buttons = picker.querySelectorAll('button');
  function chooseTrial(selected) {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button === selected));
      document.getElementById(button.getAttribute('aria-controls')).hidden = button !== selected;
    }
  }
  for (const button of buttons) button.addEventListener('click', () => chooseTrial(button));
  chooseTrial(buttons[0]);
  picker.hidden = false;
})();
