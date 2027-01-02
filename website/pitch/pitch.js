const speakerNotes = {
  offer: "Suppose a customer changes its inspection requirement. It still needs the same motions and the same equipment. The engineer can review an edit to the program and test the result locally. This example is illustrative. Open the changeover demo to show exactly what changes.",
  fleet: "Select a second robot to see how a plant could roll out a program selectively. Each controller, tool and path still needs local checks. This illustrates how adoption could grow from a first subscription.",
  vision: "A supplier can have a robot sitting ready and still turn down an order. The cost of reprogramming it can eat the margin on a small batch. Yugo adapts existing Python programs so the plant spends less engineering time between orders. One pilot is in progress. Select a line of Python to pause the simulated arms at that step, or edit the wrist angles and spacing.",
  problem: "The programming work happens before the first part ships. A large order can absorb it. A small one may not. In interviews we learned to leave a successful single-task robot alone and look for the plant that needs to give it a second job.",
  solution: "The same arm can take a welding torch, a paint nozzle or a gripper. Choose a job to hold that simulation on screen. Yugo adapts an existing skill into Python. Engineers test it with the new tool and approve it on site before the robot runs.",
  product: "Here the instruction is to mirror a motion. Watch the arms stay in sync. This is a simulation. The Python view illustrates the steps an engineer would review.",
  recovery: "We want robots to handle unfamiliar failures without programming every exception. In this scripted example, the same initial contact leads to a retry, a stop or a call for help. The goal is less downtime without risking a damaged part.",
  performance: "Choose every fourth batch and compare the two grids. The Python condition changes while the pick and place commands stay intact. Apply it to Cell 02 and restore the original rule. This is a browser simulation with a downloadable Python example.",
  milestones: "One pilot is in progress. These are the measures we propose for a commercial evaluation. We would compare the same change with and without Yugo, counting engineering time separately from stopped line time. We would also check first-pass quality before attributing any benefit to Yugo.",
  market: "Our starting point is European automotive suppliers. Frequent part changes and restrictions on cloud software give us a reason to start there. IFR counts 712,000 robots in use across all EU industries. The 14,900 automotive installations are a single year’s additions. We still need to qualify each plant for compatible controllers and enough repeat work.",
  planner: "Start with one recurring changeover on the manufacturer’s line. Record engineering time, downtime and first-pass quality. Test the revised program against the same checks, then use the results to decide which cells to consider next.",
  revenue: "We propose charging once to connect the robot and prove the first skill. The recurring product is a license to run Yugo on that robot for agreed hours. Our goal is for the cost of each subsequent change to fall enough that the plant renews and adds robots.",
  founders: "Peter led an enterprise software product at NewsAPI.ai and consulted at Bloomberg Media. Rok built an open-source tool for coordinating multiple robots and worked on AI workflows. Those are the product and engineering skills we bring to selling and deploying industrial software.",
  next: "We’re raising a pre-seed round to fund on-site engineering and direct sales. We want to demonstrate the savings on hardware, win our first paid subscription and repeat the deployment. Would you consider participating in the round or introducing us to a European automotive supplier with frequent changeovers?",
  foundation: "We use GPT-6.3 Astra during training. The motion comparison covers one simulated task. We would need the exact baseline, repeated runs and raw timing logs for replication. A factory cares about accepted output across an entire shift.",
  approach: "The asset is a library of reusable robot skills, controller adapters and the tests a plant has already done. AI proposes a Python change. An engineer verifies it on each cell. The approved program runs locally without a model in the motion loop.",
  advantage: "A language model can draft code. What matters at the plant is how much of the program can be reused and retested with the actual controller. Our work is in skill editing, controller adapters and repeatable tests. The plant retains its programs locally. We need to show that adding another robot takes less custom work.",
  model: "A new part contract gives the plant a deadline and a reason to consider a change. We would sell directly, agree on the baseline with the plant manager, and work with the automation engineer on site. After a successful first license, we would target another compatible line before approaching integrators.",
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

// An optional demo opened mid-pitch should lead back to its business slide.
let returnIndex = null;
function showSlide(index, updateHash = true, origin = null) {
  returnIndex = origin;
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
    if (i === current) s.scrollTo({top: 0, behavior: 'instant'});
  });
  if (active.id === 'recovery') showRecovery(active);
  const inAppendix = current >= mainCount;
  const count = inAppendix ? slides.length - mainCount : mainCount;
  const position = current + 1 - (inAppendix ? mainCount : 0);
  document.querySelector('.deck-counter').textContent = active.dataset.page + ' / ' + String(count).padStart(2, '0');
  document.querySelector('.deck-title').textContent = links[current].lastChild.textContent.trim();
  document.querySelector('.slide-progress').style.transform = 'scaleX(' + position / count + ')';
  document.querySelector('.prev-slide').disabled = current === 0;
  const next = document.querySelector('.next-slide');
  next.textContent = returnIndex !== null ? 'Back to pitch' : current === mainCount - 1 ? 'Appendix' : current === slides.length - 1 ? 'Restart' : 'Next';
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
  const id = location.hash === '#beachhead' ? 'market' : location.hash === '#ask' ? 'next' : location.hash.slice(1);
  const index = slides.findIndex((s) => s.id === id);
  showSlide(index < 0 ? 0 : index, false);
}
function step(direction) {
  showSlide(returnIndex ?? (current + direction + slides.length) % slides.length);
}
document.querySelector('.prev-slide').addEventListener('click', () => step(-1));
document.querySelector('.next-slide').addEventListener('click', () => step(1));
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
  if (!overview.hidden) links[current].scrollIntoView({block: 'nearest'});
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
  if (e.defaultPrevented || e.target.closest('#brief-dialog')) return;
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
    if (current !== mainCount - 1) step(1);
  } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
    e.preventDefault();
    step(-1);
  } else if (e.key === 'Home') {
    e.preventDefault();
    showSlide(0);
  } else if (e.key === 'End') {
    e.preventDefault();
    showSlide(current < mainCount ? mainCount - 1 : slides.length - 1);
  }
});
document.querySelectorAll('.pilot-link, .detail-jump').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const target = slides.findIndex((slide) => '#' + slide.id === link.hash);
    showSlide(target, true, target >= mainCount ? current : null);
    document.querySelector('#presentation').focus({ preventScroll: true });
  });
});
window.addEventListener('hashchange', fromHash);
// Leave vertical reading, browser edge gestures and all demo controls alone.
const stage = document.querySelector('#presentation');
// A wheel gesture can turn one page only if it starts at the edge.
// Let the browser handle tall slides and every scroll inside a demo.
const controls = 'button,a,canvas,summary,input,label,pre,[role="slider"],[contenteditable]';
function turnPage(direction) {
  if (direction < 0 && current > 0) step(-1);
  if (direction > 0 && current !== mainCount - 1 && current < slides.length - 1) step(1);
}
let wheelEnd = 0, travel = 0, wheelSlide = null;
stage.addEventListener('wheel', event => {
  const {deltaX, deltaY, timeStamp} = event;
  const start = timeStamp > wheelEnd;
  wheelEnd = timeStamp + 210;
  if (start) {
    const slide = slides[current];
    travel = 0;
    const edge = deltaY > 0 ? slide.scrollHeight - slide.clientHeight - slide.scrollTop : slide.scrollTop;
    wheelSlide = edge <= 1 ? slide : null;
  }
  if (wheelSlide !== slides[current] || event.ctrlKey || event.shiftKey || event.defaultPrevented ||
      !overview.hidden || !notes.hidden || Math.abs(deltaX) >= Math.abs(deltaY) ||
      event.target.closest(controls + ',.job-photos,.routing-demo,.fleet-preview,.recovery-lab,.studio-slot')) {
    wheelSlide = null;
    return;
  }
  travel += deltaY * (event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? innerHeight : 1);
  if (Math.abs(travel) < 64) return;
  wheelSlide = null;
  turnPage(Math.sign(travel));
}, {passive:true});

let swipe;
stage.addEventListener('touchstart', event => {
  swipe = null;
  if (event.touches.length !== 1 || !overview.hidden || !notes.hidden ||
      event.target.closest(controls)) return;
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
  turnPage(-Math.sign(dx));
}, {passive:true});
fromHash();
