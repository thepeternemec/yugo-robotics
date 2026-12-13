(() => {
  const header = document.querySelector('.site-header');
  const menu = header.querySelector('.menu-toggle');
  const nav = header.querySelector('#main-nav');
  const mobile = matchMedia('(max-width: 940px)');
  const route = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  nav.querySelectorAll('a[href]').forEach(link => {
    if (new URL(link.href).pathname === route) link.setAttribute('aria-current', 'page');
  });
  const closeMenu = () => {
    menu.setAttribute('aria-expanded', 'false');
    nav.classList.remove('open');
  };
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    menu.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('open', open);
  });
  document.addEventListener('click', event => {
    if (!header.contains(event.target) || event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      closeMenu();
      menu.focus();
    }
  });
  mobile.addEventListener('change', closeMenu);
  const pin = () => header.classList.toggle('pinned', window.scrollY > 40);
  window.addEventListener('scroll', pin, { passive: true });
  pin();
  // Repeat capability links for a continuous narrow-screen track.
  document.querySelectorAll('.cx-logo-cloud-row').forEach((row) => {
    const clone = row.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    clone.querySelectorAll('a').forEach((link) => (link.tabIndex = -1));
    row.after(clone);
  });
})();



(() => {
 const dialog = document.querySelector('#brief-dialog');
 if (!dialog) return;
 const tabs = [...dialog.querySelectorAll('[role="tab"]')];
 function select(tab) {
  tabs.forEach(t => { const selected=t===tab; t.setAttribute('aria-selected',String(selected));t.tabIndex=selected?0:-1;document.getElementById(t.getAttribute('aria-controls')).hidden=!selected; });
  dialog.setAttribute('aria-labelledby',tab.id);
 }
 function open(deployment) { select(tabs[deployment?1:0]);dialog.showModal();document.body.classList.add('modal-open'); }
 document.querySelectorAll('[data-open-brief]').forEach(b=>b.addEventListener('click',()=>open(true)));
 document.querySelectorAll('[data-open-contact]').forEach(b=>b.addEventListener('click',()=>open(false)));
 tabs.forEach((tab,i)=>{tab.addEventListener('click',()=>select(tab));tab.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?1:1-i;select(tabs[next]);tabs[next].focus();});});
 dialog.querySelector('.close-dialog').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>document.body.classList.remove('modal-open'));
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
 dialog.querySelectorAll('form').forEach(form=>{
  let requestId;
  form.addEventListener('input',()=>{ requestId=null; });
  form.addEventListener('submit',async e=>{
   e.preventDefault();
   const button=form.querySelector('[type="submit"]'), status=form.querySelector('.form-status');
   if(button.disabled)return;
   button.disabled=true; form.setAttribute('aria-busy','true');status.textContent='Sending…';
   requestId ||= crypto.randomUUID();
   try {
    const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),kind:form.dataset.inquiry,requestId}),signal:AbortSignal.timeout(18000)});
    const result=await response.json();
    if(!response.ok||!result.ok)throw Error(result.error||'Your message could not be sent. Please try again or email contact@yugorobotics.com.');
    status.textContent='Thank you. Your message has been sent to Yugo Robotics.';form.reset();requestId=null;
   } catch(error) { status.textContent=error.name==='TimeoutError'?'Sending timed out. Please try again.':error.message==='Failed to fetch'?'Connection failed. Please try again or email contact@yugorobotics.com.':error.message; }
   finally { button.disabled=false;form.removeAttribute('aria-busy'); }
  });
 });
})();
