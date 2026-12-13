const slideData = [
  {
    id: 'vision',
    title: 'The vision',
    notes:
      'Yugo builds on-premises robot intelligence for industrial cells; its origin is Apple’s open AMP1 research. Lead with 4.3× faster motion versus the VLA baseline on one simulated task and the complete on-premises boundary. Physical-cell proof is still a validation milestone.',
  },
  {
    id: 'problem',
    title: 'The problem',
    notes:
      'Treat these as discovery hypotheses, not established findings about Yugo customers. Ask prospective design partners to show their last changeover: time spent, people involved, failure modes, and data requirements.',
  },
  {
    id: 'performance',
    title: '4.3× speed advantage',
    notes:
      'The user reports a 4.3× speedup versus the VLA baseline. The supplied earlier pitch describes motion time on one simulated task. Keep that scope visible: this is not yet a physical robot result, end-to-end cycle-time claim, or general guarantee across tasks. The 23.3% bar is 100 divided by 4.3, rounded. Do not invent absolute seconds, task names, run counts, hardware, a VLA model name, or a methodology. Keep supporting benchmark artifacts available for investor review. A VLA can run locally; do not claim VLA architecture inherently requires a cloud.',
  },
  {
    id: 'approach',
    title: 'The approach',
    notes:
      'Draw one factory boundary around all three stages. Policy generation and processing are local, not just robot execution. The authoring model runs on factory hardware. Approved policies execute without a live model in the motion loop. Safety remains the responsibility of the complete cell design and suitable controls.',
  },
  {
    id: 'foundation',
    title: 'Our origin',
    notes:
      'Attribute AMP1 to Apple as the research origin, not the product. Its model writes and executes code in an iterative action loop. Yugo is developing separate local authoring and approved local execution, cell adapters and operator review. These require their own local-model and physical-cell evaluation. The 4.3× result is founder-reported, not an Apple result. Yugo is independent of Apple.',
  },
  {
    id: 'product',
    title: 'The product',
    notes:
      'Walk through the boundaries rather than the syntax. The model authors against a controlled interface. The approved policy calls skills; the local runtime enforces operational constraints. Safety must come from the complete cell design and suitable controls, not a language model’s output.',
  },
  {
    id: 'beachhead',
    title: 'Industrial use cases',
    notes:
      'These are pilot candidates, not completed trials. Start with kitting or bounded pick and place in an existing cell. Define parts, fixtures, robot, quality checks, and recovery. Machine tending follows only with understood signals, interlocks and integration responsibility. Report every started attempt and intervention.',
  },
  {
    id: 'model',
    title: 'Go to market',
    notes:
      'Commercial research is planned, not completed outreach. Reconstruct actual changeovers with plant managers, engineers, operators, IT/OT owners and integrators. Test willingness to pay with a scoped paid-pilot proposal. Per-cell software plus scoped integration is a hypothesis; no prices, customers or revenue are asserted.',
  },
  {
    id: 'advantage',
    title: 'What must compound',
    notes:
      'This is an intended source of differentiation, not an existing moat. Be ready to explain what Yugo will own beyond an open-source wrapper: integration assets, evaluations, deployment discipline, and operator adoption. Do not make unsupported assertions about named competitors.',
  },
  {
    id: 'milestones',
    title: 'Research to proof',
    notes:
      'First obtain the underlying 4.3× task, VLA checkpoint, hardware, timing boundaries and raw attempts. Evaluate local authoring on held-out tasks. Test nominal behavior, controlled exceptions and recovery on one defined cell. Separate motion time from complete cycle time, authoring, review and changeover. Verify all data paths with external egress blocked.',
  },
  {
    id: 'next',
    title: 'Build with us',
    notes:
      'The current call to action is a design-partner discussion. Add verified founder biographies, current prototype status, customer evidence, and a specific funding ask once supplied. Until then, do not imply an active fundraise, named team, or signed customers.',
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
