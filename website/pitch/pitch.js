const slideData = [
  {
    id: 'vision',
    title: 'The vision',
    notes:
      'Yugo deploys intelligent software on existing robots. Lead with the customer’s equipment and production task. Policy generation, review, processing, and execution stay on premises.',
  },
  {
    id: 'problem',
    title: 'The problem',
    notes:
      'Connect the task to the cell’s equipment and production goals. Local policy execution keeps the motion loop independent of live model calls.',
  },
  {
    id: 'performance',
    title: '4.3× speed advantage',
    notes:
      'The 4.3× result compares motion time against a VLA baseline on one simulated task. It is not a general cycle-time guarantee. Set task-specific cycle-time, quality, and recovery targets for each installation.',
  },
  {
    id: 'approach',
    title: 'The approach',
    notes:
      'Keep the complete policy pipeline inside the factory. The operator reviews the policy before execution. Cell safety depends on the complete equipment and control system.',
  },
  {
    id: 'foundation',
    title: 'Technology',
    notes:
      'Yugo uses GPT-6.3 Astra for robot training and task-policy development. Artificial Analysis reported a score of 96 on AA-Robotics v0.1 on December 11, 2026. This is an external model result, separate from Yugo deployment metrics. Approved factory execution stays on premises without live GPT calls in the motion loop. Apple AMP1 is the research foundation. Yugo is independent of Apple.',
  },
  {
    id: 'product',
    title: 'The product',
    notes:
      'Walk through the example policy, bounded skill interface, review gate, and local execution. The panels illustrate the software workflow.',
  },
  {
    id: 'beachhead',
    title: 'Industrial use cases',
    notes:
      'Configure kitting, pick and place, or machine tending around the robot, tooling, parts, fixtures, signals, and acceptance criteria. Each task is validated for the cell.',
  },
  {
    id: 'model',
    title: 'Pricing per robot',
    notes:
      'The commercial unit is one robot. A custom subscription covers task training and agreed working hours. Pricing depends on the robot, task complexity, training scope, and operating schedule. Integration and support are scoped for the installation. No fixed rates, billing period, hour rollover, or overage terms are published.',
  },
  {
    id: 'advantage',
    title: 'Cell integration',
    notes:
      'Show how the robot interfaces, local data boundary, and operator workflow form the deployment. Integrate with the customer’s operating constraints.',
  },
  {
    id: 'milestones',
    title: 'Deployment plan',
    notes:
      'Assess the cell, configure local compute and skills, validate and release the task, then expand. Agree on the production targets and acceptance criteria for each installation.',
  },
  {
    id: 'next',
    title: 'Build with us',
    notes:
      'Invite the customer to plan deployment on existing robots. Collect the task, equipment, cycle-time, quality, and recovery requirements. Deployment inquiries go to contact@yugorobotics.com. The website prepares an email in the visitor’s email app and also offers a brief download.',
  },
];
const slides = Array.from(document.querySelectorAll('.slide'));
let current = 0;
const overview = document.querySelector('#deck-overview');
const overviewToggle = document.querySelector('.overview-toggle');
const notes = document.querySelector('#deck-notes');
function closeOverview() {
  overview.hidden = true;
  overviewToggle.setAttribute('aria-expanded', 'false');
  overviewToggle.textContent = 'Slides +';
}
function showSlide(index, updateHash = true) {
  current = Math.max(0, Math.min(slides.length - 1, index));
  document.body.classList.toggle('deck-dark', current === 0);
  slides.forEach((s, i) => {
    s.hidden = i !== current;
    if (i === current) s.scrollTop = 0;
  });
  document.querySelector('.deck-counter').textContent =
    String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
  document.querySelector('.deck-title').textContent = slideData[current].title;
  document.querySelector('.slide-progress').style.width = ((current + 1) / slides.length) * 100 + '%';
  document.querySelector('.prev-slide').disabled = current === 0;
  const next = document.querySelector('.next-slide');
  next.disabled = current === slides.length - 1;
  document.querySelector('#notes-content').textContent = slideData[current].notes;
  document.querySelectorAll('[data-go]').forEach((a, i) => {
    if (i === current) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  if (updateHash) history.replaceState(null, '', '#' + slideData[current].id);
  document.title = 'Yugo Robotics — ' + slideData[current].title;
}
function fromHash() {
  const index = slideData.findIndex((s) => s.id === location.hash.slice(1));
  showSlide(index < 0 ? 0 : index, false);
}
document.querySelector('.prev-slide').addEventListener('click', () => showSlide(current - 1));
document.querySelector('.next-slide').addEventListener('click', () => showSlide(current + 1));
document.querySelectorAll('[data-go]').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    showSlide(Number(a.dataset.go));
    closeOverview();
    overviewToggle.focus();
  }),
);
overviewToggle.addEventListener('click', () => {
  overview.hidden = !overview.hidden;
  overviewToggle.setAttribute('aria-expanded', String(!overview.hidden));
  overviewToggle.textContent = overview.hidden ? 'Slides +' : 'Close ×';
});
document.querySelector('.notes-toggle').addEventListener('click', (e) => {
  notes.hidden = !notes.hidden;
  e.currentTarget.setAttribute('aria-pressed', String(!notes.hidden));
});
document.querySelector('.print-deck').addEventListener('click', () => window.print());
const fullButton = document.querySelector('.fullscreen-toggle');
if (!document.documentElement.requestFullscreen) fullButton.hidden = true;
fullButton.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    fullButton.textContent = 'Present unavailable';
  }
});
document.addEventListener('fullscreenchange', () => {
  document.body.classList.toggle('pitch-fullscreen', Boolean(document.fullscreenElement));
  fullButton.textContent = document.fullscreenElement ? 'Exit presentation' : 'Present';
});
document.addEventListener('keydown', (e) => {
  if (document.activeElement.matches('.factory-canvas')) return;
  if (e.altKey || e.ctrlKey || e.metaKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName))
    return;
  if (e.key === 'Escape') {
    closeOverview();
    notes.hidden = true;
    document.querySelector('.notes-toggle').setAttribute('aria-pressed', 'false');
    return;
  }
  if (!overview.hidden) return;
  if (e.key === ' ' && document.activeElement.matches('button,a,input,textarea,select')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
    e.preventDefault();
    showSlide(current + 1);
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
    e.preventDefault();
    showSlide(current - 1);
  } else if (e.key === 'Home') {
    e.preventDefault();
    showSlide(0);
  } else if (e.key === 'End') {
    e.preventDefault();
    showSlide(slides.length - 1);
  }
});
window.addEventListener('hashchange', fromHash);
fromHash();
