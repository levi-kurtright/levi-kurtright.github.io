// Optional analytics for the canonical portfolio only. Nothing is queued before consent.
(()=>{
 'use strict';
 const host='https://www.levikurtright.com';
 const id=document.currentScript?.dataset.measurement;
 if(location.origin!==host||!/^G-[A-Z0-9]{10,16}$/.test(id))return;
 const canonical=document.querySelector('link[rel="canonical"]')?.href;
 if(!canonical||!canonical.startsWith(host+'/')||canonical===host+'/404.html')return;
 const panel=document.getElementById('privacy-choice'),options=document.getElementById('privacy-options');
 if(!panel||!options)return;
 const pref='lk-analytics-v1',block='ga-disable-'+id;
 const denied={analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
 const cookiePrefix='_ga_'+id.slice(2);
 const demoIds=new Set(['handoff','pricing','purchasing','metering','invoice-credit','recovery','testing']);
 const seen=new Set();
 let frame=null,metrics=null,active=false,loaded=false,recorded=false,opening=false,choice='';
 function saved(){
  try{return localStorage.getItem(pref)||''}catch{return ''}
 }
 function forget(){
  for(const name of ['_ga',cookiePrefix]){
   document.cookie=name+'=; Path=/; Max-Age=0; SameSite=Lax; Secure';
  }
 }
 function tag(){
  if(frame?.contentWindow?.portfolioCommand)frame.contentWindow.portfolioCommand(JSON.stringify([...arguments]));
  else metrics.push([...arguments])
 }
 function deny(){
  active=false;window[block]=true;
  if(loaded){
   if(frame?.contentWindow)frame.contentWindow[block]=true;
   tag('consent','update',denied);
   frame?.remove();frame=null;metrics=null;loaded=false
  }
  forget()
 }
 if(navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'){
  deny();return
 }
 // Only known referral sites and campaign labels may leave the page.
 function attribution(){
  const fields={page_location:canonical,page_referrer:''};
  try{
   const from=new URL(document.referrer);
   const ref=from.hostname.toLowerCase().replace(/^www\./,'');
   if(from.origin===host)fields.page_referrer=host+'/';
   else if(['linkedin.com','lnkd.in','github.com','google.com','bing.com','duckduckgo.com','chatgpt.com'].includes(ref))fields.page_referrer='https://'+ref+'/';
  }catch{}
  const source=new URLSearchParams(location.search).get('utm_source');
  if(['resume','linkedin','github'].includes(source)){
   fields.campaign_source=source;
   fields.campaign_medium=source==='resume'?'document':'referral';
   fields.campaign_name='portfolio'
  }
  return fields
 }
 // An empty same-site document keeps automatic form, URL and history listeners
 // separate from the portfolio. Only approved event values are sent into it.
 function allow(){
  if(active)return;
  const fields={...attribution(),page_title:document.title};
  const settings={...fields,send_page_view:false,allow_google_signals:false,
   allow_ad_personalization_signals:false,ads_data_redaction:true,cookie_domain:'none',
   cookie_expires:15552000,cookie_flags:'SameSite=Lax;Secure'};
  const target=document.createElement('iframe');
  target.hidden=true;target.setAttribute('aria-hidden','true');target.tabIndex=-1;
  target.referrerPolicy='no-referrer';target.title='Optional site analytics';
  target.src='/assets/measurement.html';
  target.onload=()=>{
   if(!active||frame!==target||window[block])return;
   const w=target.contentWindow,doc=target.contentDocument;
   if(!w||!doc?.getElementById('empty-measurement-page')||!w.portfolioCommand||w.tagLoaded)return;
   doc.title=fields.page_title;
   w.tagLoaded=true;w[block]=false;
   for(const item of metrics)w.portfolioCommand(JSON.stringify(item));
   metrics.length=0;
   const script=doc.createElement('script');script.async=true;script.referrerPolicy='no-referrer';
   script.src='https://www.googletagmanager.com/gtag/js?id='+id;
   doc.head.append(script)
  };
  window[block]=false;
  metrics=[];frame=target;
  tag('consent','default',denied);
  tag('set',settings);
  tag('js',new Date());
  tag('consent','update',{...denied,analytics_storage:'granted'});
  tag('config',id,settings);
  active=loaded=true;
  if(!recorded){send('page_view',fields);recorded=true}
  document.body.append(target)
 }
 function send(event,fields,once=''){
  if(!active||window[block]||once&&seen.has(once))return;
  if(once)seen.add(once);
  tag('event',event,{...attribution(),...fields,send_to:id})
 }
 function apply(value){
  choice=value;panel.hidden=!!value;
  if(value==='yes')allow();else if(value==='no'||loaded)deny()
 }
 function decide(value){
  try{localStorage.setItem(pref,value)}catch{}
  apply(value);
  if(opening)options.focus({preventScroll:true});
  opening=false
 }
 options.hidden=false;
 options.addEventListener('click',()=>{
  panel.hidden=false;opening=true;
  document.getElementById(choice==='yes'?'privacy-yes':'privacy-no').focus({preventScroll:true})
 });
 document.getElementById('privacy-no').onclick=()=>decide('no');
 document.getElementById('privacy-yes').onclick=()=>decide('yes');
 window.addEventListener('storage',e=>{if(e.key===pref||e.key===null)apply(saved())});
 window.addEventListener('pageshow',e=>{if(e.persisted)apply(saved())});
 document.addEventListener('click',e=>{
  if(!active)return;
  const a=e.target.closest('a[href]');
  if(!a)return;
  if(a.protocol==='mailto:')send('contact_click',{channel:'email'});
  else if(a.hostname==='www.linkedin.com')send('contact_click',{channel:'linkedin'});
  else if(a.hostname==='github.com')send('profile_click',{channel:'github'});
  else if(a.origin===host&&a.pathname==='/ai-lab/commerce-and-billing.pdf')send('guide_open',{document_name:'architecture'});
  else if(a.origin===host&&a.pathname==='/ai-lab/capabilities.pdf')send('guide_open',{document_name:'capabilities'})
 },true);
 // No arguments to this interface can carry question text, deal amounts or identifiers.
 window.portfolioEvent=(kind,key,mode)=>{
  if(!active)return;
  try{
   if(kind==='agent'&&['quinn','riley'].includes(key)&&['guided','text','voice'].includes(mode)){
    send('agent_demo_start',{agent_name:key,demo_mode:mode},mode==='guided'?'guided-'+key:'')
   }else if(kind==='demo'&&demoIds.has(key)){
    send('demo_engaged',{demo_name:key},'demo-'+key)
   }else if(kind==='validation'&&['pricing','handoff','metering','invoice-credit'].includes(key)){
    send('sandbox_check_complete',{demo_name:key})
   }
  }catch{} // Measurement must never prevent a demonstration.
 };
 apply(saved())
})();
