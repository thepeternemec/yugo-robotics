// Only the two numeric literals are editable. Each shot keeps its own settings.
export function createJobEditor(photos, selected, redraw) {
  const stage = photos.closest('.job-stage');
  const picker = stage.querySelector('.job-picker');
  const tools = {
    weld:     {name:'torch', axis:'tilt', speed:1, angle:0},
    paint:    {name:'spray', axis:'tilt', speed:1, angle:0},
    assemble: {name:'grip',  axis:'yaw',  speed:1, angle:0}
  };
  photos.insertAdjacentHTML('beforeend', `
    <button type="button" class="job-code" aria-expanded="false" aria-controls="job-program" hidden>
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" aria-hidden="true">
        <path d="m5 6-4 4 4 4m10-8 4 4-4 4M12 3 8 17"/>
      </svg>Code
    </button>`);
  const toggle = photos.querySelector('.job-code');
  const panel = document.createElement('div');
  panel.className = 'job-editor';
  panel.id = 'job-program';
  panel.hidden = true;
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label','Edit the simulated tool motion');
  panel.innerHTML = `
    <div class="duet-file">
      <span></span>
      <button type="button" data-reset-job><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5v6h6M3 11a9 9 0 1 1 2 7"/></svg>Reset</button>
      <button type="button" data-close-job aria-label="Close tool code">
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M4 16 16 4"/></svg>
      </button>
    </div>
    <div class="duet-params"></div>
    <span class="duet-help">Playback speed (×) and tool angle offset (°).</span>`;
  stage.querySelector('.job-copy').append(panel);
  const close = panel.querySelector('[data-close-job]');
  const file = panel.querySelector('.duet-file span');
  let active;
  function parameter(key, label, min, max, step) {
    const row = document.createElement('div');
    row.className = 'duet-param';
    row.innerHTML = '<code><span></span>.<i></i> =</code>';
    const field = document.createElement('input'), range = document.createElement('input');
    field.type = 'number';
    range.type = 'range';
    for (const input of [field, range]) {
      Object.assign(input,{min,max,step,autocomplete:'off'});
      input.setAttribute('aria-label', (input === field ? '' : 'Adjust ') + label);
      row.append(input);
    }
    panel.querySelector('.duet-params').append(row);
    function paint() {
      const percent = (range.valueAsNumber - min) / (max - min);
      range.style.setProperty('--fill', percent * 100 + '%');
      range.setAttribute('aria-valuetext', range.value + (key === 'speed' ? '×' : '°'));
    }
    function apply() {
      active[key] = range.valueAsNumber;
      paint();
      redraw();
    }
    range.addEventListener('input', () => {
      field.value = range.value;
      apply();
    });
    field.addEventListener('input', () => {
      if (field.value === '' || !field.validity.valid) return;
      range.value = field.value;
      apply();
    });
    field.addEventListener('blur', () => {
      // Keep partial numbers editable until blur, then let the range clamp them.
      if (field.value !== '' && !field.validity.valid) {
        range.value = field.value;
        apply();
      }
      field.value = range.value;
    });
    field.addEventListener('keydown', e => { if (e.key === 'Enter') field.blur(); });
    return (object, property) => {
      row.querySelector('span').textContent = object;
      row.querySelector('i').textContent = property;
      field.value = range.value = active[key];
      paint();
    };
  }
  const speed = parameter('speed','playback speed multiplier',.25,2,.05);
  const angle = parameter('angle','tool angle offset in degrees',-20,20,1);
  function refresh() {
    const job = selected().value;
    active = tools[job];
    file.textContent = job + '.py';
    speed('sim','speed');
    angle(active.name,active.axis);
  }
  function show(open, focus = true) {
    if (open) refresh();
    panel.hidden = !open;
    stage.toggleAttribute('data-editing',open);
    toggle.setAttribute('aria-expanded',String(open));
    // On short phones the visitor may have scrolled past the job picker
    // to reach Code. Keep the picker and controls clear of the fixed header.
    if (open && matchMedia('(max-width: 900px)').matches) {
      const slide = stage.closest('#solution');
      if (slide) slide.scrollTop = 0;
      else picker.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    if (focus) (open ? close : toggle).focus({preventScroll:true});
  }
  toggle.addEventListener('click', () => show(panel.hidden));
  close.addEventListener('click', () => show(false));
  stage.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || panel.hidden) return;
    e.preventDefault();
    e.stopPropagation();
    show(false);
  });
  picker.addEventListener('change', refresh);
  panel.querySelector('[data-reset-job]').addEventListener('click', () => {
    active.speed = 1;
    active.angle = 0;
    refresh();
    redraw();
  });
  return {
    tools,
    setHidden(hidden) {
      toggle.hidden = hidden;
      if (hidden && !panel.hidden) show(false, false);
    }
  };
}
