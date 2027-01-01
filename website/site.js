(() => {
  const header = document.querySelector('.site-header');
  if (!header) return; // The investor deck only uses the shared inquiry dialog.
  const menu = header.querySelector('.menu-toggle');
  const nav = header.querySelector('#main-nav');
  const mobile = matchMedia('(max-width: 940px)');
  const route = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  // Keep bookmarked demonstrations useful after consolidating them on Technology.
  function followBookmark() {
    const id = location.hash.slice(1);
    if (!id || document.getElementById(id)) return;
    if (id === 'skill-grid' || id === 'planner') {
      location.replace('/technology#' + id);
      return;
    }
    if (route !== '/') return;
    const target = new Map([
      ['platform', '/technology#runtime'], ['cell', '/technology#software'],
      ['origin', '/technology#rollout'], ['technology', '/technology#pipeline'],
      ['performance', '/benchmarks'], ['questions', '/technology#faq'],
      ['applications', '#teach'], ['pilot', '#planner']
    ]).get(id);
    if (target) location.replace(target);
  }
  followBookmark();
  window.addEventListener('hashchange', followBookmark);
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
    if (!header.contains(event.target) || event.target.closest('a,[data-open-contact],[data-open-brief]')) closeMenu();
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
})();



(() => {
 const dialog = document.querySelector('#brief-dialog');
 if (!dialog) return;
 const tabs = [...dialog.querySelectorAll('[role="tab"]')];
 let opener;
 function select(tab) {
  for (const item of tabs) {
   const selected = item === tab;
   item.setAttribute('aria-selected', String(selected));
   item.tabIndex = selected ? 0 : -1;
   document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
  }
  dialog.setAttribute('aria-labelledby', tab.id);
  const panel = document.getElementById(tab.getAttribute('aria-controls'));
  dialog.dispatchEvent(new CustomEvent('inquiry:select', {detail: {opener, form: panel.querySelector('form')}}));
  dialog.scrollTop = 0;
  if (dialog.open) tab.focus({preventScroll:true});
 }

 document.querySelectorAll('[data-open-brief],[data-open-contact]').forEach(button => {
  button.addEventListener('click', () => {
   const tab = tabs[button.hasAttribute('data-open-brief') ? 1 : 0];
   opener = button.closest('#main-nav.open') ? document.querySelector('.menu-toggle') : button;
   select(tab);
   dialog.showModal();
   tab.focus({preventScroll:true});
   document.body.classList.add('modal-open');
  });
 });
 tabs.forEach((tab, i) => {
  tab.addEventListener('click', () => select(tab));
  tab.addEventListener('keydown', event => {
   const keys = {ArrowLeft:1-i, ArrowRight:1-i, Home:0, End:1};
   if (!Object.hasOwn(keys, event.key)) return;
   event.preventDefault();
   select(tabs[keys[event.key]]);
  });
 });
 dialog.querySelector('.close-dialog').addEventListener('click', () => dialog.close());
 dialog.addEventListener('close', () => {
  document.body.classList.remove('modal-open');
  opener?.focus({preventScroll:true});
 });
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
 const labels={name:'Name',email:'Reply email',organization:'Company',robots:'Robot count',setup:'Robot and tooling',location:'Location',timeline:'Timeline',hours:'Working hours per robot',task:'Task',success:'Success criteria',changeoverCost:'Cost per changeover',savingsEstimate:'Changeover estimate',downtime:'Downtime per changeover',message:'Message'};
 function emailDraft(data,kind){
  const lines=Object.entries(labels).filter(([key])=>data[key]&&String(data[key]).trim()).map(([key,label])=>label+': '+String(data[key]).trim());
  const subject=kind==='deployment'?'Yugo deployment request':'Yugo contact inquiry';
  const body=['A '+(kind==='deployment'?'deployment request':'contact inquiry')+' from yugorobotics.com','',...lines].join('\n');
  return 'mailto:contact@yugorobotics.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 }
 dialog.querySelectorAll('form').forEach(form=>{
  let requestId;
  const status = form.querySelector('.form-status');
  form.addEventListener('input', () => {
   requestId = null;
   if (!form.hasAttribute('aria-busy')) status.textContent = '';
  });
  form.addEventListener('submit',async e=>{
   e.preventDefault();
   const button=form.querySelector('[type="submit"]');
   if(button.disabled)return;
   const data=Object.fromEntries(new FormData(form));
   button.disabled=true; form.setAttribute('aria-busy','true');status.textContent='Sending…';
   requestId ||= crypto.randomUUID();
   try {
    const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,kind:form.dataset.inquiry,requestId}),signal:AbortSignal.timeout(18000)});
    let result=null;
    try{result=await response.json();}catch{}
    if(!response.ok||!result?.ok){const error=Error(result?.error||'Your message could not be sent. Please try again or email contact@yugorobotics.com.');error.status=response.status;throw error;}
    status.textContent='Thank you. Your message has been sent to Yugo Robotics.';form.reset();requestId=null;
   } catch(error) {
    const fallback=error.name==='TimeoutError'||error.name==='TypeError'||!error.status||error.status>=500;
    if(fallback){
     const mailto=emailDraft(data,form.dataset.inquiry);
     status.textContent='Opening your email app with the message addressed to contact@yugorobotics.com. ';
     const link=document.createElement('a');link.href=mailto;link.textContent='Open the email draft';status.append(link);
     window.location.href=mailto;
    } else {
     status.textContent=error.message;
    }
   }
   finally {
    button.disabled = false;
    form.removeAttribute('aria-busy');
    if (dialog.open && status.offsetHeight) status.scrollIntoView({block:'nearest'});
   }
  });
 });
})();
