// The same Copy button always reads the currently displayed example.
(() => {
  const picker = document.querySelector('.example-picker');
  const code = document.querySelector('#policy-code');
  const initial = picker.querySelector('[aria-pressed="true"]').dataset.example;
  const examples = new Map([[initial, code.firstElementChild]]);
  document.querySelectorAll('#example-view template').forEach((template) => {
    examples.set(template.id.slice('example-'.length), template.content.firstElementChild);
  });
  const choices = picker.querySelectorAll('[data-example]');
  choices.forEach((choice) => {
    choice.addEventListener('click', () => {
      const key = choice.dataset.example;
      choices.forEach((button) => button.setAttribute('aria-pressed', String(choice === button)));
      code.replaceChildren(examples.get(key));
      document.querySelector('#example-file').textContent = key + '.py';
      document.querySelector('[data-copy-code]').textContent = 'Copy';
    });
  });
})();
