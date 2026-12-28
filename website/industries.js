// Individual examples also work with JavaScript disabled.
const toggle = document.querySelector('[data-toggle-tasks]');
const tasks = [...document.querySelectorAll('#task-list details')];

function updateToggle() {
  const expanded = tasks.every(task => task.open);
  toggle.setAttribute('aria-expanded', String(expanded));
  toggle.querySelector('span').textContent = expanded ? 'Collapse all' : 'Expand all';
}

for (const task of tasks) task.addEventListener('toggle', updateToggle);
toggle.addEventListener('click', () => {
  const expand = tasks.some(task => !task.open);
  for (const task of tasks) task.open = expand;
  updateToggle();
});
updateToggle();
toggle.hidden = false;
