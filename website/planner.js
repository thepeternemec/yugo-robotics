// The site and investor presentation use the same local, illustrative calculation.
(() => {
  const planner = document.querySelector('#planner');
  const changes = planner.querySelector('#changes');
  const current = planner.querySelector('#current');
  const target = planner.querySelector('#target');
  const digits = planner.querySelector('.time-digits');
  const two = n => String(n).padStart(2, '0');
  const duration = minutes => Math.floor(minutes / 60) + ' h ' + two(minutes % 60) + ' min';
  const fields = [changes, current, target];
  const storageKey = 'yugo.changeover.v1';
  let active = false;
  let timeBack;

  function updateWeek() {
    // Limit the target to current downtime, including when the baseline is lowered.
    target.max = current.value;
    for (const field of fields) {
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
    timeBack = duration(saved);
    planner.querySelector('#time-back').value = timeBack + ' back per week';
    planner.querySelector('#week-now').textContent = duration(before);
    planner.querySelector('#week-target').textContent = duration(after);
    planner.style.setProperty('--target-width', after / before * 100 + '%');
  }

  // Keep only the three estimates in this tab. The example stays out of
  // general inquiries until the visitor adjusts it or uses a planner button.
  function remember() {
    active = true;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(fields.map(field => field.valueAsNumber)));
    } catch { /* The current page still works with storage blocked. */ }
  }

  function restore() {
    try {
      const values = JSON.parse(sessionStorage.getItem(storageKey));
      if (!Array.isArray(values) || values.length !== fields.length) return;
      if (!fields.every((field, i) => Number.isInteger(values[i]) &&
        values[i] >= Number(field.min) && values[i] <= (field === target ? values[1] : Number(field.max)) &&
        (values[i] - field.min) % (field.step || 1) === 0)) return;
      changes.value = values[0];
      current.value = values[1];
      target.max = current.value;
      target.value = values[2];
      active = true;
    } catch { /* Ignore unavailable or malformed session data. */ }
  }

  planner.addEventListener('input', () => {
    active = true;
    updateWeek();
  });
  // Write once per completed adjustment, outside the slider animation.
  planner.addEventListener('change', remember);
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      restore();
      updateWeek();
    }
  });
  restore();
  updateWeek();
  planner.querySelector('.planner-inputs').hidden = false;
  planner.querySelector('.planner-display').hidden = false;

  // Refresh only our own draft text. Even clearing a suggestion is an edit.
  const generated = new WeakMap();
  function suggest(field, text) {
    if (field.value !== (generated.get(field) ?? '') || field.value === text) return;
    field.value = text;
    generated.set(field, text);
    field.dispatchEvent(new Event('input', {bubbles:true}));
  }

  const dialog = document.querySelector('#brief-dialog');
  const deploymentHint = dialog.querySelector('#deployment-panel .inquiry-intro p');
  const originalHint = deploymentHint.textContent;
  dialog.addEventListener('reset', event => {
    if (event.target.id === 'brief-form') deploymentHint.textContent = originalHint;
    for (const field of event.target.elements) generated.delete(field);
  });
  dialog.addEventListener('inquiry:select', ({detail: {opener, form}}) => {
    if (planner.contains(opener)) remember();
    if (!active || form.hasAttribute('aria-busy')) return;

    const frequency = changes.value + (changes.value === '1' ? ' changeover' : ' changeovers') + ' per week';
    const contact = form.id === 'contact-form';
    const goal = 'downtime from ' + current.value + ' to ' + target.value + ' minutes per changeover';
    const summary = current.value === target.value
      ? 'We plan for ' + frequency + '. Current and target downtime are both ' + current.value + ' minutes per changeover.'
      : (contact ? 'Could we cut ' + goal + '? ' : 'Cut ' + goal + '. ') +
        'At ' + frequency + ', that would save ' + timeBack + '.';
    suggest(form.elements.namedItem('downtime'), current.value + ' min');
    const details = form.elements.namedItem(contact ? 'message' : 'success');
    suggest(details, summary);
    if (!contact) {
      deploymentHint.textContent = details.value === summary
        ? 'Your planner target is ' + target.value + ' min per changeover. Review the estimates below.'
        : originalHint;
    }
  });
})();
