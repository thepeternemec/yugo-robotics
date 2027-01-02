// The overview and editable program share one timeline and one robot renderer.
(() => {
  const box = document.querySelector('.motion-trace');
  const program = document.getElementById('precision-program');
  const toggle = document.querySelector('.duet-code');
  if (!box || !program || !toggle) return;
  const source = program.querySelector('.duet-source');
  const slider = document.querySelector('.duet-tracks input');
  const help = box.querySelector('.trace-help');
  const lines = [...source.querySelectorAll('[data-at]')];
  const buttons = lines.map(line => {
    const button = document.createElement('button');
    button.type = 'button';
    button.addEventListener('click', () => line.click());
    return button;
  });
  box.querySelector('.trace-lines').replaceChildren(...buttons);

  function sync() {
    const editable = !toggle.disabled;
    const hint = editable ? 'Select a line to pause at that step.' : 'Example Python for coordinated motion.';
    if (help.textContent !== hint) help.textContent = hint;
    lines.forEach((line, index) => {
      const button = buttons[index];
      if (button.textContent !== line.textContent) {
        button.replaceChildren(...Array.from(line.childNodes, node =>
          node.nodeName === 'I' ? node.cloneNode(true) : document.createTextNode(node.textContent)
        ));
      }
      button.disabled = !editable || Number(line.dataset.at) * 1000 < Number(slider.min);
      if (line.classList.contains('current')) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    });
  }
  const changes = new MutationObserver(sync);
  changes.observe(source, {subtree:true, childList:true, attributes:true, attributeFilter:['class']});
  changes.observe(slider, {attributes:true, attributeFilter:['min']});
  changes.observe(toggle, {attributes:true, attributeFilter:['disabled']});
  sync();
})();
