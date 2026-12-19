const speakerNotes = {
  vision: "Yugo helps factories teach new tasks to their existing robots quickly. Teams adapt proven skills to different parts and robot brands, and every job runs entirely on premises. We have one pilot in progress.",
  problem: "Imagine a customer places a small order for a slightly wider housing. The robot can still do the work, but setting up the new job takes engineering time. That can make hand assembly the faster choice.",
  solution: "The team keeps the assembly sequence and the fit check. It changes the grip and the target, then validates the new version. Yugo makes this possible by turning the task into a program engineers can read and edit.",
  product: "Watch the two arms. One stages the housing while the other picks the insert. The system checks the fit before advancing the line. This is a simulation. The software runs on the plant network, and each controller integration is checked on site.",
  performance: "GPT-6.3 Astra helps us write and evaluate the program. With each model release we can rerun known failure cases. Once the plant approves a program, the robot follows it locally. The speed comparison covers a single simulated motion. The pilot will tell us about real output.",
  milestones: "Our one pilot is underway. We want to measure time between jobs, accepted parts per shift and how often the operator needs to step in. We will compare those with the process the team uses today.",
  revenue: "Our initial target is European component makers with short production runs. The plant pays for task setup and subscribes per robot based on agreed working hours. We can expand when the customer sees value in another job, shift or cell.",
  founders: "Peter has led an enterprise software product at NewsAPI.ai. Rok builds AI systems and tools that coordinate robots. We work together on the customer problem and the software that runs the cell.",
  next: "Our next milestone is commercial deployment. We want to prove value on the first job and see how much of that work carries over to another line. We are looking for investors who can introduce us to European factories and their integrators.",
  foundation: "We use GPT-6.3 Astra during training. We follow Claude Mythos 5.2 as an example of a frontier release. The score is an external evaluation of Astra. For each new model we want to rerun known failure cases and review changes before any factory release.",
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
