// Reuse the site's contact form without changing any text the visitor entered.
(() => {
  const hint = document.querySelector('#brief-title + p');
  const general = hint.textContent;
  const prompts = {
    manufacturer: 'Which products share a line? Tell us about the task that takes the longest to change.',
    integrator: 'Which robot brands do you work with? Tell us about the skill you’d like to reuse.'
  };
  document.querySelectorAll('[data-open-contact]').forEach(button => {
    button.addEventListener('click', () => {
      hint.textContent = prompts[button.dataset.partner] || general;
    });
  });
})();
