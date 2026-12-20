const speakerNotes = {
  vision: "A factory can own the right robots and still assemble a small order by hand. We’re building Yugo so engineers can teach the arms they already own a new job quickly, entirely on premises.",
  problem: "Take a wider housing. Moving one hole changes where a robot grips the part and places the insert. For a small order, engineering and testing time can eat up the margin.",
  solution: "Yugo makes the existing skill editable. An engineer changes the grip and insertion point, checks the same seating rule and approves a version for the new part. That is the work we want to shorten.",
  product: "Here is a simulation. One arm loads the housing while the other picks the insert. The approved Python program runs locally. Each controller and tool combination still needs validation on real equipment.",
  performance: "Frontier models can draft the code. What plants still need is a way to connect it to their equipment, test it against previous failures and keep an approved version running without cloud access. That is where we focus.",
  milestones: "One pilot is in progress. Here is how we propose to evaluate the product. Agree on purchase criteria up front. Measure the time to the next good part, accepted output per scheduled hour and operator interventions.",
  revenue: "We plan to sell directly to European component makers that change jobs often. We propose charging for setup and then a subscription per robot. The key question is how much engineering time the second task requires.",
  founders: "Peter led an enterprise software product at NewsAPI.ai. Rok built an open-source tool for coordinating multiple robots. Together we bring product experience and robotics software to the factory changeover problem.",
  next: "We want to earn a paid deployment and repeat it with less engineering work. We’re looking for early investors who can introduce us to European plant managers and the integrators who support their lines.",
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
  // Keep the same WebGL context, camera and play state across the three studio views.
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
  const id = location.hash === '#beachhead' ? 'solution' : location.hash.slice(1);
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
    showSlide(current + 1);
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
