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
  dialog.scrollTop = 0;
 }
 function open(deployment) { select(tabs[deployment?1:0]);dialog.showModal();document.body.classList.add('modal-open'); }
 document.querySelectorAll('[data-open-brief]').forEach(b=>b.addEventListener('click',()=>open(true)));
 document.querySelectorAll('[data-open-contact]').forEach(b=>b.addEventListener('click',()=>open(false)));
 tabs.forEach((tab,i)=>{tab.addEventListener('click',()=>select(tab));tab.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?1:1-i;select(tabs[next]);tabs[next].focus();});});
 dialog.querySelector('.close-dialog').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>document.body.classList.remove('modal-open'));
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
 const labels={name:'Name',email:'Reply email',organization:'Company',robots:'Robot count',setup:'Robot and tooling',location:'Location',timeline:'Timeline',hours:'Working hours per robot',task:'Task',success:'Success criteria',message:'Message'};
 function emailDraft(data,kind){
  const lines=Object.entries(labels).filter(([key])=>data[key]&&String(data[key]).trim()).map(([key,label])=>label+': '+String(data[key]).trim());
  const subject=kind==='deployment'?'Yugo deployment request':'Yugo contact inquiry';
  const body=['A '+(kind==='deployment'?'deployment request':'contact inquiry')+' from yugorobotics.com','',...lines].join('\n');
  return 'mailto:contact@yugorobotics.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
 }
 dialog.querySelectorAll('form').forEach(form=>{
  let requestId;
  form.addEventListener('input',()=>{ requestId=null; });
  form.addEventListener('submit',async e=>{
   e.preventDefault();
   const button=form.querySelector('[type="submit"]'), status=form.querySelector('.form-status');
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
   finally { button.disabled=false;form.removeAttribute('aria-busy'); }
  });
 });
})();
