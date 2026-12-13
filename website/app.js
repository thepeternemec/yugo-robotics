(() => {
  const header = document.querySelector('.site-header');
  const menu = header.querySelector('.menu-toggle');
  const nav = header.querySelector('#main-nav');
  const dropdowns = [...nav.querySelectorAll('details')];
  const toggle = header.querySelector('.cx-search-toggle');
  const search = header.querySelector('.cx-search-menu');
  const input = search.querySelector('input');
  const items = [...search.querySelectorAll('a')];
  const mobile = matchMedia('(max-width: 940px)');

  function closeMenus() {
    dropdowns.forEach((item) => (item.open = false));
    menu.setAttribute('aria-expanded', 'false');
    nav.classList.remove('open');
    search.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }
  function filter() {
    const query = input.value.toLowerCase().trim();
    items.forEach((item) => (item.hidden = !item.textContent.toLowerCase().includes(query)));
    search.querySelector('.search-empty').hidden = items.some((item) => !item.hidden);
  }
  function toggleSearch() {
    const open = search.hidden;
    closeMenus();
    if (open) {
      search.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      input.value = '';
      filter();
      input.focus();
    }
  }
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    closeMenus();
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  });
  dropdowns.forEach((item) =>
    item.querySelector('summary').addEventListener('click', () => {
      dropdowns.filter((other) => other !== item).forEach((other) => (other.open = false));
      search.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
    }),
  );
  toggle.addEventListener('click', toggleSearch);
  input.addEventListener('input', filter);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') items.find((item) => !item.hidden)?.click();
  });
  document.addEventListener('click', (event) => {
    if (!header.contains(event.target) || event.target.closest('a')) closeMenus();
  });
  document.addEventListener('focusin', (event) => {
    if (!header.contains(event.target)) closeMenus();
  });
  document.addEventListener('keydown', (event) => {
    if (dialog.open) return;
    if (event.key === 'Escape') {
      const active = !search.hidden
        ? toggle
        : nav.classList.contains('open')
          ? menu
          : nav.querySelector('details[open] summary');
      closeMenus();
      active?.focus();
    }
    if (!mobile.matches && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      toggleSearch();
    }
  });
  mobile.addEventListener('change', closeMenus);
  const pin = () => header.classList.toggle('pinned', window.scrollY > 40);
  window.addEventListener('scroll', pin, { passive: true });
  pin();

  // Repeat capability links for a continuous narrow-screen track.
  document.querySelectorAll('.cx-logo-cloud-row').forEach((row) => {
    const clone = row.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('a').forEach((link) => (link.tabIndex = -1));
    row.after(clone);
  });
})();

const workflow = {
  task: {
    title: 'TASK INSTRUCTION',
    html: `<div class="instruction">“Place the component in the fixture.”</div><div class="review-list"><div class="review-row">Parts and fixtures<span>From the cell</span></div><div class="review-row">Completion condition<span>Operator-defined</span></div><div class="review-row">Network boundary<span>On premises</span></div></div>`,
  },
  policy: {
    title: 'ON-PREMISES POLICY',
    html: `<pre class="code-block"><span class="code-muted"># Example policy · constrained skill API</span>
part = scene.find(<span class="code-green">"component"</span>)
fixture = scene.find(<span class="code-green">"fixture"</span>)
skills.pick(part)
skills.place(fixture.slot(<span class="code-blue">1</span>))
skills.verify_placement(part, fixture)</pre>`,
  },
  review: {
    title: 'REVIEW & VALIDATION',
    html: `<div class="instruction">An explicit review point before the robot moves.</div><div class="review-list"><div class="review-row">Skill API &amp; policy checks<span>Static review</span></div><div class="review-row">Motion &amp; cell constraints<span>Simulation</span></div><div class="review-row">Task completion &amp; recovery<span>Hardware test</span></div><div class="review-row">Release the approved policy<span>Operator approval</span></div></div>`,
  },
  execute: {
    title: 'LOCAL EXECUTION',
    html: `<div class="runtime-visual"><svg viewBox="0 0 80 80" aria-hidden="true"><rect x="12" y="12" width="56" height="56"/><rect x="24" y="24" width="32" height="32"/><path d="M20 6v6m20-6v6m20-6v6M20 68v6m20-6v6m20-6v6M6 20h6m-6 20h6m-6 20h6m56-40h6m-6 20h6m-6 20h6"/></svg><div><strong>Entirely on premises.</strong><small>Local generation, processing, and execution</small></div></div><div class="review-list"><div class="review-row">Policy generation &amp; processing<span>On premises</span></div><div class="review-row">Execution environment<span>On premises</span></div><div class="review-row">Cloud processing &amp; data transfer<span>None</span></div></div>`,
  },
  verify: {
    title: 'COMPLETION CHECK',
    html: `<div class="instruction">The task has a measurable finish line.</div><div class="review-list"><div class="review-row">Part selected<span>Verified</span></div><div class="review-row">Placement in fixture<span>Verified</span></div><div class="review-row">Completion condition<span>Met</span></div><div class="review-row">Execution record<span>Local</span></div></div>`,
  },
  log: {
    title: 'LOCAL RECORD',
    html: `<div class="instruction">What ran, in order.</div><div class="review-list"><div class="review-row">task.received<span>09:41:02</span></div><div class="review-row">policy.generated<span>09:41:03</span></div><div class="review-row">operator.approved<span>09:41:18</span></div><div class="review-row">skill.pick<span>09:41:20</span></div><div class="review-row">skill.place<span>09:41:24</span></div><div class="review-row">verify.placement<span>09:41:26</span></div></div>`,
  },
};
function setStep(step, focus = false) {
  const data = workflow[step];
  if (!data) return;
  document.querySelector('#panel-stage').textContent = data.title;
  document.querySelector('#workflow-content').innerHTML = data.html;
  document.querySelector('#workflow-panel').setAttribute('aria-labelledby', 'tab-' + step);
  document.querySelectorAll('[data-step]').forEach((t) => {
    const selected = t.dataset.step === step;
    t.setAttribute('aria-selected', String(selected));
    t.tabIndex = selected ? 0 : -1;
    t.querySelector('.tab-plus').textContent = selected ? '−' : '+';
    if (selected && focus) t.focus();
  });
}
document.querySelectorAll('[data-step]').forEach((t, index, tabs) => {
  t.addEventListener('click', () => setStep(t.dataset.step));
  t.addEventListener('keydown', (e) => {
    let i = index;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') i = (index + 1) % tabs.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') i = (index + tabs.length - 1) % tabs.length;
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = tabs.length - 1;
    else return;
    e.preventDefault();
    setStep(tabs[i].dataset.step, true);
  });
});
if (document.querySelector('#workflow-content')) setStep('task');
const dialog = document.querySelector('#brief-dialog');
document.querySelectorAll('[data-open-brief]').forEach((b) =>
  b.addEventListener('click', () => {
    dialog.showModal();
    document.body.classList.add('modal-open');
  }),
);
document.querySelector('.close-dialog')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('close', () => document.body.classList.remove('modal-open'));
dialog?.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  }
});
function deploymentContent(form) {
  const d = new FormData(form);
  const content = `YUGO ROBOTICS — DEPLOYMENT INQUIRY\nPrepared ${new Date().toISOString().slice(0, 10)}\n\nORGANIZATION\n${d.get('organization').trim()}\n\nTASK\n${d.get('task').trim()}\n\nCELL SETUP\n${d.get('setup').trim()}\n\nSUCCESS CRITERIA\n${d.get('success').trim()}\n\nWORKING HOURS PER ROBOT\n${String(d.get('hours') || 'To be defined').trim()}\n\nDISCUSSION POINTS\n- Robot and tooling compatibility\n- Data flow and on-premises requirements\n- Safety assessment and operator approval\n- Cycle time, task quality, and recovery tests\n\n`;
  return content;
}
const deploymentForm = document.querySelector('#brief-form');
deploymentForm?.addEventListener('submit', (event) => {
  event.preventDefault();
  const content = deploymentContent(event.target);
  const subject = 'Yugo Robotics deployment — ' + new FormData(event.target).get('organization').trim();
  window.location.href =
    'mailto:contact@yugorobotics.com?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(content);
  event.target.querySelector('.form-status').textContent =
    'Send the prepared draft from your email app to contact@yugorobotics.com. You can also download the brief below.';
});
document.querySelector('[data-download-brief]')?.addEventListener('click', () => {
  if (!deploymentForm.reportValidity()) return;
  const content = deploymentContent(deploymentForm);
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'yugo-deployment-brief.txt';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  deploymentForm.querySelector('.form-status').textContent =
    'Brief downloaded. Email it to contact@yugorobotics.com to discuss your deployment.';
});
