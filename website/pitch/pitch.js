const speakerNotes = {
  vision: 'Yugo turns frontier model improvements into tested programs for existing robots. We aim to earn a training fee for each connected robot and a recurring subscription based on working hours. The customer controls updates and runs approved skills on premises.',
  problem: 'Ask how the team handles changeovers today. In this example a wider housing affects both robots. A tooling change may still be necessary, even if the controller interface stays the same.',
  performance: 'Yugo compared robot motion time with a VLA baseline on one simulated task. Taking the baseline as 100%, dividing by 4.3 gives 23.3% after rounding. Waiting for parts, machine time and inspection can all limit output. The animation illustrates the task sequence and does not reproduce the benchmark.',
  approach: 'Ask which data must stay within the plant. Production policy generation, processing, review, execution and logging take place on the factory network. Robot motion does not depend on an internet connection.',
  foundation: 'We use Astra in training. Mythos 5.2 is an example of a frontier release we follow. Access is restricted. We build controller integrations and task tests so customers can adopt new capabilities after validation without relying on live model inference.',
  product: 'Follow the highlighted lines as the first arm retracts and the second moves into position. Pause or rotate the simulation for discussion. This illustrative Python example assumes the cell interfaces are already configured. In production, engineers test each program and operators approve it before release.',
  beachhead: 'Ask which task repeats most frequently and where operators intervene. Pick a measurable result such as a complete kit, correct placement or a seated blank. Agree on the response to an exception.',
  model: 'This example assumes €48,000 of annual process costs can be avoided. Confirm the baseline and ongoing cell costs with the customer. Additional output is excluded. The implied installation cost is not a quote.',
  revenue: 'Illustrative assumptions only. Begin with zero robots. Add 20, 80 and 200 at midyear with no cancellations. Average active robots are 10, 60 and 200. At €400 monthly that yields €48K, €288K and €960K of subscription revenue. New training fees add €40K, €160K and €400K. Cumulative gross revenue is €1,896,000. At 300 active robots the annualized subscription run rate is €1.44M at assumed usage. Validate conversion, working hours, retention and integration costs before forecasting profit.',
  advantage: 'A client can keep existing robotic arms, including equipment from different brands. Yugo integrates through each controller interface. Reuse tested skills where compatible, then validate the tooling and task on each installation. Execution stays on premises.',
  milestones: 'Agree on who owns the baseline, the tests and the release decision. Compare the entire cycle under comparable conditions, including faults and recovery. Confirm acceptance on the customer’s equipment.',
  founders: 'Peter brings product experience from Bloomberg Media and NewsAPI.ai. Rok builds AI systems and open-source tools for coordinating robots.',
  next: 'For a deployment discussion, ask for the robot model, tooling, production task and target cycle time. For an investment conversation, discuss how a first installation can expand to additional jobs, operating hours and robots. Contact Yugo at contact@yugorobotics.com.',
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
  document.body.classList.toggle('deck-dark', active.classList.contains('tech-hero'));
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
