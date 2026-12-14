(() => {
  const grid = document.querySelector('.economy-grid');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('reveal');
        observer.unobserve(entry.target);
      }
    }, {threshold: .25});
    grid.querySelectorAll('.cell-art').forEach(card => observer.observe(card));
  }
  const cost = document.getElementById('shift-cost');
  const tasks = document.getElementById('shift-tasks');
  const output = document.getElementById('task-cost');
  const hint = document.getElementById('cost-hint');
  const initial = hint.textContent;
  const euros = new Intl.NumberFormat('en-IE', {style:'currency', currency:'EUR'});
  function calculate() {
    const valid = [cost, tasks].every(input => input.value && input.validity.valid);
    const value = cost.valueAsNumber / tasks.valueAsNumber;
    output.value = valid ? (value > 0 && value < .01 ? '<€0.01' : euros.format(value)) : '—';
    const preview = grid.querySelector('.cost-preview');
    preview.textContent = output.value;
    preview.classList.toggle('long', output.value.length > 7);
    hint.textContent = valid ? initial : 'Enter a nonnegative cost and at least one successful task using a whole number.';
  }
  [cost, tasks].forEach(input => input.addEventListener('input', calculate));
  calculate();
})();
