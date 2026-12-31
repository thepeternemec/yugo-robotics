// The tabs describe one example cycle. The 3D simulation runs independently.
(() => {
  const demo = document.querySelector('.cx-demo');
  if (!demo) return;
  const tabs = [...demo.querySelectorAll('[data-step]')];
  const stages = [...demo.querySelectorAll('[data-stage]')];
  const panel = demo.querySelector('#workflow-panel');
  const next = demo.querySelector('.workflow-next');
  const count = demo.querySelector('#step-count');
  const title = demo.querySelector('#panel-stage');
  const pad = (number) => String(number).padStart(2, '0');

  function select(index, focus = false) {
    const current = tabs[index];
    tabs.forEach((tab) => {
      tab.setAttribute('aria-selected', String(tab === current));
      tab.tabIndex = tab === current ? 0 : -1;
    });
    stages.forEach((stage) => {
      const active = stage.dataset.stage === current.dataset.step;
      stage.setAttribute('aria-hidden', String(!active));
      if (active) title.textContent = stage.dataset.title;
    });
    panel.setAttribute('aria-labelledby', current.id);
    count.textContent = pad(index + 1) + ' / ' + pad(tabs.length);
    next.querySelector('span').textContent = index === tabs.length - 1 ? 'Start over' : 'Next step';
    next.onclick = () => select((index + 1) % tabs.length, true);
    if (focus) current.focus({ preventScroll: true });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', (event) => {
      const forward = (index + 1) % tabs.length;
      const back = (index + tabs.length - 1) % tabs.length;
      const keys = { ArrowRight: forward, ArrowDown: forward, ArrowLeft: back, ArrowUp: back, Home: 0, End: tabs.length - 1 };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      select(keys[event.key], true);
    });
  });
  select(0);
  next.hidden = false;
})();

// The sticky disclosure can be closed from the end of the list. Keep the
// shortened FAQ in view and clear the hidden answer for the next visit.
const moreQuestions = document.querySelector('#questions .faq-more');
moreQuestions?.addEventListener('toggle', () => {
  if (moreQuestions.open) return;
  const answer = moreQuestions.querySelector('details[open]');
  if (answer) answer.open = false;
  const header = document.querySelector('.site-header');
  if (moreQuestions.getBoundingClientRect().top < (header?.offsetHeight || 0)) {
    moreQuestions.closest('#questions').scrollIntoView({behavior: 'instant', block: 'start'});
  }
});
