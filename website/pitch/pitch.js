const speakerNotes = {
  vision: "Yugo helps manufacturers teach existing robots new tasks quickly. Our software turns work instructions into programs that factory teams can review and run entirely on premises.",
  problem: "Look at the blue circle. A customer needs a slightly wider housing. The insert stays the same, but the hole moves. For a small order, reprogramming the cell can eat up the profit. The factory may do the work by hand.",
  solution: "The next order rarely changes every step. Yugo adapts the grip and the target in the existing program. The engineer can review those edits and reuse the test for a flush fit.",
  product: "In this simulation one arm loads the housing while the other picks the insert. The local program checks the fit before advancing the line. A physical installation still needs testing with its own tools and controller.",
  performance: "Offline programming already works across robot brands. Frontier models now let us propose a specific code change from an instruction. Our advantage depends on how much work we save when engineers review and validate the next variant.",
  milestones: "One pilot is in progress. Here is our proposed test. Agree with a plant manager on what would justify a purchase. Compare the time to the first good part, accepted output and the number of times someone has to step in.",
  market: "The EU had more than seven hundred thousand industrial robots in operation in 2025. Only a fraction fit our starting market. We want component plants where the same robots switch between related parts often enough for setup time to matter.",
  revenue: "We plan to charge for adapting the first task and sell a subscription for each robot based on agreed working hours. We’ll sell directly first. Integrators could then help us bring proven skills to other lines.",
  founders: "Peter has led an enterprise software product at NewsAPI.ai. Rok built open-source software for coordinating robots. We want to make a tested robot skill as easy to reuse across a factory as software is across computers.",
  next: "We’re raising a pre-seed round. We want to validate offline operation on a physical cell, win our first paid deployment and adapt the skill to another part in fewer hours. Would you meet with us to review the deployment plan and discuss investing?",
  foundation: "We use GPT-6.3 Astra during training. The motion comparison covers one simulated task. We would need the exact baseline, repeated runs and raw timing logs for replication. A factory cares about accepted output across an entire shift.",
  approach: "Separate development from production. The plant keeps instructions, images and logs on its own network. An approved local program can run without a live call to a frontier model. The plant decides when to update it.",
  advantage: "We aim to reduce integration effort as the controller library, skills and failure tests grow. Each installation still needs testing with its own tools, clearances and quality requirements. Customer data stays at the plant.",
  model: "Our proposed sales path begins with direct work at one site. Compare the cost of producing an accepted part under both processes. After acceptance we can offer a subscription and then approach integrators who already support similar cells.",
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
function showSlide(index, updateHash = true) {
  current = Math.max(0, Math.min(slides.length - 1, index));
  const active = slides[current];
  document.body.classList.toggle('deck-dark', active.matches('.tech-hero, #milestones'));
  // Keep the same WebGL context, camera and play state between the cover and product slides.
  const slot = active.querySelector('.studio-slot');
  if (slot && studio.parentElement !== slot) slot.append(studio);
  slides.forEach((s, i) => {
    s.hidden = i !== current;
    if (i === current) s.scrollTop = 0;
  });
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
fromHash();
