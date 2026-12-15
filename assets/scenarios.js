// This module is pure. No transcript storage, network or transaction functions.
(function(scope){
'use strict';
const money=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
const units=n=>n.toLocaleString('en-US');
const bound=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const safe=(ok)=>{if(!ok)throw Error('Outside sample range')};
const defaults=()=>({n:49,extra:0,cap:2500000,standard:false,install:false,chairs:false,fixed:false});
function quote({n,extra,cap,standard,install,chairs}){
 safe(bound(n,1,200)&&bound(extra,0,12)&&bound(cap,0,100000000)&&[standard,install,chairs].every(v=>typeof v==='boolean'));
 const tier=n>=200?15:n>=50?10:n>=10?5:0;
 const list=(standard?28900:54900)*n, chair=chairs?21900*n:0, service=install?4500*n:0;
 const volume=(list+chair)*tier/100;
 const line=(amount,rate)=>Math.round(amount*(100-rate)*(100-extra)/10000);
 const net=line(list,tier)+line(chair,tier)+line(service,0);
 const freight=net<=250000?15000:0,total=net+freight,discount=list+chair+service-volume-net;
 return {tier,list,chair,service,volume,discount,freight,total,margin:cap-total,review:extra>5||total>5000000};
}
function plans(n){
 safe(bound(n,0,40000));
 const small=4900+Math.round(Math.max(n-5000,0)*12/10),large=19900+Math.round(Math.max(n-25000,0)*9/10);
 return {small,large,diff:Math.abs(small-large),best:small===large?'tie':small<large?'5K':'25K'};
}
function usage(input,output){
 safe(bound(input,0,80)&&bound(output,0,30));
 const cost=400*input+1600*output;return {cost,bill:Math.max(25000,cost),over:Math.max(0,cost-25000)};
}
function reconcile(){
 const order={...defaults(),n:50};
 const accepted=quote({...order,extra:3}).total,billed=quote(order).total;
 return {accepted,billed,gap:billed-accepted};
}
function credit(amount){
 safe([25,30,90].includes(amount));
 return {balance:7469,eligible:amount===30,decision:amount===25?'duplicate':amount===90?'over balance':'preview',after:amount===30?4469:7469};
}
const topics={
 desks:['Office order','Order estimate','pricing','Explore pricing'],
 invoice:['Invoice review','Invoice difference','pricing','Explore pricing'],
 credit:['Credit request','Balance due','invoice-credit','Explore credits'],
 print:['Print plans','Monthly estimate','handoff','Compare plans'],
 usage:['AI usage','Monthly estimate','metering','Explore usage']
};
const quickQ=['Check 50 desks','Keep 49. Try standard desks.','Add installation'];
const quickR=['Show the math','Can you issue a credit?','Compare print plans'];
function start(agent,topic,params=new URLSearchParams()){
 const state={agent,topic:agent==='quinn'?'desks':(['invoice','credit','print','usage'].includes(topic)?topic:'invoice'),order:defaults(),pages:9466,input:20,output:5,amount:30};
 const num=(key,max)=>{const v=params.get(key);return v!==null&&/^\d+$/.test(v)&&bound(+v,0,max)?+v:null};
 if(state.topic==='desks'&&num('desks',200)&&num('extra',12)!==null){
  const n=num('desks',200),pct=num('extra',12);
  const next=answer(state,n+' desks at '+pct+'% off');
  next.text='I’m Quinn. Using the sample $25,000 budget, here’s your estimate. '+next.text;
  return next;
 }
 if(state.topic==='print'){
  const next=answer(state,'Compare '+(num('pages',40000)??9466)+' pages');
  const active=params.get('plan')==='25K'?'25K':'5K';
  next.text='I’m Riley. You’re on the '+active+' plan. '+next.text;
  return next;
 }
 if(state.topic==='usage')return answer(state,(num('input-tokens',80)??20)+'M input, '+(num('output-tokens',30)??5)+'M output');
 if(state.topic==='credit'){
  const c=params.get('credit-case');
  if(c==='limit'){state.amount=30;state.limit=true;return out(state,'The sample balance is $74.69. With $80 in earlier credits, the $100 phone limit leaves only $20. A $30 request needs specialist review. Nothing was applied.',['Explain the invoice','Compare print plans'])}
  return answer(state,'Check a $'+(c==='repeat'?25:c==='balance'?90:30)+' credit')
 }
 if(state.topic==='desks')return out(state,'I’m Quinn. Your 49 sit-stand desks come to $25,555.95 before tax. That’s above your $25,000 budget. Is 49 a hard limit, or can I check the price for 50?',quickQ);
 if(state.topic==='invoice')return out(state,'I’m Riley. The invoice for 50 desks is $741.15 higher than the accepted quote. The quantity matches. Would you like to see which discount is missing?',quickR);
 throw Error('Unsupported sample');
}
function out(state,text,picks){return {state,text,picks,record:record(state)}}
function record(s){
 const [subject,label,link,more]=topics[s.topic];
 let value,rows,note,flag=false,meter;
 if(s.topic==='desks'){
  const o=s.order,q=quote(o);value=q.total;
  rows=[[o.n+(o.standard?' standard desks':' sit-stand desks'),q.list],...(o.chairs?[[o.n+' ergonomic chairs',q.chair]]:[]),['Volume discount · '+q.tier+'%',-q.volume],...(q.service?[['Delivery & installation',q.service]]:[]),...(q.discount?[['Extra discount · '+o.extra+'%',-q.discount]]:[]),['Freight',q.freight],['Budget',o.cap]];
  note=q.margin===0?'Exactly on budget':money(Math.abs(q.margin))+(q.margin>0?' left in budget':' over budget');
  if(q.review)note+=' · Manager review';
  flag=q.margin<0||q.review;meter=o.cap>0?Math.min(1,q.total/o.cap):1;
 }else if(s.topic==='invoice'){
  const {accepted,billed,gap}=reconcile();value=gap;
  rows=[['50 sit-stand desks',2745000],['Volume discount · 10%',-274500],['Agreed extra · 3%',-gap],['Accepted quote',accepted],['Sample invoice',billed]];
  note='Extra discount missing';flag=true;
 }else if(s.topic==='print'){
  const p=plans(s.pages);value=Math.min(p.small,p.large);
  rows=[['Pages printed',units(s.pages)],['5K base',4900],['5K overage',p.small-4900],['5K plan',p.small],['25K plan',p.large]];
  note=p.diff?p.best+' saves '+money(p.diff)+' a month':'Both plans cost the same';
 }else if(s.topic==='usage'){
  const u=usage(s.input,s.output);value=u.bill;
  rows=[['Input · '+s.input+'M tokens',s.input*400],['Output · '+s.output+'M tokens',s.output*1600],['Total usage',u.cost],['Commitment',25000],['Overage',u.over]];
  note=u.over?money(u.over)+' above minimum':'Covered by the minimum';
 }else{
  const c=credit(s.amount);value=c.balance;
  rows=[['Original invoice',9969],['Earlier credit',-2500],['Outstanding balance',c.balance],['Requested credit',100*s.amount],['If permitted',c.after]];
  if(s.limit){rows=[['Earlier credits',8000],['Phone limit',10000],['Available under limit',2000],['Requested',3000],['Outstanding balance',7469]];flag=true;note='Specialist review required'}else{
  flag=!c.eligible;note={25:'Duplicate stopped',30:'Eligible for review',90:'Exceeds the balance'}[s.amount];}
 }
 return {subject,label,value:money(value),rows:rows.map(([k,v])=>[k,typeof v==='string'?v:money(v)]),note,flag,meter,link,more};
}
function nextQ(o){
 const a=[];
 if(o.n===49&&!o.fixed)a.push('Check 50 desks');
 if(o.extra>5)a.push('Try 5% instead');
 if(o.install)a.push('Remove installation');else a.push('Include installation');
 a.push(o.standard?'Try sit-stand desks':'Try standard desks');
 if(!o.extra)a.push('What about 6% off?');
 a.push(o.chairs?'Remove the chairs':'Add chairs');
 return a.slice(0,4);
}
function answer(prev,raw){
 const s=structuredClone(prev);
 const t=raw.toLowerCase().trim().replace(/,/g,'').replace(/[’]/g,"'").replace(/\bzero\b/g,'0');
 const reply=(text,picks)=>out(s,text,picks);
 const help=s.agent==='quinn'?nextQ(s.order):['Explain the invoice','Compare print plans','Preview a $30 credit','Explain AI usage'];
 if(/\b(send|buy|order it|email|place|pay|charge me|refund|issue|apply (a |the )?credit|subscribe|cancel|sign me up|go ahead|change my (plan|account)|switch me|retry|accept|approve|call me|submit|file a|open a)\b/.test(t)){
  return reply('This preview can explain the numbers, but can’t send, approve or change anything. No action was taken.',help);
 }
 if(/\b(stop|wait|hold on|never mind|nevermind)\b/.test(t))return reply('I’ll pause here. Nothing has been submitted or changed.',help);
 if(/\b(my account|password|another (customer|dealer)|card number|address|phone number|personal details)\b/.test(t)||/@|\d{8}/.test(t))return reply('Please use fictional details only. I can only show the sample records in this demo.',help);
 if(/\b(hello|hi|hey|help|what can you do)\b/.test(t))return reply(s.agent==='quinn'?'I can compare up to 200 desks, with optional chairs and installation. Try changing the quantity or budget.':'I can explain the sample invoice, preview a credit, or compare printing and AI usage costs.',help);
 if(/\b(prints?|printed|printing|pages?|plan[s]?|5k|25k|overage)\b/.test(t)&&!t.includes('token')||s.topic==='print'&&/^(?:what about |try |and )?\d+[?.]?$/.test(t)){
  const m=t.match(/(-?\d+(?:\.\d+)?)\s*(?:pages?|$|[?.]$)/);
  if(m&&!bound(+m[1],0,40000))return reply('Use a whole page count from 0 to 40,000.',['Try 9,466 pages','Try 25,000 pages']);
  if(m)s.pages=+m[1];s.topic='print';const p=plans(s.pages);
  return reply('At '+units(s.pages)+' pages, the 5K plan costs '+money(p.small)+' and the 25K plan costs '+money(p.large)+'. '+(p.diff?'The '+p.best+' plan saves '+money(p.diff)+' this month.':'That’s the break-even point.')+' A seasonal peak alone may not justify switching.', ['Try 17,500 pages','Try 25,000 pages','Try 0 pages',s.agent==='riley'?'Explain the invoice':'Back to desks']);
 }
 if(s.agent==='riley'){
  if(/\b(tokens?|ai usage|input|output|commitment|ai bill)\b/.test(t)){
   const a=t.match(/(-?\d+(?:\.\d+)?)\s*(?:m|million)?\s*(?:in|input)\b/),b=t.match(/(-?\d+(?:\.\d+)?)\s*(?:m|million)?\s*(?:out|output)\b/);
   if(a&&!bound(+a[1],0,80)||b&&!bound(+b[1],0,30))return reply('Try 0–80 million input and 0–30 million output tokens in whole millions.',['20M input, 5M output','10M input, 15M output']);
   if(a)s.input=+a[1];if(b)s.output=+b[1];s.topic='usage';const u=usage(s.input,s.output);
   return reply('At $4 per million input and $16 per million output tokens, usage comes to '+money(u.cost)+'. '+(u.over?'That’s '+money(u.over)+' above the $250 minimum.':'The $250 monthly minimum covers it.')+' More output can raise the bill even at the same total volume.', ['10M input, 15M output','20M input, 5M output','Compare print plans']);
  }
  if(/\b(credits?|damage|damaged|duplicate|balance)\b/.test(t)||s.topic==='credit'&&/\$?\d+/.test(t)){
   const amt=t.match(/-?\d+(?:\.\d+)?/);
   if(amt&&![25,30,90].includes(+amt[0]))return reply('The sample damage claim supports three credit amounts. Which would you like to check?',['Preview $25','Preview $30','Preview $90'].map(p=>p+' credit'));
   if(s.limit)return reply('This sample has $20 left under the phone credit limit. The $30 request needs a specialist. No changes were made.',['Explain the invoice','Compare print plans']);
   s.topic='credit';if(amt)s.amount=+amt[0];
   return reply('On the sample damage claim, $74.69 is outstanding. '+({25:'A $25 credit for the same damage is already on file. A repeat would be a duplicate.',30:'A $30 credit would leave $44.69 due. No credit has been issued.',90:'A $90 credit exceeds the balance and would need specialist review.'}[s.amount]),['Check a $25 credit','Check a $90 credit','Check a $30 credit','Explain the invoice']);
  }
  if(/\b(why|quote|invoice|discrepancy|bill|discount|gap|difference|show|compare|yes|math|terms|how|price|off|happened|missing|review|explain|next)\b/.test(t)){
   s.topic='invoice';
   return reply('Both records show 50 desks with 10% off, or $24,705 before tax. The accepted quote also took 3% off that amount, bringing it to $23,963.85. The invoice omitted that $741.15 discount. I’d ask billing to review the accepted terms before adjusting the invoice.', ['Preview a $30 credit','Compare print plans','Explain AI usage']);
  }
  return reply('I can check a sample bill or credit. For a new order, select Quinn.',help);
 }
 const o=s.order,prevQ=quote(o);
 if(/\b(invoice|charge|credit|balance|billing)\b/.test(t))return reply('Riley can walk through a sample invoice or credit. Select Riley above to see the billing record.',help);
 const locked=/\b(only|fixed|exactly|hard limit|keep|no more than|room for)\b/.test(t)&&!t.includes('only a price');
 if(/\b(flexible|not fixed|not a hard limit)\b/.test(t))o.fixed=false;
 const d=t.match(/(-?\d+(?:\.\d+)?)\s*(?:%|percent)/),moneyCap=t.match(/(?:\$|(?:budget|cap|under|up to|spend|limit)(?: of| is| to)? )(-?\d+(?:\.\d+)?)(k)?\b/);
 const clean=t.replace(d?.[0]||'','').replace(moneyCap?.[0]||'','');
 const qty=clean.match(/(-?\d+(?:\.\d+)?)\s*(?:(?:standard|sit[- ]stand|standing|more) )?(?:desks?|seats?|workstations?|people|units?)\b/)||clean.match(/^(?:what (?:about|if)|try|check|make it|keep|only|actually|exactly|can we do|how about|change (?:it )?to|compare)?\s*(-?\d+(?:\.\d+)?)[.?]?$/);
 if(qty&&!bound(+qty[1],1,200)||d&&!bound(+d[1],0,12)||moneyCap&&!bound(+moneyCap[1]*(moneyCap[2]?1000:1),0,1000000))return out(prev,'Use 1–200 desks, a whole percentage from 0 to 12, and a budget in whole dollars.',help);
 const yes=/^(?:yes|sure|ok|okay|please|one more|yes please)[!. ]*$/.test(t);
 if(qty){if(o.fixed&&+qty[1]!==o.n&&!/change|instead|actually|make it|flexible/.test(t))return out(prev,'You set a fixed quantity of '+o.n+'. Should we change that limit?',['Make it '+qty[1]+' desks','Keep '+o.n+' desks']);if(o.n!==+qty[1])o.fixed=false;o.n=+qty[1]}
 else if(yes&&o.n===49&&!o.fixed)o.n=50;
 if(locked&&!/not a hard limit|not fixed|flexible/.test(t))o.fixed=true;
 if(moneyCap)o.cap=+moneyCap[1]*100*(moneyCap[2]?1000:1);
 if(d)o.extra=+d[1];else if(/no (extra )?discount|remove (the )?discount/.test(t))o.extra=0;
 if(/standard|fixed.height/.test(t))o.standard=true;
 if(/sit.stand|standing/.test(t))o.standard=false;
 if(/install|delivery/.test(t)){
  if(/delivery only|delivery without|only delivery/.test(t))return out(prev,'Delivery and installation come together at $45 per desk. Would you like both?',['Include installation','Remove installation']);
  o.install=!/remove|without|exclude|skip|no |ourselves|we (handle|do)/.test(t)
 }
 if(/chairs?/.test(t))o.chairs=!/remove|without|exclude|skip|no /.test(t);
 if(!qty&&!d&&!moneyCap&&!yes&&!locked&&!/\b(why|how|cheaper|compare|discount|budget|cost|show|total|price|desks?|chairs?|installation|install|delivery|standard|standing|approval|fixed|workstations?|more|another|tax|volume)\b/.test(t))
  return out(prev,'Try a quantity, a desk type, a budget or an extra discount. I can also include a chair and installation for each desk.',help);
 s.topic='desks';
 const v=quote(o);
 let text=o.n+' '+(o.standard?'standard':'sit-stand')+' desk'+(o.n!==1?'s':'')+(o.chairs?' with ergonomic seating':'')+(o.install?' including installation':'')+' '+(o.n!==1?'come':'comes')+' to '+money(v.total)+' before tax.';
 if(o.n===50&&prev.order.n===49&&v.total<prevQ.total&&o.standard===prev.order.standard&&o.extra===prev.order.extra&&o.install===prev.order.install&&o.chairs===prev.order.chairs)text+=' The volume discount rises from 5% to 10%, so one more desk costs '+money(prevQ.total-v.total)+' less in total.';
 else if(/why|tier|volume|how/.test(t))text+=' The volume discount is '+v.tier+'%.'+(o.extra?' The extra '+o.extra+'% comes off after the volume discount.':'');
 text+=v.margin===0?' That uses your full budget.':' That’s '+money(Math.abs(v.margin))+(v.margin<0?' over':' under')+' your budget.';
 if(v.review)text+=' Manager review is required'+(v.total>5000000?' because the total exceeds $50,000.':' for an extra discount over 5%.');
 else if(o.extra)text+=' This estimate is within the review limits.';
 return reply(text,nextQ(o));
}
const api={quote,plans,usage,reconcile,credit,start,answer,defaults};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else scope.SummitScenarios=api;
})(globalThis);
