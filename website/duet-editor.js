// The three numeric literals are the only editable parts of the example.
// Send a bounded pose to the local simulation at most once per display frame.
(() => {
  const host = document.querySelector('[data-duet-editor]');
  const editor = document.querySelector('.duet-editor');
  const program = document.getElementById('precision-program');
  const toggle = host.querySelector('.duet-code');
  const close = program?.querySelector('[data-close-duet]');
  const gap = program?.querySelector('[data-spacing]');
  const help = editor.querySelector('.duet-help');
  const play = host.querySelector('.scene-play');
  const prompt = help.textContent;
  const fields = [...editor.querySelectorAll('input[type="number"]')];
  const ranges = [...editor.querySelectorAll('input[type="range"]')];
  let pending;
  function status() {
    editor.disabled = host.dataset.render !== 'ready' && !host.classList.contains('has-pixels');
    if (toggle) {
      toggle.disabled = editor.disabled || play.disabled;
      if (toggle.disabled && !program.hidden) showCode(false, false);
    }
    if (editor.disabled) return;
    const custom = host.classList.contains('custom-pose');
    const playing = play.getAttribute('aria-pressed') === 'true';
    const caption = !custom ? prompt :
      play.disabled || playing ? 'Wrist angles and tip spacing locked.' : 'Press play to move with these settings.';
    if (help.textContent !== caption) help.textContent = caption;
  }
  const state = new MutationObserver(status);
  state.observe(host, {attributes:true, attributeFilter:['data-render','class']});
  state.observe(play, {attributes:true, attributeFilter:['aria-pressed','disabled']});
  status();

  function drawSlider(range) {
    const progress = (range.valueAsNumber - range.min) / (range.max - range.min);
    range.style.setProperty('--fill', (progress * 100) + '%');
  }
  function showCode(show, focus = true) {
    toggle.setAttribute('aria-expanded', String(show));
    program.hidden = !show;
    for (const item of program.parentElement.children) {
      if (item !== program) item.inert = show;
    }
    if (show && host.closest('.hero-camera') && window.scrollY > 24) {
      window.scrollTo({top:0, behavior:'smooth'});
    }
    // Keep the new editor row and the arms together on narrow screens.
    if (show && host.closest('.editorial-motion') && matchMedia('(max-width:900px)').matches) {
      const demo = program.closest('.motion-workbench');
      const rect = demo.getBoundingClientRect();
      if (rect.top < 64 || rect.bottom > innerHeight) demo.scrollIntoView({block:'center'});
    }
    if (focus) (show ? close : toggle).focus({preventScroll:true});
  }
  if (toggle) {
    toggle.addEventListener('click', () => showCode(program.hidden));
    close.addEventListener('click', () => showCode(false));
    program.closest('.hero-stage, #vision').addEventListener('keydown', event => {
      if (event.key === 'Escape' && !program.hidden) {
        event.preventDefault();
        showCode(false);
      }
    });
    host.addEventListener('leavecover', () => {
      if (!program.hidden) showCode(false, false);
      if (pending || host.classList.contains('custom-pose')) reset();
    });
  }
  function showPose(custom) {
    cancelAnimationFrame(pending);
    function apply() {
      pending = 0;
      ranges.forEach(drawSlider);
      if (gap) gap.textContent = ranges[2].value;
      const detail = custom ? ranges.map(input => input.valueAsNumber) : null;
      examples.forEach(button => button.setAttribute('aria-pressed',
        String(custom && detail.join(',') === button.dataset.pose)));
      host.classList.toggle('custom-pose', custom);
      host.dispatchEvent(new CustomEvent('duetedit', {detail}));
    }
    // Complete a reset before the deck moves the canvas to another slide.
    if (custom) pending = requestAnimationFrame(apply);
    else apply();
  }
  ranges.forEach((range,i) => {
    const field = fields[i];
    drawSlider(range);
    range.addEventListener('input', () => {
      field.value = range.value;
      showPose(true);
    });
    field.addEventListener('input', () => {
      // Allow incomplete input, including a leading minus sign.
      if (field.value === '' || !field.validity.valid) return;
      range.value = field.value;
      showPose(true);
    });
    field.addEventListener('blur', () => {
      if (field.value !== '' && !field.validity.valid) {
        range.value = field.value;
        showPose(true);
      }
      field.value = range.value;
    });
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter') field.blur();
    });
  });
  // The instruction examples use the same bounded inputs as a manual edit.
  const examples = editor.querySelectorAll('[data-pose]');
  examples.forEach(button => {
    button.addEventListener('click', () => {
      button.dataset.pose.split(',').forEach((value,i) => {
        ranges[i].value = value;
        fields[i].value = ranges[i].value;
      });
      showPose(true);
    });
  });
  function reset() {
    ranges.forEach((range,i) => { fields[i].value = range.value = range.defaultValue; });
    showPose(false);
  }
  document.querySelector('[data-reset-duet]').addEventListener('click', reset);
})();
