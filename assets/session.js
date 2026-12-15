(()=>{
'use strict';
const $=id=>document.getElementById(id),room=$('live-room'),notice=$('progress'),begin=$('start-live'),stop=$('stop-live'),form=$('send-live'),q=$('live-question'),lines=$('live-lines');
const origin='https://www.levikurtright.com',api='https://levi-agent-demos.pages.dev';
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const activeAgent=()=>document.querySelector('[data-agent][aria-pressed=true]').dataset.agent;
const price=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const failure='Live access is unavailable right now. Continue in guided chat.';
let session,checks;
const current=s=>session===s&&!s.done;
const checkScript=()=>checks??=new Promise((resolve,reject)=>{
 if(window.turnstile){resolve();return}
 const script=document.createElement('script');
 script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
 script.onload=()=>window.turnstile?.ready(resolve);
 script.onerror=()=>{checks=null;reject(Error())};
 document.head.append(script)
});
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
 dropWidget(s);form.hidden=begin.hidden=true;stop.textContent='Back to guided chat';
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
  s.ready=true;window.portfolioEvent?.('agent',s.key,s.mode);clearTimeout(s.timeout);$('brief').hidden=true;lines.hidden=false;
  const until=Date.now()+Math.min(90,data.seconds)*1000;
  const clock=()=>{
   const secs=Math.max(0,Math.ceil((until-Date.now())/1000));
   $('clock').textContent=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')+' left';
   if(!secs)finish(s,'Time is up. Continue with the guided sample.')
  };
  s.interval=setInterval(clock,250);clock();
  if(!current(s))return;
  if(s.voice){
   s.mic.connect(s.worklet);s.worklet.connect(s.ctx.destination);
   notice.textContent='Microphone on · Speak when ready.'
  }else{form.hidden=false;q.focus();notice.textContent='8 messages left · Ends after 15 seconds of inactivity.'}
 }else if(data.type==='line'){
  const p=node('p',''),you=data.who==='you';p.className=you?'mine':'theirs';
  p.append(node('strong',you?'You':s.who),node('span',data.text));
  lines.append(p);lines.scrollTop=lines.scrollHeight;
  if(!s.voice){
   if(you){s.left=data.left;notice.textContent=s.who+' is responding…'}
   else if(s.left>0){q.disabled=$('send-text').disabled=false;notice.textContent=s.left+' message'+(s.left===1?'':'s')+' left · 15-second idle limit';q.focus()}
  }
 }else if(data.type==='audio'&&s.voice)audioOut(s,data.audio);
 else if(data.type==='clear'&&s.voice)clearAudio(s);
 else if(data.type==='figures')result(data.data);
 else if(data.type==='end')finish(s,({limit:'Session limit reached. Continue in guided chat.',idle:'Session ended after 15 seconds of inactivity.',complete:'Session complete.',paused:'Live access is paused.'})[data.why]||failure)
}
async function request(s,token){
 if(!current(s)||s.connecting)return;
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
 const s=session;if(!s||!current(s)||s.started||!s.site)return;
 s.started=true;begin.hidden=true;stop.textContent='Cancel';
 notice.textContent=s.voice?'Allow microphone access to speak.':'Checking your browser…';
 s.timeout=setTimeout(()=>finish(s,'Setup timed out. Please use guided chat.'),60000);
 try{
  if(s.voice)await microphone(s);
  if(!current(s))return;
  notice.textContent='Checking your browser…';await checkScript();
  if(!current(s))return;
  s.widget=window.turnstile.render($('proof'),{sitekey:s.site,action:'start_'+s.mode,theme:'light',size:'flexible',retry:'never',callback:t=>request(s,t),
   'error-callback':()=>{finish(s,'Browser verification failed. Please use guided chat.');return true},
   'expired-callback':()=>finish(s,'Verification expired. Please start again.')});
  if(current(s))stop.textContent='End session'
 }catch{finish(s,s.voice&&!s.stream?'Microphone unavailable. Try live chat instead.':failure)}
};
form.onsubmit=e=>{
 e.preventDefault();const s=session,text=q.value.trim();
 if(!s||!current(s)||!s.ready||s.voice||q.disabled||!s.left||!text||s.socket.readyState!==1)return;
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
 $('opening').textContent=key==='quinn'?'Start fresh with 49 sit-stand desks and $25,000. Ask whether ordering one more could bring the total down.':'Start with an invoice that came in above the quote. Ask Riley to find the missing discount and explain the difference.';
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
  s.site=state.site;begin.disabled=false;notice.textContent='Ready to connect. The timer starts when you connect.'
 }catch{finish(s,failure)}
}
for(const b of document.querySelectorAll('[data-session]'))b.onclick=()=>show(b.dataset.session);
stop.onclick=()=>session?.ready&&!session.done?finish(session,'Session ended.'):leave();
$('close-live').onclick=leave;room.oncancel=e=>{e.preventDefault();leave()};
window.addEventListener('pagehide',leave);
})();
