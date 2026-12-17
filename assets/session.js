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
const ideas={
 quinn:[
  'I have $25,000 for sit-stand desks. Would 49 or 50 cost less?',
  'How much would installation add for 50 sit-stand desks?',
  'Would an extra 6% off 50 desks need approval?'
 ],
 riley:[
  'My invoice is higher than my quote. What changed?',
  'Was the difference caused by tax, shipping or a missing discount?',
  'What would a $30 damage credit do to my balance?'
 ]
};
const prompts=node('section',''),hint=node('h3',''),choices=node('div','');
prompts.id='live-prompts';hint.id='prompt-title';
prompts.setAttribute('aria-labelledby',hint.id);
prompts.append(hint,choices);$('proof').before(prompts);
function suggest(s){
 const voice=s.voice;
 prompts.hidden=false;
 hint.textContent=voice?'Try saying':'Try asking';
 choices.replaceChildren();
 for(const prompt of ideas[s.key]){
  const choice=node(voice?'p':'button',prompt);
  if(!voice){
   choice.type='button';choice.setAttribute('aria-pressed',String(s.draft===prompt));
   choice.onclick=()=>{
    if(!current(s)||s.started&&!s.ready||!s.left)return;
    if(s.ready&&q.value.trim()&&q.value!==s.draft){q.focus();notice.textContent='Clear your draft to choose another question.';return}
    s.draft=s.draft===prompt?'':prompt;
    for(const b of choices.children)b.setAttribute('aria-pressed',String(b.textContent===s.draft));
    if(s.ready){q.value=s.draft;q.focus()}
    else if(s.site)notice.textContent=s.draft?'Question selected. Edit it before sending once connected.':'Ready to connect. Choose a question or write your own.'
   }
  }
  choices.append(choice)
 }
 if(!voice)choices.append(node('small','Choose a question to fill the chat box, then edit or send it.'))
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
function finish(s,message){
 if(!current(s))return;
 s.done=true;clearTimeout(s.timeout);clearInterval(s.interval);s.abort.abort();
 s.stream?.getTracks().forEach(t=>t.stop());s.mic?.disconnect();s.worklet?.disconnect();
 clearAudio(s);s.ctx?.close().catch(()=>{});
 try{s.socket?.close(1000,'Ended')}catch{}
 dropWidget(s);prompts.hidden=true;form.hidden=begin.hidden=true;stop.textContent='Back to guided chat';
 $('clock').textContent=s.ready?'Ended':'';
 notice.textContent=message;stop.focus({preventScroll:true})
}
function leave(){
 if(session)finish(session,'');
 room.close();lines.replaceChildren();$('figures').replaceChildren();q.value='';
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
  s.ready=true;window.portfolioEvent?.('agent',s.key,s.mode);clearTimeout(s.timeout);$('brief').hidden=true;lines.hidden=false;suggest(s);room.scrollTop=0;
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
  }else{form.hidden=false;q.value=s.draft||'';q.focus({preventScroll:true});notice.textContent='8 messages left · Ends after 15 seconds of inactivity.'}
 }else if(data.type==='line'){
  const p=node('p',''),you=data.who==='you';p.className=you?'mine':'theirs';
  p.append(node('strong',you?'You':s.who),node('span',data.text));
  lines.append(p);lines.scrollTop=lines.scrollHeight;
  if(!s.voice){
   if(you){s.left=data.left;prompts.hidden=true;notice.textContent=s.who+' is responding…'}
   else if(s.left>0){prompts.hidden=false;q.disabled=$('send-text').disabled=false;notice.textContent=s.left+' message'+(s.left===1?'':'s')+' left · 15-second idle limit';q.focus()}
  }
 }else if(data.type==='audio'&&s.voice)audioOut(s,data.audio);
 else if(data.type==='clear'&&s.voice)clearAudio(s);
 else if(data.type==='figures')result(data.data);
 else if(data.type==='end')finish(s,({limit:'Session limit reached. Continue in guided chat.',idle:'Session ended after 15 seconds of inactivity.',complete:'Session complete.',paused:'Live access is paused.'})[data.why]||failure)
}
async function request(s,token){
 if(!current(s)||s.connecting)return;
 if(!token)return retryCheck(s,'No verification result. Please retry.');
 s.connecting=true;notice.textContent='Connecting to '+s.who+'…';
 clearTimeout(s.timeout);s.timeout=setTimeout(()=>finish(s,failure),24000);
 try{
  const r=await fetch(api+'/ticket',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',signal:s.abort.signal,
   body:JSON.stringify({key:s.key,mode:s.mode,device:device(),token})});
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
  s=session={mode:s.mode,key:s.key,who:s.who,voice:s.voice,site:s.site,draft:s.draft,left:8,abort:new AbortController(),outputs:new Set(),next:0}
 }
 if(!s||!current(s)||s.started||!s.site)return;
 prompts.hidden=true;
 s.started=true;begin.hidden=true;stop.textContent='Cancel';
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
 s.draft='';prompts.hidden=true;for(const b of choices.querySelectorAll('button'))b.setAttribute('aria-pressed','false');
 q.disabled=$('send-text').disabled=true;q.value='';notice.textContent='Sending…';
 s.socket.send(JSON.stringify({type:'ask',text}))
};
async function show(mode){
 if(room.open)return;
 const key=activeAgent(),who=key==='quinn'?'Quinn':'Riley',voice=mode==='voice';
 const s=session={key,mode,who,voice,left:8,abort:new AbortController(),outputs:new Set(),next:0};
 $('live-title').textContent=(voice?'Talk to ':'Chat with ')+who;
 $('live-kind').textContent=voice?'Live voice · AI':'Live chat · AI';
 $('clock').textContent='1:30 max';
 $('opening').textContent=key==='quinn'?'Plan an office purchase with Quinn. Start with a $25,000 budget.':'Investigate a sample invoice with Riley. The total is higher than the quote.';
 suggest(s);
 $('allowance').textContent=(voice?'One voice session per day. Starting requests your microphone.':'Up to 8 messages per chat and two chats per day.')+' Ends after 15 seconds of inactivity.';
 $('brief').hidden=false;lines.hidden=form.hidden=$('calculation').hidden=true;$('calculation').open=false;
 q.disabled=$('send-text').disabled=begin.hidden=false;begin.disabled=true;
 begin.textContent=voice?'Start live voice':'Start live chat';stop.textContent='Back to guided chat';
 notice.textContent='Checking availability…';room.showModal();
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
  s.site=state.site;begin.disabled=false;notice.textContent=s.draft?'Question selected. Edit it before sending once connected.':'Ready. The timer starts when you connect.'
 }catch{finish(s,failure)}
}
for(const b of document.querySelectorAll('[data-session]'))b.onclick=()=>show(b.dataset.session);
stop.onclick=()=>session?.ready&&!session.done?finish(session,'Session ended.'):leave();
$('close-live').onclick=leave;room.oncancel=e=>{e.preventDefault();leave()};
window.addEventListener('pagehide',leave);
})();
