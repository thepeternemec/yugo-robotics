// Apple, On Agentic Manipulation Policies, Table 1. Times exclude unsuccessful trials.
(() => {
  const trial = document.querySelector('.trial');
  const tasks = {
    hammer: {prompt:'Move the tools to the right bin. Leave the hammer behind.', successes:3, times:[143, 403]},
    simple: {prompt:'Put the cube and the banana in the bowl.', successes:9, times:[26, 182]}
  };
  const choices = trial.querySelectorAll('[data-trial]');
  const row = trial.querySelector('tbody tr');
  trial.querySelector('.trial-switch').hidden = false;
  for (const button of choices) {
    button.addEventListener('click', () => {
      const task = tasks[button.dataset.trial];
      for (const choice of choices) choice.setAttribute('aria-pressed', String(choice === button));
      trial.querySelector('[data-prompt]').textContent = task.prompt;
      row.querySelector('i').style.setProperty('--success', task.successes);
      row.querySelector('[data-trial-score]').textContent = task.successes + ' / 9';
      trial.querySelectorAll('[data-trial-time]').forEach((el,i) => el.textContent = task.times[i] + ' s');
    });
  }
})();
