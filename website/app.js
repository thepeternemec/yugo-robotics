const menu = document.querySelector('.menu-toggle');
menu?.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); document.querySelector('#main-nav').classList.toggle('open', open); menu.querySelector('span').textContent = open ? '−' : '+'; });
document.querySelectorAll('#main-nav a').forEach(a => a.addEventListener('click', () => { menu.setAttribute('aria-expanded','false'); document.querySelector('#main-nav').classList.remove('open'); menu.querySelector('span').textContent='+'; }));
const workflow = {
 task: {title:'TASK INSTRUCTION',html:`<div class="instruction">“Place the component in the fixture.”</div><div class="review-list"><div class="review-row">Parts and fixtures<span>From the cell</span></div><div class="review-row">Completion condition<span>Operator-defined</span></div><div class="review-row">Network boundary<span>On premises</span></div></div>`},
 policy: {title:'ON-PREMISES POLICY',html:`<pre class="code-block"><span class="code-muted"># Illustrative policy · constrained skill API</span>
part = scene.find(<span class="code-green">"component"</span>)
fixture = scene.find(<span class="code-green">"fixture"</span>)
skills.pick(part)
skills.place(fixture.slot(<span class="code-blue">1</span>))
skills.verify_placement(part, fixture)</pre>`},
 review: {title:'REVIEW & VALIDATION',html:`<div class="instruction">An explicit review point before the robot moves.</div><div class="review-list"><div class="review-row">Skill API &amp; policy checks<span>Static review</span></div><div class="review-row">Motion &amp; cell constraints<span>Simulation</span></div><div class="review-row">Task completion &amp; recovery<span>Hardware test</span></div><div class="review-row">Release the approved policy<span>Operator approval</span></div></div>`},
 execute: {title:'LOCAL EXECUTION',html:`<div class="runtime-visual"><svg viewBox="0 0 80 80" aria-hidden="true"><rect x="12" y="12" width="56" height="56"/><rect x="24" y="24" width="32" height="32"/><path d="M20 6v6m20-6v6m20-6v6M20 68v6m20-6v6m20-6v6M6 20h6m-6 20h6m-6 20h6m56-40h6m-6 20h6m-6 20h6"/></svg><div><strong>Entirely on premises.</strong><small>Local generation, processing, and execution</small></div></div><div class="review-list"><div class="review-row">Policy generation &amp; processing<span>On premises</span></div><div class="review-row">Execution environment<span>On premises</span></div><div class="review-row">Cloud processing &amp; data transfer<span>None</span></div></div>`},
 verify: {title:'COMPLETION CHECK',html:`<div class="instruction">The task has a measurable finish line.</div><div class="review-list"><div class="review-row">Part selected<span>Verified</span></div><div class="review-row">Placement in fixture<span>Verified</span></div><div class="review-row">Completion condition<span>Met</span></div><div class="review-row">Illustrative state<span>Concept</span></div></div>`},
 log: {title:'LOCAL RECORD',html:`<div class="instruction">What ran, in order.</div><div class="review-list"><div class="review-row">task.received<span>09:41:02</span></div><div class="review-row">policy.generated<span>09:41:03</span></div><div class="review-row">operator.approved<span>09:41:18</span></div><div class="review-row">skill.pick<span>09:41:20</span></div><div class="review-row">skill.place<span>09:41:24</span></div><div class="review-row">verify.placement<span>09:41:26</span></div></div>`}
};
function setStep(step,focus=false){const data=workflow[step]; if(!data)return;document.querySelector('#panel-stage').textContent=data.title;document.querySelector('#workflow-content').innerHTML=data.html;document.querySelector('#workflow-panel').setAttribute('aria-labelledby','tab-'+step);document.querySelectorAll('[data-step]').forEach(t=>{const selected=t.dataset.step===step;t.setAttribute('aria-selected',String(selected));t.tabIndex=selected?0:-1;t.querySelector('.tab-plus').textContent=selected?'−':'+';if(selected&&focus)t.focus();});}
document.querySelectorAll('[data-step]').forEach((t,index,tabs)=>{t.addEventListener('click',()=>setStep(t.dataset.step));t.addEventListener('keydown',e=>{let i=index;if(e.key==='ArrowDown'||e.key==='ArrowRight')i=(index+1)%tabs.length;else if(e.key==='ArrowUp'||e.key==='ArrowLeft')i=(index+tabs.length-1)%tabs.length;else if(e.key==='Home')i=0;else if(e.key==='End')i=tabs.length-1;else return;e.preventDefault();setStep(tabs[i].dataset.step,true);});});
if(document.querySelector('#workflow-content'))setStep('task');
const dialog=document.querySelector('#brief-dialog');
document.querySelectorAll('[data-open-brief]').forEach(b=>b.addEventListener('click',()=>{dialog.showModal();document.body.classList.add('modal-open');}));
document.querySelector('.close-dialog')?.addEventListener('click',()=>dialog.close());dialog?.addEventListener('close',()=>document.body.classList.remove('modal-open'));dialog?.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
document.querySelector('#brief-form')?.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(e.target);const content=`YUGO ROBOTICS — PILOT BRIEF\nPrepared ${new Date().toISOString().slice(0,10)}\n\nORGANIZATION\n${d.get('organization').trim()}\n\nTASK\n${d.get('task').trim()}\n\nCELL SETUP\n${d.get('setup').trim()}\n\nSUCCESS CRITERIA\n${d.get('success').trim()}\n\nDISCUSSION POINTS\n- Robot and tooling compatibility\n- Data flow and on-premises requirements\n- Safety assessment and operator approval\n- Cycle time, task quality, and recovery tests\n\nPrepared locally. This brief has not been submitted to Yugo.\n`;const url=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='yugo-pilot-brief.txt';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);e.target.querySelector('.form-status').textContent='Your brief is ready. Keep it for your team’s pilot discussion.';});

// Keep section navigation in step with the reader's position.
const sectionLinks = [...document.querySelectorAll('#main-nav a[href^="#"]')];
const navSections = sectionLinks.map(link => document.querySelector(link.hash)).filter(Boolean);
if ('IntersectionObserver' in window) {
  const visibleSections = new Set();
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.isIntersecting ? visibleSections.add(entry.target) : visibleSections.delete(entry.target));
    const active = navSections.find(section => visibleSections.has(section));
    sectionLinks.forEach(link => {
      if (active && link.hash === '#' + active.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }, { rootMargin: '-15% 0px -35% 0px', threshold: 0 });
  navSections.forEach(section => observer.observe(section));
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
    menu.setAttribute('aria-expanded', 'false');
    document.querySelector('#main-nav').classList.remove('open');
    menu.querySelector('span').textContent = '+';
    menu.focus();
  }
});

/* Header quick-search menu. */
(() => {
  const button = document.querySelector('.cx-search-toggle');
  const menu = document.querySelector('#cx-search-menu');
  if (!button || !menu) return;
  const close = () => { menu.hidden = true; button.setAttribute('aria-expanded', 'false'); };
  button.addEventListener('click', event => {
    event.stopPropagation();
    menu.hidden = !menu.hidden;
    button.setAttribute('aria-expanded', String(!menu.hidden));
  });
  document.addEventListener('click', event => {
    if (!menu.hidden && !menu.contains(event.target) && event.target !== button) close();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) close(); });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', close));
})();
