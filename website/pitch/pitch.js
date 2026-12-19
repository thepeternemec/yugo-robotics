const speakerNotes = {
  vision: "Yugo helps manufacturers use the arms they already own for more jobs. We have one pilot in progress. The motion comparison comes from a separate simulation. Our business combines task training with software subscriptions.",
  problem: "Imagine a recurring order for a slightly wider housing. Much of the original program still applies. The hard part is changing the grip and the target without losing confidence in the rest of the sequence.",
  foundation: "We use GPT-6.3 Astra during training. We follow Claude Mythos 5.2 as an example of a frontier release. The score is an external evaluation of Astra. For each new model we want to rerun known failure cases and review changes before any factory release.",
  product: "Follow the highlighted lines as the first arm retracts and the second moves into position. Pause or rotate the simulation for discussion. This illustrative Python example assumes the cell interfaces are already configured. In production, engineers test each program and operators approve it before release.",
  approach: "Separate development from production. The plant keeps instructions, images and logs on its own network. An approved local program can run without a live call to a frontier model. The plant decides when to update it.",
  performance: "Compare only the motion in one simulation. The VLA took 4.3 units of time for each unit taken by the Python program. The previous animation illustrates a sequence. It is separate from the benchmark. Real output also depends on parts supply, equipment, inspection and stops.",
  milestones: "One pilot is in progress. The measures on this slide are proposed for validation. We plan to compare like-for-like runs, account for stops and review failures with the plant team before discussing expansion.",
  beachhead: "Our proposed entry market is European component plants with small batches and recurring variants. The assembly example illustrates the type of task we target. The plant manager owns the production decision and engineers qualify the work.",
  revenue: "We quote task training and recurring software per robot. Hours are agreed with the customer. A new task can involve additional training on an existing arm. A new robot adds another subscription.",
  model: "Our proposed sales path begins with direct work at one site. Compare the cost of producing an accepted part under both processes. After acceptance we can offer a subscription and then approach integrators who already support similar cells.",
  advantage: "We aim to reduce integration effort as the controller library, skills and failure tests grow. Each installation still needs testing with its own tools, clearances and quality requirements. Customer data stays at the plant.",
  founders: "Peter has taken an enterprise product from customer requirements through delivery. Rok builds AI systems and tools for coordinating robots. Together they cover the customer workflow and the engineering needed to put it into production.",
  next: "Ask investors for introductions to European component manufacturers running frequent changeovers and to the integrators who support them. The near-term objective is to document pilot results, secure a commercial deployment and reduce setup effort on the next cell.",
};
const slides = Array.from(document.querySelectorAll('.slide'));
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
  document.querySelector('.deck-counter').textContent =
    String(current + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
  document.querySelector('.deck-title').textContent = links[current].lastChild.textContent.trim();
  document.querySelector('.slide-progress').style.width = ((current + 1) / slides.length) * 100 + '%';
  document.querySelector('.prev-slide').disabled = current === 0;
  const next = document.querySelector('.next-slide');
  next.disabled = current === slides.length - 1;
  document.querySelector('#notes-content').textContent = speakerNotes[active.id];
  links.forEach((a, i) => {
    if (i === current) a.setAttribute('aria-current', 'true');
    else a.removeAttribute('aria-current');
  });
  if (updateHash) history.replaceState(null, '', '#' + active.id);
  document.title = 'Yugo Robotics — ' + document.querySelector('.deck-title').textContent;
}
function fromHash() {
  const index = slides.findIndex((s) => s.id === location.hash.slice(1));
  showSlide(index < 0 ? 0 : index, false);
}
document.querySelector('.prev-slide').addEventListener('click', () => showSlide(current - 1));
document.querySelector('.next-slide').addEventListener('click', () => showSlide(current + 1));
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
document.querySelectorAll('.tech-stats a').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    showSlide(slides.findIndex((slide) => '#' + slide.id === link.hash));
    document.querySelector('#presentation').focus({ preventScroll: true });
  });
});
window.addEventListener('hashchange', fromHash);
fromHash();
