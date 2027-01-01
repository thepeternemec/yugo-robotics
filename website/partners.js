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

  const planner = document.querySelector('#planner');
  const changes = planner.querySelector('#changes');
  const current = planner.querySelector('#current');
  const target = planner.querySelector('#target');
  const digits = planner.querySelector('.time-digits');
  const two = n => String(n).padStart(2, '0');
  const duration = minutes => Math.floor(minutes / 60) + ' h ' + two(minutes % 60) + ' min';
  function updateWeek() {
    // Limit the target to current downtime, including when the baseline is lowered.
    target.max = current.value;
    for (const field of [changes, current, target]) {
      const value = field.value + (field === changes ? '' : ' min');
      planner.querySelector('[data-value="' + field.id + '"]').textContent = value;
      field.setAttribute('aria-valuetext', value);
      const ratio = (field.valueAsNumber - field.min) / (field.max - field.min);
      field.style.setProperty('--fill', ratio * 100 + '%');
    }
    const before = current.valueAsNumber * changes.valueAsNumber;
    const after = target.valueAsNumber * changes.valueAsNumber;
    const saved = before - after;
    digits.querySelector('[data-hours]').textContent = two(Math.floor(saved / 60));
    digits.querySelector('[data-minutes]').textContent = two(saved % 60);
    planner.querySelector('#time-back').value = duration(saved) + ' back per week';
    planner.querySelector('#week-now').textContent = duration(before);
    planner.querySelector('#week-target').textContent = duration(after);
    planner.style.setProperty('--target-width', after / before * 100 + '%');
  }
  planner.addEventListener('input', updateWeek);
  updateWeek();
  planner.querySelector('.planner-inputs').hidden = false;
  planner.querySelector('.planner-display').hidden = false;

  // Carry over only an explicitly requested scenario. Preserve any edits to the draft.
  const contact = document.querySelector('#contact-form');
  const draft = {};
  planner.querySelector('[data-estimate]').addEventListener('click', () => {
    const values = {
      downtime: current.value + ' min',
      message: 'Could we test reducing downtime from ' + current.value + ' to ' + target.value +
        ' minutes per changeover? I’m planning for ' + changes.value +
        (changes.value === '1' ? ' changeover' : ' changeovers') + ' per week.'
    };
    for (const [key, value] of Object.entries(values)) {
      const input = contact.elements.namedItem(key);
      if (input.value && input.value !== draft[key]) continue;
      input.value = draft[key] = value;
      input.dispatchEvent(new Event('input', {bubbles:true}));
    }
  });
})();
