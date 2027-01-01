// Reveal the read-only example once. The original figures are the source of truth
// for the final frame, reduced motion, printing and browsers without scripting.
(() => {
  const panel = document.querySelector('#planner .time-screen');
  const motion = matchMedia('screen and (prefers-reduced-motion: no-preference)');
  if (!panel || !motion.matches || !('IntersectionObserver' in window)) return;

  const [hours, minutes] = panel.querySelectorAll('.time-digits span');
  const total = Number(hours.textContent) * 60 + Number(minutes.textContent);
  const bars = panel.querySelector('.time-bars');
  let frame, start, previous = total;

  function display(value) {
    if (value === previous) return;
    if (Math.floor(value / 60) !== Math.floor(previous / 60)) {
      hours.firstChild.data = String(Math.floor(value / 60)).padStart(2, '0');
    }
    minutes.firstChild.data = String(value % 60).padStart(2, '0');
    previous = value;
  }

  function finish() {
    observer.disconnect();
    cancelAnimationFrame(frame);
    bars.classList.remove('waiting', 'counting');
    display(total);
    motion.removeEventListener('change', finish);
    window.removeEventListener('beforeprint', finish);
  }

  function tick(now) {
    const t = (now - start) / 1550;
    if (t >= 1) return finish();
    // Match the bar easing and keep the clock in minutes through hour rollovers.
    display(Math.round(total * t * t * (3 - 2 * t)));
    frame = requestAnimationFrame(tick);
  }

  const observer = new IntersectionObserver(entries => {
    const entry = entries[entries.length - 1];
    if (frame !== undefined) {
      if (!entry.isIntersecting) finish();
      return;
    }
    if (entry.intersectionRatio < 0.35) return;
    bars.classList.replace('waiting', 'counting');
    start = performance.now();
    frame = requestAnimationFrame(tick);
  }, {threshold: [0, 0.35]});

  display(0);
  bars.classList.add('waiting');
  observer.observe(panel);
  motion.addEventListener('change', finish);
  window.addEventListener('beforeprint', finish);
})();

// Only a visitor's own figures belong in an inquiry.
(() => {
  const dialog = document.querySelector('#brief-dialog');
  const template = dialog.querySelector('#estimate-fields');
  const key = 'yugo.inquiry-estimate.v1';
  const drafts = new WeakMap();
  const formats = new Map();
  const round = n => Math.round(n * 100) / 100;

  function money(amount, currency) {
    const digits = Number.isInteger(amount) ? 0 : 2;
    const id = currency + digits;
    if (!formats.has(id)) {
      formats.set(id, new Intl.NumberFormat('en-GB', {
        style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits
      }));
    }
    return formats.get(id).format(amount);
  }

  // Free-form downtime also accepts the existing "45 min" and "1.5 hours" formats.
  function minutes(value) {
    const parts = value.trim().match(/^(\d{1,5}(?:[.,]\d{1,2})?)\s*(minutes?|mins?|m|hours?|hrs?|h)?$/i);
    if (!parts) return null;
    return round(Number(parts[1].replace(',', '.')) * (/^h/i.test(parts[2]) ? 60 : 1));
  }

  function suggest(input, value) {
    if (input.value !== (drafts.get(input) ?? '') || value === input.value) return;
    input.value = value;
    drafts.set(input, value);
  }

  // Save just the numeric assumptions in this tab, never contact details or prose.
  function read() {
    try {
      const data = JSON.parse(sessionStorage.getItem(key));
      if (data && [data.current, data.target, data.frequency, data.rate].every(n =>
        n === null || (Number.isFinite(n) && n >= 0)) && ['EUR','GBP','USD','CHF'].includes(data.currency)) return data;
    } catch { /* Storage is optional. */ }
  }
  let shared = read();
  function save() {
    try {
      if (shared) sessionStorage.setItem(key, JSON.stringify(shared));
      else sessionStorage.removeItem(key);
    } catch { /* Same-page tab switching still works. */ }
  }

  function setup(form) {
    const {downtime, changeoverCost} = form.elements;
    const block = template.content.firstElementChild.cloneNode(true);
    downtime.closest('label').after(block);
    const frequency = block.querySelector('[data-frequency]');
    const target = block.querySelector('[data-target]');
    const rate = block.querySelector('[data-rate]');
    const currency = block.querySelector('[data-currency]');
    const note = block.querySelector('.estimate-note');
    const total = block.querySelector('summary span');
    const estimate = form.elements.savingsEstimate;
    const text = form.elements[form.id === 'contact-form' ? 'message' : 'success'];

    function update() {
      const current = minutes(downtime.value);
      const count = /^\d{1,5}$/.test(frequency.value.trim()) ? Number(frequency.value) : null;
      const goal = minutes(target.value);
      const hourly = /^\d{1,8}([.,]\d{1,2})?$/.test(rate.value.trim()) ? Number(rate.value.trim().replace(',', '.')) : null;
      const unit = currency.value;
      let prompt = '';
      if (!current) prompt = 'Enter the current downtime above in minutes or hours.';
      else if (!count) prompt = 'Enter the number of changeovers in a typical week.';
      else if (goal === null || goal > current) prompt = 'Enter a target between 0 and ' + current + ' minutes.';
      else if (rate.value.trim() && hourly === null) prompt = 'Use a non-negative hourly cost with up to two decimal places.';

      let summary = '';
      let annual = '';
      let cost = '';
      if (!prompt) {
        const saved = round((current - goal) * count);
        const mins = round(saved % 60);
        const duration = [saved >= 60 && Math.floor(saved / 60) + ' h', (mins || !saved) && mins + ' min']
          .filter(Boolean).join(' ');
        summary = count + (count === 1 ? ' changeover' : ' changeovers') + ' per week, from ' + current +
          ' to ' + goal + ' minutes each. Estimated time saved per week is ' + duration + '.';
        if (hourly !== null) {
          // Annualize the unrounded time rather than multiplying a displayed currency value.
          annual = money(round(saved * 52 * hourly / 60), unit);
          cost = money(round(current * hourly / 60), unit) + ' (downtime only)';
          summary += ' At ' + money(hourly, unit) + ' per hour, estimated annual savings are ' +
            annual + ' over 52 weeks, before fees.';
        }
      }
      suggest(changeoverCost, cost);
      const request = goal === current
        ? 'We want to review our current changeover time of ' + current + ' minutes.'
        : 'We want to reduce downtime from ' + current + ' to ' + goal + ' minutes per changeover.';
      suggest(text, summary ? request : '');
      note.textContent = prompt || summary;
      total.textContent = annual || (summary ? 'Time only' : 'Optional');
      estimate.value = summary;
      estimate.disabled = !summary;
      return {current, target:goal, frequency:count, rate:hourly, currency:unit};
    }

    form.addEventListener('input', event => {
      if (event.target !== downtime && !block.contains(event.target)) return;
      const data = update();
      if (event.target === downtime && !block.open && !shared) return;
      shared = frequency.value || target.value || rate.value ? data : null;
      save();
    });
    form.addEventListener('reset', () => {
      for (const field of form.elements) drafts.delete(field);
      block.open = false;
      estimate.disabled = true;
      note.textContent = '';
      total.textContent = 'Optional';
    });

    return () => {
      if (shared && shared.current !== null) suggest(downtime, shared.current + ' min');
      frequency.value = shared?.frequency ?? '';
      target.value = shared?.target ?? '';
      rate.value = shared?.rate ?? '';
      currency.value = shared?.currency ?? 'EUR';
      update();
      if (!estimate.disabled) block.open = true;
    };
  }

  const show = new Map();
  dialog.addEventListener('inquiry:select', ({detail: {form}}) => {
    if (form.hasAttribute('aria-busy')) return;
    if (!show.has(form)) show.set(form, setup(form));
    show.get(form)();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) shared = read();
  });
})();
