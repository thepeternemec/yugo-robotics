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
  const route = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  nav.querySelectorAll(':scope > a').forEach((link) => {
    if (!new URL(link.href).hash && new URL(link.href).pathname === route) link.setAttribute('aria-current', 'page');
  });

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
