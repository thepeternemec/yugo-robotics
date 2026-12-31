const speakerNotes = {
  vision: "Yugo makes industrial robots easy to reprogram. In this simulation, two arms cross at different heights, then turn together while maintaining a programmed gap between their tips. We help teams teach new tasks across robot brands, entirely on premises.",
  problem: "Customer interviews changed our focus. If a robot already does one job well, the plant leaves it alone. The opening comes when the plant needs a second job or a new arm. Automotive teams also told us they cannot depend on cloud AI.",
  solution: "The same arm can take a welding torch, a paint nozzle or a gripper. Choose a job to hold that simulation on screen. Yugo adapts an existing skill into Python. Engineers test it with the new tool and approve it on site before the robot runs.",
  product: "Here the instruction is to mirror a motion. Watch the arms stay in sync. This is a simulation. The Python view illustrates the steps an engineer would review.",
  recovery: "We want robots to handle unfamiliar failures without programming every exception. In this scripted example, the same initial contact leads to a retry, a stop or a call for help. The goal is less downtime without risking a damaged part.",
  performance: "Switch from sampling every fifth part to inspecting every fourth batch. Watch the highlighted condition change while the pick and place commands stay the same. This scripted simulation illustrates our bet on frontier models. Engineers can adapt more of their own tested code and still approve exactly what runs on site.",
  milestones: "One pilot is in progress. Separately, we have a working simulation and a founder-reported comparison on one simulated motion. The buyer’s test is engineering time to approve a new job on real hardware. That result is still ahead.",
  market: "IFR reports 712,000 EU robots, or 84% of Europe’s installed base. That implies roughly 850,000 across Europe. The annual installations include 14,900 in EU automotive plants. We target only compatible robots with multiple jobs and on-site requirements. The figures describe the market before that filter.",
  revenue: "Select a second cell to preview a rollout. Unselected cells stay on their approved version. We plan to charge for adapting the first task, then a subscription based on working hours per robot. Once a plant approves a skill, an integrator can help apply it to more robots.",
  founders: "Peter has led an enterprise software product at NewsAPI.ai. Rok built open-source software for coordinating robots. We want to make a tested robot skill as easy to reuse across a factory as software is across computers.",
  next: "We’re raising a pre-seed round to support more controllers, validate offline operation and measure the engineering time to add a second task. We want to earn our first subscription. Would you join the round or introduce us to a European plant with that need?",
  foundation: "We use GPT-6.3 Astra during training. The motion comparison covers one simulated task. We would need the exact baseline, repeated runs and raw timing logs for replication. A factory cares about accepted output across an entire shift.",
  approach: "The plant keeps its instructions, robot programs and logs on its own network. The approved program runs without a live call to a frontier model. The plant decides when to update it.",
  advantage: "We aim to reduce integration effort as the controller library, skills and failure tests grow. Each installation still needs testing with its own tools, clearances and quality requirements. Customer data stays at the plant.",
  model: "Start at one site and compare the cost per successful task, including the effort of teaching it. Once the buyer accepts the result, offer a subscription and work with integrators who already support similar robots.",
};
const slides = Array.from(document.querySelectorAll('.slide'));
const mainCount = slides.filter(slide => !slide.classList.contains('appendix')).length;
const studio = document.querySelector('[data-factory-scene]');
const links = Array.from(document.querySelectorAll('#deck-overview [data-go]'));
let current = 0;
const overview = document.querySelector('#deck-overview');
const overviewToggle = document.querySelector('.overview-toggle');
const notes = document.querySelector('#deck-notes');
function closeOverview() {
  overview.hidden = true;
  overviewToggle.setAttribute('aria-expanded', 'false');
  overviewToggle.textContent = 'Slides +';
}
// Load the recovery study only on its first appearance. The cover has already
// fetched and decoded the same robot, including on direct links to this slide.
function showRecovery(slide) {
  if (slide.dataset.render === 'ready') {
    slide.querySelector('[data-replay-recovery]').click();
    return;
  }
  if (slide.dataset.render === 'pending') return;
  if (!window.yugoScenes || window.yugoScenes.lite) return;
  slide.dataset.render = 'pending';
  window.yugoScenes.recovery(slide);
}

function showSlide(index, updateHash = true) {
  current = Math.max(0, Math.min(slides.length - 1, index));
  const active = slides[current];
  // Keep the same WebGL context, camera and play state between the cover and product slides.
  if (active.id !== 'vision' && studio.closest('#vision')) {
    studio.dispatchEvent(new Event('leavecover'));
  }
  const slot = active.querySelector('.studio-slot');
  if (slot && studio.parentElement !== slot) {
    slot.append(studio);
    const still = slot.querySelector('.studio-still');
    const fallback = studio.querySelector('.factory-fallback');
    fallback.src = still.getAttribute('src');
    fallback.height = Number(still.getAttribute('height'));
    fallback.alt = still.alt;
    const canvas = studio.querySelector('canvas');
    const action = active.id === 'vision' ? 'cross at different heights, then move together at a programmed tip spacing' : 'follow mirrored paths in sync';
    canvas.setAttribute('aria-label', 'Two simulated arms ' + action + '. Drag to rotate, or use arrow keys. Press Home to reset the view.');
    studio.dispatchEvent(new Event('studychange'));
  }
  slides.forEach((s, i) => {
    s.hidden = i !== current;
    if (i === current) s.scrollTop = 0;
  });
  if (active.id === 'recovery') showRecovery(active);
  const inAppendix = current >= mainCount;
  const count = inAppendix ? slides.length - mainCount : mainCount;
  const position = current + 1 - (inAppendix ? mainCount : 0);
  document.querySelector('.deck-counter').textContent = active.dataset.page + ' / ' + String(count).padStart(2, '0');
  document.querySelector('.deck-title').textContent = links[current].lastChild.textContent.trim();
  document.querySelector('.slide-progress').style.width = (position / count) * 100 + '%';
  document.querySelector('.prev-slide').disabled = current === 0;
  const next = document.querySelector('.next-slide');
  next.textContent = current === mainCount - 1 ? 'Appendix' : current === slides.length - 1 ? 'Restart' : 'Next';
  next.setAttribute('aria-label', next.textContent === 'Next' ? 'Next slide' : next.textContent);
  document.querySelector('#notes-content').textContent = speakerNotes[active.id];
  links.forEach((a, i) => {
    if (i === current) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  if (updateHash) history.replaceState(null, '', '#' + active.id);
  document.title = 'Yugo Robotics — ' + document.querySelector('.deck-title').textContent;
}
function fromHash() {
  const id = location.hash === '#beachhead' ? 'solution' : location.hash === '#ask' ? 'next' : location.hash.slice(1);
  const index = slides.findIndex((s) => s.id === id);
  showSlide(index < 0 ? 0 : index, false);
}
document.querySelector('.prev-slide').addEventListener('click', () => showSlide(current - 1));
document.querySelector('.next-slide').addEventListener('click', () => showSlide((current + 1) % slides.length));
links.forEach((a) =>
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
const deckTitle = document.title;
window.addEventListener('beforeprint', () => { document.title = deckTitle; });
window.addEventListener('afterprint', () => {
  document.title = 'Yugo Robotics — ' + document.querySelector('.deck-title').textContent;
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
  if (e.defaultPrevented) return;
  if (e.altKey || e.ctrlKey || e.metaKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName))
    return;
  if (e.key === 'Escape') {
    closeOverview();
    notes.hidden = true;
    document.querySelector('.notes-toggle').setAttribute('aria-pressed', 'false');
    return;
  }
  if (!overview.hidden) return;
  if (e.key === ' ' && document.activeElement.matches('button,a,input,textarea,select,summary')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
    e.preventDefault();
    // Stop presenting at the ask. Open supporting slides explicitly via Appendix.
    if (current !== mainCount - 1) showSlide(current + 1);
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
    e.preventDefault();
    showSlide(current - 1);
  } else if (e.key === 'Home') {
    e.preventDefault();
    showSlide(0);
  } else if (e.key === 'End') {
    e.preventDefault();
    showSlide(current < mainCount ? mainCount - 1 : slides.length - 1);
  }
});
document.querySelectorAll('.pilot-link').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showSlide(slides.findIndex((slide) => '#' + slide.id === link.hash));
    document.querySelector('#presentation').focus({ preventScroll: true });
  });
});
window.addEventListener('hashchange', fromHash);
// Leave vertical reading, browser edge gestures and all demo controls alone.
const stage = document.querySelector('#presentation');
let swipe;
stage.addEventListener('touchstart', event => {
  swipe = null;
  if (event.touches.length !== 1 || !overview.hidden || !notes.hidden ||
      event.target.closest('button,a,canvas,summary,input,label,pre,[role="slider"]')) return;
  const {clientX:x, clientY:y} = event.touches[0];
  if (x > 24 && x < window.innerWidth - 24) swipe = {x, y, current};
}, {passive:true});
stage.addEventListener('touchcancel', () => { swipe = null; });
stage.addEventListener('touchend', event => {
  const start = swipe;
  swipe = null;
  if (!start || start.current !== current || event.touches.length) return;
  const {clientX:x, clientY:y} = event.changedTouches[0];
  const dx = x - start.x;
  if (Math.abs(dx) < Math.max(54, innerWidth * .14) || Math.abs(dx) < 2 * Math.abs(y - start.y)) return;
  if (dx > 0 && current > 0) showSlide(current - 1);
  if (dx < 0 && current !== mainCount - 1 && current < slides.length - 1) showSlide(current + 1);
}, {passive:true});
fromHash();
