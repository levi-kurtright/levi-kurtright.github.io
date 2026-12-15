(() => {
'use strict';
const model=window.SummitScenarios;
const el=id=>document.getElementById(id);
const make=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
const log=el('history'),question=el('question'),options=el('voice-options'),picks=el('suggestions');
const params=new URLSearchParams(location.search);
const starters={quinn:'desks',riley:params.get('case')};
const buttons=[...document.querySelectorAll('[data-agent]')];
const threads=new Map();
let name,thread,reading=false;
const who=()=>name==='quinn'?'Quinn':'Riley';
function drawRecord(r){
 el('subject').textContent=r.subject;
 el('record-kind').textContent='Sample · pre-tax';
 const title=make('h2',r.label),amount=make('div',r.value,'big-total');
 const note=make('div',r.note,'paper-note'+(r.flag?' caution':''));
 const list=make('dl','');
 for(const [key,val] of r.rows){
  const row=make('div','');row.append(make('dt',key),make('dd',val));list.append(row);
 }
 const bits=[title,amount,note];
 if(r.meter!==undefined){
  const bar=make('div','','budget-bar');const fill=make('div','');
  fill.style.width=(r.meter*100)+'%';if(r.flag)fill.className='warning';bar.append(fill);bits.push(bar);
 }
 el('evidence').replaceChildren(...bits,list);
 el('inspect').href='/demos/#'+r.link;el('inspect').textContent=r.more+' ↗';
}
function bubble(sender,body){
 const item=make('div','',sender==='You'?'buyer':'rep');
 item.append(make('b',sender),make('p',body));log.append(item);
}
function render(){
 const {text,picks:ideas,record}=thread.current;
 el('question').setAttribute('aria-label',name==='quinn'?'Ask Quinn about the order':'Ask Riley about billing');
 drawRecord(record);picks.replaceChildren();
 for(const msg of ideas){const b=make('button',msg);b.type='button';b.onclick=()=>send(msg);picks.append(b)}
 log.scrollTop=log.scrollHeight;
 el('speak').disabled=!text;
}
function choose(key,fresh=false){
 stopAudio();name=key==='riley'?'riley':'quinn';
 document.querySelector('.studio').dataset.chosen=name;
 if(fresh||!threads.has(name)){
  const current=model.start(name,starters[name],params);
  threads.set(name,{current,entries:[[who(),current.text]],draft:''});
 }
 thread=threads.get(name);log.replaceChildren();
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.agent===name)));
 question.placeholder=name==='quinn'?'Ask about the order…':'Ask about the bill…';
 question.value=thread.draft;
 for(const line of thread.entries)bubble(...line);
 render();
}
function send(raw){
 const text=raw.trim();if(!text)return;
 const next=model.answer(thread.current.state,text);
 window.portfolioEvent?.('agent',name,'guided');
 const entry=[['You',/@|\d{8}/.test(text)?'Personal details omitted':text],[who(),next.text]];
 thread.entries.push(...entry);thread.current=next;
 if(thread.entries.length>41){thread.entries.splice(0,2);log.firstElementChild.remove();log.firstElementChild.remove()}
 for(const line of entry)bubble(...line);
 thread.draft=question.value='';render();
}
buttons.forEach(b=>b.onclick=()=>{
 if(b.dataset.agent===name)return;
 const url=new URL(location.href);url.search='';url.searchParams.set('with',b.dataset.agent);history.replaceState(null,'',url);choose(b.dataset.agent);
});
el('again').onclick=()=>choose(name,true);
question.addEventListener('input',()=>{thread.draft=question.value});
el('ask').onsubmit=e=>{e.preventDefault();send(question.value);question.focus({preventScroll:true})};
function stopAudio(){
 if(reading)window.speechSynthesis?.cancel();
 reading=false;el('speak').textContent='Read reply aloud';el('vo-status').textContent='';
}
el('mic').onclick=()=>{options.showModal();window.speechSynthesis?.getVoices()};
options.onclose=stopAudio;
el('type').onclick=()=>{options.close();question.focus()};
el('speak').onclick=()=>{
 if(reading){stopAudio();return}
 const synth=window.speechSynthesis;
 const voices=synth?.getVoices().filter(v=>v.localService&&v.lang.startsWith('en'))||[];
 if(!voices.length){el('vo-status').textContent='No on-device English voice is available here. You can keep using text.';return}
 const u=new SpeechSynthesisUtterance(thread.current.text);
 u.voice=voices[name==='quinn'?0:1%voices.length];u.rate=0.98;
 u.onend=stopAudio;u.onerror=()=>{const active=reading;stopAudio();if(active)el('vo-status').textContent='Audio was unavailable. Continue in text.'};
 reading=true;el('speak').textContent='Stop reading';synth.speak(u);
};
window.addEventListener('pagehide',()=>{stopAudio();threads.clear();if(options.open)options.close();choose(name)});
choose(params.get('with'));
})();
