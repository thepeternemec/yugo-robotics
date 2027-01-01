const { createHash } = require('node:crypto');
module.exports = async function handler(req, res) {
 res.setHeader('Cache-Control', 'no-store');
 const fail=(status,error)=>res.status(status).json({ok:false,error});
 if(req.method!=='POST'){res.setHeader('Allow','POST');return fail(405,'Use POST.');}
 if(!String(req.headers['content-type']||'').includes('application/json'))return fail(415,'Use JSON.');
 if(req.headers['sec-fetch-site']==='cross-site')return fail(403,'Please submit from the Yugo website.');
 let d;
 try { d=typeof req.body==='string'?JSON.parse(req.body):req.body; }catch{return fail(400,'Invalid form.');}
 if(!d||typeof d!=='object'||Array.isArray(d))return fail(400,'Invalid form.');
 if(JSON.stringify(d).length>14000)return fail(413,'Your message is too long.');
 if(d.website)return res.status(200).json({ok:true});
 const required=['name','email',...(d.kind==='deployment'?['organization','robots','setup','location','timeline','hours','task','success']:['message'])];
 if(!['contact','deployment'].includes(d.kind)||required.some(k=>!String(d[k]||'').trim()))return fail(400,'Please complete all required fields.');
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)||/[\r\n]/.test(d.email)||d.email.length>254)return fail(400,'Enter a valid email address.');
 const limits={name:120,organization:180,setup:500,location:180,timeline:80,hours:180,task:4000,message:4000,changeoverCost:120,savingsEstimate:500,downtime:120,success:2000,robots:6};
 if(Object.entries(limits).some(([k,n])=>d[k]!=null&&(typeof d[k]!=='string'||d[k].length>n)))return fail(400,'Please shorten the form fields.');
 if(d.kind==='deployment'&&(!/^\d+$/.test(d.robots)||Number(d.robots)<1||Number(d.robots)>100000))return fail(400,'Enter a valid robot count.');
 if(!/^[a-f0-9-]{36}$/i.test(d.requestId||''))return fail(400,'Please reload and try again.');
 if(!process.env.RESEND_API_KEY||!process.env.CONTACT_FROM_EMAIL)return fail(503,'Online sending is temporarily unavailable. Please email contact@yugorobotics.com.');
 const fields={name:'Name',email:'Reply email',organization:'Company',robots:'Robot count',setup:'Robot and tooling',location:'Location',timeline:'Timeline',hours:'Working hours per robot',task:'Task',success:'Success criteria',changeoverCost:'Cost per changeover',savingsEstimate:'Changeover estimate',downtime:'Downtime per changeover',message:'Message'};
 const text=Object.entries(fields).filter(([k])=>d[k]?.trim()).map(([k,label])=>label+'\n'+d[k].trim()).join('\n\n');
 try {
  const response=await fetch('https://api.resend.com/emails',{
   method:'POST',headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':createHash('sha256').update(d.requestId+JSON.stringify(d)).digest('hex')},
   body:JSON.stringify({from:process.env.CONTACT_FROM_EMAIL,to:['contact@yugorobotics.com'],reply_to:d.email,subject:'Yugo '+(d.kind==='deployment'?'deployment request':'contact inquiry'),text}),
   signal:AbortSignal.timeout(12000)
  });
  const result=await response.json();
  if(!response.ok||!result.id)throw Error('Delivery rejected');
  return res.status(200).json({ok:true});
 }catch {return fail(502,'Your message could not be sent. Please retry or email contact@yugorobotics.com.');}
};
