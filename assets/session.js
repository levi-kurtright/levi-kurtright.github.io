(()=>{
'use strict';
const $=id=>document.getElementById(id),room=$('live-room'),notice=$('progress'),begin=$('start-live'),stop=$('stop-live'),form=$('send-live'),q=$('live-question'),lines=$('live-lines');
const origin='https://www.levikurtright.com',api='https://levi-agent-demos.pages.dev';
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const activeAgent=()=>document.querySelector('[data-agent][aria-pressed=true]').dataset.agent;
const price=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const failure='Live access is unavailable right now. Continue in guided chat.';
let session,checks,checkNumber=0;
const current=s=>session===s&&!s.done;
// Turnstile loads asynchronously. Its explicit onload hook signals render readiness.
function checkScript(){
 if(typeof window.turnstile?.render==='function')return Promise.resolve();
 if(checks)return checks;
 const script=document.createElement('script');
 const callback='lkTurnstileLoaded'+(++checkNumber);
 const pending=new Promise((resolve,reject)=>{
  let done=false;
  function settle(ok){
   if(done)return;
   done=true;clearTimeout(timer);
   delete window[callback];script.onerror=null;
   if(ok)resolve();
   else{script.remove();reject(Error('Verification script unavailable'))}
  }
  const timer=setTimeout(()=>settle(false),12000);
  window[callback]=()=>settle(typeof window.turnstile?.render==='function');
  script.async=true;
  script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload='+callback;
  script.onerror=()=>settle(false);
  document.head.append(script)
 });
 checks=pending;
 pending.catch(()=>{if(checks===pending)checks=null});
 return pending
}
const cases={
 "quinn": {
  "office": {
   "title": "Furnish a new office",
   "brief": "Your team needs 12 sit-stand desks and 12 ergonomic chairs. Price the order, add installation and negotiate.",
   "steps": [
    "I need 12 sit-stand desks and 12 ergonomic chairs. What volume discount do I get?",
    "Add delivery and installation for all 12 desks. What’s the new total?",
    "Can you take an extra 10% off? Who would need to approve that?"
   ],
   "expect": "Listen for the volume tier, installation cost and the difference between an estimate and approval."
  },
  "budget": {
   "title": "Meet a $25,000 budget",
   "brief": "You need at least 49 sit-stand desks. Find out whether buying one more can lower the total.",
   "steps": [
    "I have $25,000 for 49 sit-stand desks. Am I over budget?",
    "Compare 49 with 50 desks. Why does the total change?",
    "If I choose 50, how much budget is left?"
   ],
   "expect": "Listen for the price break at 50 and the exact amount left in your budget."
  },
  "tradeoff": {
   "title": "Compare two desk options",
   "brief": "You have $12,000 for 20 desks. Compare sit-stand and standard desks, then check whether chairs fit.",
   "steps": [
    "Can I get 20 sit-stand desks for $12,000?",
    "Compare that with 20 standard desks. How much would I save?",
    "Add an ergonomic chair to each standard desk. Are we still under budget?"
   ],
   "expect": "Check that Quinn keeps the quantity fixed and reprices the whole order."
  }
 },
 "riley": {
  "invoice": {
   "title": "Investigate a higher invoice",
   "brief": "The bill for 50 desks came in above the accepted quote. Trace the difference before you pay.",
   "steps": [
    "Why is my sample invoice higher than my quote?",
    "Was the difference in the discount, tax or delivery?",
    "How much should I dispute, and what should I ask billing to review?"
   ],
   "expect": "Listen for a comparison of both totals and the exact cause of the discrepancy."
  },
  "credit": {
   "title": "Check a damage credit",
   "brief": "An item arrived damaged. Check a prior credit and preview what a new request would do to your balance.",
   "steps": [
    "Has a $25 credit already been applied on this damage claim?",
    "What would my balance be with a new $30 credit?",
    "Could I request $90 instead? Why or why not?"
   ],
   "expect": "Listen for the duplicate check, a hypothetical balance and the reason a larger request stops."
  },
  "print": {
   "title": "Choose a print plan",
   "brief": "Your office prints 9,466 pages a month. Compare both plans, then see what happens in a busy month.",
   "steps": [
    "Which plan costs less at 9,466 pages a month?",
    "What if we print 20,000 pages next month?",
    "At 20,000 pages, how much would the cheaper plan save?"
   ],
   "expect": "Listen for how overage charges change the recommendation as usage grows."
  },
  "usage": {
   "title": "Explain an AI usage bill",
   "brief": "Your team used 20 million input tokens and 5 million output tokens. Check how the monthly minimum affects the bill.",
   "steps": [
    "Estimate my bill for 20 million input and 5 million output tokens.",
    "How does the monthly minimum affect the total?",
    "What if usage rises to 30 million input and 10 million output tokens?"
   ],
   "expect": "Listen for a clear distinction between usage charges and the minimum commitment."
  }
 }
};
const prompts=node('section',''),hint=node('h3',''),choices=node('div','');
prompts.id='live-prompts';hint.id='prompt-title';
prompts.setAttribute('aria-labelledby',hint.id);
prompts.append(hint,choices);$('proof').before(prompts);
const composer=node('label',''),draft=node('textarea',''),count=node('small','');
composer.id='draft-box';draft.id='first-question';draft.maxLength=240;draft.rows=2;
draft.placeholder='Type your own question or choose an example above…';
draft.setAttribute('aria-label','Your first question');
composer.append(node('span','Your question'),count,draft);composer.hidden=true;
prompts.after(composer);
const selector=node('section',''),back=node('button','Change scenario'),guide=node('p','');
selector.id='live-cases';back.id='switch-case';back.type='button';guide.id='listen-for';
$('opening').after(selector,back);
prompts.after(guide);
function pickCase(s){
 if(!current(s)||s.started)return;
 const previous=s.scenario;
 s.scenario=null;s.draft='';draft.value='';choices.replaceChildren();
 $('opening').textContent='Choose a scenario. You’ll get three sample questions, or you can ask your own.'+(s.key==='quinn'?' Ask for an estimate. After the session, you can request a copy by email.':'');
 composer.hidden=prompts.hidden=begin.hidden=back.hidden=guide.hidden=true;
 selector.hidden=false;selector.replaceChildren();
 for(const [key,example] of Object.entries(cases[s.key])){
  const option=node('button','');
  option.type='button';option.dataset.scenario=key;
  option.append(node('strong',example.title),node('span',example.brief));
  option.onclick=()=>{
   if(!current(s)||s.started)return;
   s.scenario=key;s.draft=s.drafts[key]||'';
   selector.hidden=true;back.hidden=false;
   $('opening').replaceChildren(node('strong',example.title),node('span',example.brief));
   guide.textContent=example.expect+(s.key==='quinn'?' For a copy, choose End session after pricing. Enter your email only in the form that follows.':'');guide.hidden=false;
   suggest(s);begin.hidden=false;begin.disabled=!s.site;
   notice.textContent=s.site?readyCopy(s):'Checking availability…';
   room.scrollTop=0;back.focus({preventScroll:true})
  };
  selector.append(option)
 }
 if(s.site)notice.textContent=readyCopy(s);
 room.scrollTop=0;
 if(previous)selector.querySelector('[data-scenario="'+previous+'"]')?.focus({preventScroll:true})
}
function readyCopy(s){
 if(!s.scenario)return 'Explore the scenarios before starting the timer.';
 return s.voice?'Speak one step at a time after connecting.':'Draft without a timer. Connect, then press Send.'
}
back.onclick=()=>{
 const s=session;
 if(!s||s.started||s.done)return;
 if(!s.voice)s.drafts[s.scenario]=draft.value;
 pickCase(s)
};

function markSelection(value){
 for(const b of choices.querySelectorAll('button'))b.setAttribute('aria-pressed',String(value===b.textContent))
}
draft.oninput=()=>{
 if(!session||session.started||session.done)return;
 session.draft=draft.value;count.textContent=draft.value.length+' / 240';
 markSelection(draft.value)
};
q.oninput=()=>markSelection(q.value);
function suggest(s){
 const voice=s.voice,example=cases[s.key][s.scenario];
 prompts.hidden=false;
 hint.textContent=s.ready?example.title:(voice?'Say one at a time':'Choose a question or write your own');
 choices.replaceChildren();
 for(const prompt of example.steps){
  const choice=node(voice?'p':'button',prompt);
  if(!voice){
   choice.type='button';choice.setAttribute('aria-pressed',String(s.draft===prompt));
   choice.onclick=()=>{
    if(!current(s)||s.started&&!s.ready||!s.left)return;
    const field=s.ready?q:draft;
    if(field.value.trim()&&!example.steps.includes(field.value)){
     field.focus();notice.textContent='Clear your draft to choose an example.';return
    }
    s.draft=field.value===prompt?'':prompt;field.value=s.draft;markSelection(s.draft);
    count.textContent=field.value.length+' / 240';
    if(s.ready){q.focus();notice.textContent=s.left+' messages left · '+s.idle+' seconds between replies'}
    else if(s.site)notice.textContent='Your draft stays here until you press Send.'
   }
  }
  choices.append(choice)
 }
 composer.hidden=voice||!!s.ready;
 if(!composer.hidden){draft.value=s.draft||'';count.textContent=draft.value.length+' / 240'}
}
function retryCheck(s,message){
 if(!current(s)||s.connecting)return;
 finish(s,message);
 begin.hidden=false;begin.disabled=false;
 begin.textContent='Retry verification';
 begin.focus({preventScroll:true})
}

function device(){
 const key='summit-demo-device';
 let id=crypto.randomUUID();
 try{
  const saved=localStorage.getItem(key);
  if(saved&&/^[-a-f0-9]{36}$/.test(saved))return saved;
  localStorage.setItem(key,id)
 }catch{}
 return id
}
function clearAudio(s){
 for(const src of s.outputs)try{src.stop()}catch{}
 s.outputs.clear();s.next=0
}
function dropWidget(s){
 if(s.widget!=null){try{window.turnstile.remove(s.widget)}catch{}s.widget=null}
 $('proof').replaceChildren()
}
// A visitor can request the last price returned by the trusted sample tool.
// Contact information stays outside the agent conversation, URLs and analytics.
const takeaway=node('section','');
takeaway.id='demo-receipt';takeaway.hidden=true;
form.after(takeaway);
function resetReceipt(){
 takeaway.hidden=true;takeaway.replaceChildren()
}
function offerReceipt(s){
 resetReceipt();
 if(!s.ready||!s.receipt||s.key!=='quinn'||!s.snapshot)return;
 const d=s.snapshot;
 const title=node('h3','Keep this sample estimate');
 const text=node('p',d.units+' '+d.desk+(d.units===1?' desk':' desks')+(d.chairs?(d.units===1?' with chair':' with chairs'):'')+(d.installation?' and installation':'')+' · '+price.format(d.total_usd)+' before tax');
 const note=node('p','Request a code, then enter it here to receive this sample. Cloudflare and Resend process your email address separately from the chat. No mailing list, order or formal quote.');
 const box=node('form','');box.autocomplete='off';
 const field=node('input',''),button=node('button','Email me a code'),status=node('small','Use your own address. Leave this window open.');
 field.type='email';field.required=true;field.maxLength=254;field.placeholder='Your email address';field.setAttribute('aria-label','Email for the sample estimate');
 field.spellcheck=false;field.autocomplete='off';button.type='submit';
 status.setAttribute('role','status');
 box.append(field,button,status);takeaway.append(title,text,note,box);takeaway.hidden=false;
 requestAnimationFrame(()=>{if(!takeaway.hidden)takeaway.scrollIntoView({block:'nearest'})});
 let address='',locked=false;
 box.onsubmit=async event=>{
  event.preventDefault();
  if(locked||session!==s||!s.done||!s.receipt||!box.reportValidity())return;
  const verify=!!address;
  const value=field.value.trim();if(!value)return;
  locked=button.disabled=field.disabled=true;
  status.textContent=verify?'Verifying…':'Requesting a code…';
  const ctrl=s.mailController=new AbortController(),timer=setTimeout(()=>ctrl.abort(),10000);
  try{
   const body={token:s.receipt,address:address||value,action:verify?'send_verified_sample':'request_sample_code',consent:true};
   if(verify)body.code=value;
   const r=await fetch(api+'/ticket',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:ctrl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const reply=await r.json();
   if(session!==s||ctrl!==s.mailController)return;
   if(verify&&reply.reason==='code'){
    field.value='';locked=button.disabled=field.disabled=false;
    status.textContent='That code didn’t match. Check your email and try again.';field.focus();return
   }
   if(!r.ok||!reply.ok||reply.stage!==(verify?'accepted':'pending'))throw Error();
   field.value='';
   if(verify){
    s.receipt=null;address='';note.setAttribute('role','status');note.textContent='The mail provider accepted your sample. Check your inbox or spam folder.';box.remove();return
   }
   address=value;field.type='text';field.inputMode='numeric';field.autocomplete='one-time-code';field.pattern='[0-9]{8}';field.maxLength=8;
   field.placeholder='8-digit code';field.setAttribute('aria-label','Email verification code');
   button.textContent='Verify and send sample';status.textContent='Enter the code from your email within 10 minutes.';
   locked=button.disabled=field.disabled=false;field.focus()
  }catch{
   if(session!==s)return;
   address='';s.receipt=null;box.remove();note.setAttribute('role','status');note.textContent='We couldn’t confirm the email request. You can still view the sample calculation here.'
  }finally{clearTimeout(timer)}
 }
}

function finish(s,message){
 if(!current(s))return;
 s.done=true;clearTimeout(s.timeout);clearInterval(s.interval);s.abort.abort();
 s.stream?.getTracks().forEach(t=>t.stop());s.mic?.disconnect();s.worklet?.disconnect();
 clearAudio(s);s.ctx?.close().catch(()=>{});
 try{s.socket?.close(1000,'Ended')}catch{}
 dropWidget(s);prompts.hidden=composer.hidden=selector.hidden=back.hidden=guide.hidden=true;form.hidden=begin.hidden=true;stop.textContent='Back to guided chat';
 $('clock').textContent=s.ready?'Ended':'';
 notice.textContent=message;offerReceipt(s);stop.focus({preventScroll:true})
}
function leave(){
 if(session)finish(session,'');
 session?.mailController?.abort();resetReceipt();room.close();draft.value='';lines.replaceChildren();$('figures').replaceChildren();q.value='';
 session=null
}
function audioOut(s,chunk){
 const bytes=Uint8Array.from(atob(chunk),c=>c.charCodeAt(0));
 if(!bytes.length||bytes.length%2)return;
 const pcm=new Int16Array(bytes.buffer),ctx=s.ctx,buffer=ctx.createBuffer(1,pcm.length,16000);
 const samples=buffer.getChannelData(0);
 for(let i=0;i<pcm.length;i++)samples[i]=pcm[i]/32768;
 const src=ctx.createBufferSource();
 src.buffer=buffer;src.connect(ctx.destination);s.outputs.add(src);src.onended=()=>s.outputs.delete(src);
 s.next=Math.max(ctx.currentTime+.025,s.next);src.start(s.next);s.next+=buffer.duration
}
async function microphone(s){
 const ctx=s.ctx=new AudioContext();
 await ctx.resume();
 if(!current(s))return;
 await ctx.audioWorklet.addModule('/assets/capture.js');
 if(!current(s))return;
 const feed=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1},video:false});
 if(!current(s)){feed.getTracks().forEach(t=>t.stop());return}
 s.stream=feed;s.mic=ctx.createMediaStreamSource(feed);s.worklet=new AudioWorkletNode(ctx,'sample-input');
 s.worklet.port.onmessage=e=>{
  if(!current(s)||!s.ready||s.socket?.readyState!==1)return;
  if(s.socket.bufferedAmount>128000)return finish(s,'Connection too slow. Please use guided chat.');
  const audio=btoa(String.fromCharCode(...new Uint8Array(e.data.buffer)));
  s.socket.send(JSON.stringify({type:'pcm',audio}))
 };
 feed.getTracks().forEach(t=>t.onended=()=>finish(s,'Microphone disconnected.'))
}
function result(data){
 const table=$('figures');table.replaceChildren();
 for(const [key,value] of Object.entries(data)){
  const label=key.replace(/_(usd|pct)$/,'').replaceAll('_',' ');
  const display=key.endsWith('_usd')?price.format(value):key.endsWith('_pct')?value+'%':typeof value==='boolean'?(value?'Yes':'No'):String(value);
  table.append(node('dt',label),node('dd',display))
 }
 $('calculation').hidden=false
}
function handle(s,data){
 if(!current(s))return;
 if(data.type==='ready'&&!s.ready){
  s.ready=true;s.idle=data.idle===45?45:15;window.portfolioEvent?.('agent',s.key,s.mode);clearTimeout(s.timeout);$('brief').hidden=true;lines.hidden=false;suggest(s);room.scrollTop=0;
  const until=Date.now()+Math.min(90,data.seconds)*1000;
  const clock=()=>{
   const secs=Math.max(0,Math.ceil((until-Date.now())/1000));
   $('clock').textContent=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')+' left';
   if(!secs)finish(s,'Time is up. Continue with the guided sample.')
  };
  s.interval=setInterval(clock,250);clock();
  if(!current(s))return;
  stop.textContent='End session';
  if(s.voice){
   s.mic.connect(s.worklet);s.worklet.connect(s.ctx.destination);
   notice.textContent='Microphone on · Speak when ready.'
  }else{form.hidden=false;q.value=s.draft||'';if(!matchMedia('(pointer: coarse)').matches)q.focus({preventScroll:true});notice.textContent='8 messages left · '+s.idle+' seconds between replies'}
 }else if(data.type==='line'){
  const p=node('p',''),you=data.who==='you';p.className=you?'mine':'theirs';
  p.append(node('strong',you?'You':s.who),node('span',data.text));
  lines.append(p);lines.scrollTop=lines.scrollHeight;
  if(!s.voice){
   if(you){s.left=data.left;prompts.hidden=true;notice.textContent=s.who+' is responding…'}
   else if(s.left>0){prompts.hidden=false;q.disabled=$('send-text').disabled=false;notice.textContent=s.left+' message'+(s.left===1?'':'s')+' left · '+s.idle+' seconds between replies';if(!matchMedia('(pointer: coarse)').matches)q.focus()}
  }
 }else if(data.type==='audio'&&s.voice)audioOut(s,data.audio);
 else if(data.type==='clear'&&s.voice)clearAudio(s);
 else if(data.type==='figures'){
  result(data.data);
  s.receipt=null;s.snapshot=null;
  if(s.key==='quinn'&&data.receipt&&data.data?.estimate_only===true){
   s.receipt=data.receipt;s.snapshot=data.data
  }
 }
 else if(data.type==='end')finish(s,({limit:'Session limit reached. Continue in guided chat.',idle:'Session ended after '+s.idle+' seconds of inactivity.',complete:'Session complete.',paused:'Live access is paused.'})[data.why]||failure)
}
async function request(s,token){
 if(!current(s)||s.connecting)return;
 if(!token)return retryCheck(s,'No verification result. Please retry.');
 s.connecting=true;notice.textContent='Connecting to '+s.who+'…';
 clearTimeout(s.timeout);s.timeout=setTimeout(()=>finish(s,failure),24000);
 try{
  const r=await fetch(api+'/ticket',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',signal:s.abort.signal,
   body:JSON.stringify({key:s.key,mode:s.mode,device:device(),token,scenario:s.scenario})});
  const {ticket,error}=await r.json();
  if(!current(s))return;
  dropWidget(s);
  if(!r.ok||!ticket)return finish(s,({visitor:'This browser or network has reached its daily limit.',busy:'Another visitor is speaking with an agent. Try guided chat.',verification:'Verification could not be completed. Guided chat is available.'})[error]||failure);
  const socket=s.socket=new WebSocket(api.replace('https:','wss:')+'/session',ticket);
  socket.onmessage=event=>{try{handle(s,JSON.parse(event.data))}catch{finish(s,failure)}};
  socket.onclose=socket.onerror=()=>finish(s,s.ready?'Session ended. Your guided sample is still here.':failure)
 }catch{finish(s,failure)}
}
begin.onclick=async()=>{
 let s=session;
 if(s?.done&&!begin.hidden){
  s=session={mode:s.mode,key:s.key,who:s.who,voice:s.voice,site:s.site,draft:s.draft,scenario:s.scenario,drafts:s.drafts,left:8,abort:new AbortController(),outputs:new Set(),next:0}
 }
 if(!s||!current(s)||s.started||!s.site||!s.scenario)return;
 prompts.hidden=composer.hidden=true;
 if(!s.voice)s.draft=draft.value;
 s.started=true;room.scrollTop=0;begin.hidden=back.hidden=guide.hidden=true;stop.textContent='Cancel';
 notice.textContent=s.voice?'Allow microphone access to speak.':'Checking your browser…';
 s.timeout=setTimeout(()=>retryCheck(s,'Microphone access timed out. Check your browser permissions or try chat.'),45000);
 try{
  if(s.voice)await microphone(s);
  if(!current(s))return;
  clearTimeout(s.timeout);
  notice.textContent='Checking your browser…';
  try{await checkScript()}catch{return retryCheck(s,'The Cloudflare check could not load. Check your connection or allow challenges.cloudflare.com, then retry.')}
  if(!current(s))return;
  s.timeout=setTimeout(()=>retryCheck(s,'Browser verification timed out. Retry here or return to guided chat.'),60000);
  const widget=window.turnstile.render($('proof'),{sitekey:s.site,action:'start_'+s.mode,theme:'light',size:'flexible',retry:'never',callback:t=>request(s,t),
   'before-interactive-callback':()=>{if(current(s)&&!s.connecting)notice.textContent='Complete the Cloudflare check to continue.'},
   'timeout-callback':()=>retryCheck(s,'The browser check expired. Please retry.'),
   'error-callback':()=>{retryCheck(s,'Browser verification failed. Please retry or use guided chat.');return true},
   'expired-callback':()=>retryCheck(s,'Verification expired. Please retry.')});
  if(current(s)){s.widget=widget;stop.textContent='Cancel'}
  else if(widget!=null)window.turnstile.remove(widget)
 }catch{if(s.voice&&!s.stream)finish(s,'Microphone unavailable. Try live chat instead.');else retryCheck(s,'Unable to display the browser check. Please retry.')}
};
form.onsubmit=e=>{
 e.preventDefault();const s=session,text=q.value.trim();
 if(!s||!current(s)||!s.ready||s.voice||q.disabled||!s.left||!text||s.socket.readyState!==1)return;
 s.draft='';draft.value='';prompts.hidden=true;for(const b of choices.querySelectorAll('button'))b.setAttribute('aria-pressed','false');
 q.disabled=$('send-text').disabled=true;q.value='';notice.textContent='Sending…';
 s.socket.send(JSON.stringify({type:'ask',text}))
};
async function show(mode){
 if(room.open)return;
 const key=activeAgent(),who=key==='quinn'?'Quinn':'Riley',voice=mode==='voice';
 const s=session={key,mode,who,voice,drafts:{},left:8,abort:new AbortController(),outputs:new Set(),next:0};
 $('live-title').textContent=(voice?'Talk to ':'Chat with ')+who;
 $('live-kind').textContent=voice?'Live voice · AI':'Live chat · AI';
 $('clock').textContent='1:30 max';
 $('allowance').textContent=voice?'One call per day. Starting requests your microphone. Ends after 15 seconds of inactivity.':'Two chats per day, up to 8 questions each. Once connected, you have up to 45 seconds between replies.';
 $('brief').hidden=false;lines.hidden=form.hidden=$('calculation').hidden=true;$('calculation').open=false;
 q.disabled=$('send-text').disabled=begin.hidden=false;begin.disabled=true;
 begin.textContent=voice?'Start live voice':'Start live chat';stop.textContent='Back to guided chat';
 pickCase(s);notice.textContent='Checking availability…';room.showModal();room.scrollTop=0;
 if(location.origin!==origin){
  finish(s,'');const a=node('a','Open the live demo at www.levikurtright.com ↗');
  a.href=origin+'/demos/agents/?with='+key;notice.append(a);return
 }
 if(voice&&(!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode||!window.AudioContext))return finish(s,'This browser does not support voice. Try live chat.');
 s.timeout=setTimeout(()=>finish(s,failure),6500);
 try{
  const r=await fetch(api+'/status',{cache:'no-store',credentials:'omit',signal:s.abort.signal});
  const state=await r.json();if(!current(s))return;
  clearTimeout(s.timeout);
  if(!r.ok||!state.active||!state.site)return finish(s,failure);
  if(state.busy||!state[mode])return finish(s,state.busy?'An agent is in use. The guided sample is available now.':'This live demo has reached its limit. Please use guided chat.');
  s.site=state.site;begin.disabled=!s.scenario;notice.textContent=readyCopy(s)
 }catch{finish(s,failure)}
}
for(const b of document.querySelectorAll('[data-session]'))b.onclick=()=>show(b.dataset.session);
stop.onclick=()=>session?.ready&&!session.done?finish(session,'Session ended.'):leave();
$('close-live').onclick=leave;room.oncancel=e=>{e.preventDefault();leave()};
window.addEventListener('pagehide',leave);
})();
