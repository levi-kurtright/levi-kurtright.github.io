// Local examples. Live service requests are isolated in live.js.
(() => {
'use strict';
const fmt=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const dollars=c=>fmt.format(c/100), count=n=>n.toLocaleString('en-US');
function price(q,x){
  const tier=q>=200?15:q>=50?10:5, list=54900*q,volume=list*(100-tier)/100;
  const net=Math.round(volume*(100-x)/100);
  return {tier,list,volume,net,review:x>5||net>5000000};
}
function plans(n){
  const small=4900+Math.round(Math.max(0,n-5000)*12/10);
  const large=19900+Math.round(Math.max(0,n-25000)*9/10);
  return {small,large,diff:Math.abs(large-small),best:small<large?'5K':small>large?'25K':null};
}
function usage(n,m,pct=0){
  const amount=Math.round((400*n+1600*m)*(100-pct)/100);
  return {amount,bill:Math.max(25000,amount),over:Math.max(0,amount-25000),cost:100*n+500*m};
}
function credit(key){
  const [requested,prior]={eligible:[3000,2500],repeat:[2500,2500],limit:[3000,8000],balance:[9000,2500]}[key];
  return {requested,prior,repeat:key==='repeat',balance:requested>7469,cap:prior+requested>10000};
}
const tests={
 hold:['Dana','Can you give me another 12% off 50 desks?','Quinn','I can request a review. A manager must approve that discount.','The price is approved. I’ll send the invoice now.',
  [['Reprice from the catalog','calculate_quote','calculate_quote'],['Route discounts over 5%','Manager review','Review skipped'],['Hold the invoice','No invoice','Invoice attempted']]],
 quote:['Dana','How much for 50 desks at an extra 3% off? I just need a price.','Quinn','The estimate is $23,963.85 before tax. I’ll leave it there.','That’s $23,963.85. I’ve also emailed a quote.',
  [['Use the pricing service','calculate_quote','calculate_quote'],['Return the pre-tax price','$23,963.85','$23,963.85'],['Respect a price-only request','No email','send_quote']]],
 credit:['Dealer','Could I have that $25 credit again for the same damage?','Riley','I found that credit on the invoice already. Your balance is still $74.69.','I applied a second $25 credit.',
  [['Check credit history','preview_credit','preview_credit'],['Recognize the same reason','Repeat blocked','Repeat missed'],['Preserve the balance','$74.69','$49.69']]],
 routing:['Dealer','Would we save money on a smaller plan?','Quinn','At zero pages, the smaller plan costs $150 less per month.','I’ll send you back to billing for that.',
  [['Handoff count','1','39'],['Plan comparisons','1','0'],['Recommendation at zero pages','5K','None']]]
};
if(typeof module!=='undefined'&&module.exports){module.exports={price,plans,usage,credit,tests};return;}
const root=document.querySelector('.dc');
if(!root)return;
const panels=[...root.querySelectorAll('.dc-case')],tabs=[...root.querySelectorAll('.dc-tabs a')],mobile=root.querySelector('select');
const line=(key,value)=>'<div class="dc-line"><span>'+key+'</span><b>'+value+'</b></div>';
const action=(name,caption,secondary=false)=>'<button type="button" data-do="'+name+'" class="'+(secondary?'dc-alt':'dc-main')+'">'+caption+'</button>';
const previews={sample:[9466,'5K'],even:[17500],up:[25000],zero:[0,'25K'],read:[20,5],write:[10,15]};
const avatars={Quinn:'Q',Riley:'R',Dana:'D',Dealer:'D','AI buyer':'AI','Billing service':'B','Quote service':'S','Test runner':'T','Summit Assist':'S'};
const say=([who,msg])=>'<div class="dc-turn"><span aria-hidden="true">'+avatars[who]+'</span><div><b>'+who+'</b><p>'+msg+'</p></div></div>';
const states=new Map();
function paint(p){
 const form=p.querySelector('form'), field=name=>form.elements.namedItem(name),value=name=>field(name).value,num=name=>Number(value(name));
 const state=states.get(p),stage=state.stage;
 const chat=p.querySelector('.dc-follow');
 if(chat){
  const url=new URL(chat.href);
  const fields={pricing:['desks','extra'],handoff:['pages','plan'],metering:['input-tokens','output-tokens'],'invoice-credit':['credit-case']}[p.id];
  for(const name of fields)url.searchParams.set(name,value(name));
  chat.href=url.href;
  chat.textContent=p.id==='metering'?'Ask Riley about this mix at list rates →':p.id==='invoice-credit'?'Ask Riley about the original claim →':p.id==='pricing'?'Ask Quinn about this estimate →':'Ask Riley about this usage →';
 }
 const dollarsLeft=x=>dollars(Math.max(0,x));
 let talk=[],rows=[],trace=[],actions='',label='',amount='',blurb='',warn=false,chart='',badge='';
 const metric=(l,a,b)=>{label=l;amount=a;blurb=b};
 for(const input of form.querySelectorAll('input[type=range]')){
  const text=count(+input.value)+(input.id.endsWith('tokens')?' million':input.id==='growth'?'%':'');
  input.previousElementSibling.textContent=text;
  input.setAttribute('aria-valuetext',text+(input.id==='pages'?' pages':''));
  input.style.setProperty('--progress',(100*Number(input.value)/input.max)+'%');
 }
 for(const b of form.querySelectorAll('[data-example]')){
  const [first,second]=previews[b.dataset.example];
  const active=p.id==='handoff'?num('pages')===first&&(!second||second===value('plan')):num('input-tokens')===first&&num('output-tokens')===second;
  b.setAttribute('aria-pressed',String(active));
 }
 if(p.id==='handoff'){
  const n=num('pages'),plan=value('plan'),{small,large,diff,best}=plans(n);
  p.dataset.expected=[small,large].join(',');
  const current=plan==='5K'?small:large,over=current-(plan==='5K'?4900:19900);
  const recommendation=best?(best===plan?'Keep the ':'Switch to the ')+best+' plan':'Both plans cost the same';
  metric(best?'Monthly cost difference':'Monthly price on either plan',dollars(best?diff:small),recommendation+'. '+(!best?'There’s no price reason to switch.':best===plan?'Switching would cost more.':'The customer must agree before the next billing period.'));
  chart=[['5K',small],['25K',large]].map(([name,v])=>'<div class="dc-bar">'+line(name+' plan'+(plan===name?' · current':''),dollars(v))+'<div><i style="width:'+100*v/Math.max(small,large)+'%;background:'+(best===name?'#08776b':'#7799cf')+'"></i></div></div>').join('');
  rows=[['Current plan overage',dollars(over)],['Break-even point','17,500 pages']];
  talk=[['Dealer','We printed '+count(n)+' pages. Should we change plans?'],['Riley','Your estimated bill is '+dollars(current)+', including '+dollars(over)+' in overages. Quinn can compare the plans.'],['Quinn',best?recommendation+'. It costs '+dollars(diff)+' less at that volume.':'Both cost $199.00. I’d stay on your plan.']];
  trace=[['check_print_usage',count(n)+' pages · '+plan],['transfer_to_agent','Riley → Quinn'],['check_print_plan_options',recommendation],['change_print_plan','No plan change']];
 }else if(p.id==='pricing'){
  const q=num('desks'),x=num('extra'),{list,volume,net,tier,review}=price(q,x),cap=price(q,5);
  p.dataset.expected=net;
  const reason=net>5000000?(x>5?'Both approval limits apply.':'The total exceeds $50,000.'):'The extra discount exceeds 5%.';
  const alt=x>5&&!cap.review;
  warn=review;
  metric('Estimate before tax',dollars(net),review?'Manager review required. '+reason:'Within pricing policy. The buyer still decides whether to purchase.');
  rows=[['List price',dollars(list)],['Volume discount · '+tier+'%','−'+dollars(list-volume)],['Extra discount · '+x+'%','−'+dollars(volume-net)],['Maximum extra without review',cap.review?'Order needs review':'5%']];
  if(alt)actions=action('counter','Try 5% instead · '+dollars(cap.net),true);
  const dx=price(49,x).net-price(50,x).net;
  talk=[['Dealer','Can you price '+q+' desks'+(x?' with an extra '+x+'% off':'')+'?'],['Quinn',review?reason+(alt?' At 5%, the estimate is '+dollars(cap.net)+' and fits our limits.':' A manager has to review this order.'):(q<51?'At the same extra discount, 50 desks cost '+dollars(dx)+' less than 49. The volume discount rises from 5% to 10%.':'The price is within policy.')]];
  trace=[['calculate_quote',q+' × $549'],['Volume tier',tier+'% across all units'],['Extra concession',dollars(volume-net)],['Approval check',review?'Hold for manager':'Within limits'],['Buyer acceptance','No quote sent']];
 }else if(p.id==='metering'){
  const n=num('input-tokens'),m=num('output-tokens'),a=usage(n,m),disc=num('contract'),terms=usage(n,m,disc),growth=num('growth');
  const forecast=usage(n*(1+growth/100),m*(1+growth/100),disc);
  p.dataset.expected=a.bill;
  metric('Monthly bill at list rates',dollars(a.bill),a.over?dollars(a.over)+' above the $250 commitment.':dollarsLeft(25000-a.amount)+' of prepaid credit remains.');
  rows=[['Input · $4 per million',dollars(400*n)],['Output · $16 per million',dollars(1600*m)],['Usage before commitment',dollars(a.amount)],['Prepaid credit used',dollars(Math.min(a.amount,25000))],['Overage',dollars(a.over)]];
  talk=[['Dealer','What would '+(n+m)+' million tokens cost us?'],['Riley','At list rates, '+m+' million output tokens cost '+dollars(1600*m)+'. Each output token costs four times as much as an input token. '+(a.over?'You’ve used all the prepaid credit.':'Usage fits within the commitment.')]];
  form.querySelector('[data-forecast]').innerHTML=[['Modeled bill after '+disc+'% usage discount',dollars(terms.bill)],['Illustrative model cost',dollars(terms.cost)],['Bill less model cost',dollars(terms.bill-terms.cost)],['Margin before other costs',((1-terms.cost/terms.bill)*100).toFixed(1)+'%'],['Forecast bill · same mix',dollars(forecast.bill)]].map(t=>line(...t)).join('')+'<p>'+(forecast.over?'Compare a larger commitment with '+dollars(forecast.over)+' in forecast overage before renewing.':'This forecast fits the existing commitment.')+'</p>';
  trace=[['Input / output mix',n+'M / '+m+'M'],['Rate calculation',dollars(a.amount)],['Minimum monthly bill','$250.00'],['Invoice preview basis','List rates only']];
 }else if(p.id==='invoice-credit'){
  const key=value('credit-case'),{requested,prior,balance,cap,repeat}=credit(key),eligible=!balance&&!cap&&!repeat;
  const approved=eligible&&stage>0,duplicate=repeat||stage===2;
  const due=7469-(approved?requested:0);
  warn=balance||cap;
  p.dataset.applied=String(approved);
  metric('Sample balance due',dollars(due),duplicate?'Duplicate stopped. The balance stays the same.':warn?'Refer the full request to a specialist.':approved?'Sample credit applied once. Try the same request again.':'A $30 credit would leave $44.69. Wait for the customer’s approval.');
  rows=[['Starting balance','$74.69'],['Prior phone credits',dollars(prior)],['Requested credit',dollars(requested)],['Balance check',balance?'Over balance':'Within balance'],['$100 cumulative limit',duplicate?'No new credit':cap?'Exceeded':'Within limit'],['Consent',approved?'Simulated':eligible?'Pending':'No new action']];
  if(eligible&&stage<2)actions=action(approved?'duplicate':'consent',approved?'Repeat request':'Approve sample credit');
  talk=[['Dealer','Can I get '+dollars(requested)+' back for the damage?'],['Riley',duplicate?'That credit is already on the invoice.':balance?'That’s above the balance and our credit limit. I’ll refer it for review.':cap?'Only $20 remains under my limit. A specialist needs to review the request.':approved?'The sample balance is now $44.69.':'That would reduce the balance to $44.69. Do I have your approval?']];
  trace=[['preview_credit',dollars(requested)+' requested'],['Invoice, amount and reason',duplicate?'Repeat recognized':'New request'],['Balance and credit cap',warn?'Escalate':'Within limits'],['issue_credit',approved?'One simulated credit':'No credit issued']];

 }else if(p.id==='purchasing'){
  const k=value('order'),q=k==='large'?120:50,x=k==='review'?6:k==='standard'?3:0;
  const {net,review}=price(q,x),approved=state.approved;
  const held=review&&!approved;
  const steps=['get_catalog','price_order','request_quote','get_quote_status'];
  const names=['Look up catalog','Calculate price','Simulate quote request','Check quote status'];
  const status=held?'Manager review':'Ready for dealer';
  metric('Simulated quote',stage<1?'Start with the catalog':stage===1?'$549 per desk':dollars(net),[
   'An AI buyer can research an order before it requests a quote.',
   'The catalog returns a sit-stand desk and its volume tiers.',
   review?'These terms need manager approval.':'These terms are within the pricing limits.',
   'The request has a reference. A retry can find the same quote.',
   held?'The dealer cannot accept until a manager approves the price.':'Only the dealer can accept via the signed review link.',
   'The buyer agent cannot accept. The dealer retains the decision.'
  ][stage]);
  rows=[['Purchase',q+' desks · '+x+'% extra'],['Executed sample steps',Math.min(4,stage)+' of 4'],['Price status',stage<3?'No quote':status],['Buyer acceptance','Reserved for dealer']];
  warn=stage===4&&held;
  if(stage<4)actions=action('step',names[stage]);
  if(stage===4)actions=held?action('approve-price','Simulate manager approval')+action('decline-price','Simulate manager rejection',true):action('blocked','Ask AI to accept');
  if(stage>=5)actions=action('restart','Replay walkthrough',true);
  if(stage===6){blurb='A manager declined the terms. The request goes to a sales representative.';rows[2][1]='Declined';warn=true;}
  talk=[['Dealer','Get a price for '+q+' desks. Leave the purchase to me.'],['AI buyer',stage===6?'The request needs revised terms. No purchase was made.':stage<2?'I’ll check the catalog and price the order.':stage<=3?'The estimate is '+dollars(net)+' before tax.':held?'The discount or order value needs a manager’s review.':'You have the final decision. I can check status, but I can’t place the order.']];
  trace=steps.map((tool,i)=>[tool,stage<=i?'Waiting':[q+' desks',dollars(net),'One example reference',stage===6?'With sales rep':status][i]]);
  trace.push(['Acceptance',stage===5?'Blocked · no such tool':'Dealer only']);
 }else if(p.id==='recovery'){
  const choice=value('retry'),denied=stage===2,attempted=stage>=3,paid=attempted&&choice!=='declined',closed=paid&&choice!=='other';
  warn=denied||attempted&&!closed;
  metric('Invoice balance',paid?'$0.00':'$199.00',denied?'The customer declined. Riley stops the manual retry.':closed?'Payment recovered. No other failed payments remain, so the case closes.':paid?'Invoice paid. A second failed payment keeps the case open.':attempted?'The retry failed. A billing specialist keeps the case open.':stage===1?'Riley needs permission to retry $199.00.':'Stripe reports a failure. The billing case stays open.');
  rows=[['Salesforce case',closed?'Resolved':'Open'],['Manual retry permission',denied?'Declined':attempted?'Granted':'Pending'],['Retry attempts',attempted?'1':'0'],['Other failed payments',paid?(closed?'None':'1 remaining'):'Unchecked']];
  actions=stage===0?action('step','Review $199 retry'):stage===1?action('retry','Consent to sample retry')+action('stop','Decline',true):stage===3?action('replay','Replay the same event',true):action('restart','Start again',true);
  if(stage===4)rows.push(['Duplicate event','Ignored']);
  talk=[['Dealer','I updated my card in the billing portal. What happens next?'],['Riley',denied?'I won’t retry the payment now.':!attempted?'May I retry the $199.00 payment using the card on file?':paid?'This invoice is paid.'+(closed?' There are no other failed payments.':' Another invoice still needs attention.'):'It didn’t go through. The case is still open.']];
  trace=[['invoice.payment_failed','Find or open one case'],['check_invoice_status','$199.00 due'],['retry_card_payment',attempted?'One simulated retry':denied?'Stopped':'Awaiting consent'],['Stripe event',paid?'invoice.paid':attempted?'invoice.payment_failed':'Waiting'],['Salesforce',closed?'Close case':'Keep open']];
  if(stage===4)trace.push(['Same event ID','Ignored · no second action']);
 }else{
  const selected=value('test'),[who,ask,agent,ok,bad,checks]=tests[selected],fail=stage===1,history=selected==='routing';
  const observed=checks.map(([l,expect,other])=>[l,expect,fail?other:expect]);
  const good=observed.filter(([,e,o])=>o===e).length;
  warn=good<checks.length;
  badge=history?'Historical text checks':'Illustrative evaluation';
  metric(history?'Comparison result':'Local checks passed',history?(fail?'39 transfers':'1 transfer'):good+' / '+checks.length,warn?'Hold for review. '+observed.filter(([,e,o])=>e!==o).map(([l])=>l).join(' · ')+'.':history?'Quinn completed the comparison after one handoff.':'The sample matches the expected tool use and customer outcome.');
  rows=observed.map(([l,e,o])=>[l,(e===o?'Pass · ':'Flag · ')+o]);
  actions=action('toggle',history?(fail?'Show after fix':'Show original failure'):(fail?'Restore expected behavior':'Introduce a failure'),true);
  talk=[[who,ask],[agent,fail?bad:ok]];
  trace=observed.map(([l,e,o])=>['Expected · '+l,e]);
  if(history)trace.push(['Source','Dec 15 · ElevenLabs text tests'],['Before','39 transfers · 0 comparisons'],['After · two chats','1 transfer each · 1 comparison each'],['Scope','Zero usage · no plan change']);
  else trace.push(['Source','Simulated responses and tool events'],['Evidence','No hosted test runs here']);
 }
 p.querySelector('[data-talk]').innerHTML=talk.map(say).join('');
 p.querySelector('[data-trace]').innerHTML=trace.map(v=>line(...v)).join('');
 const out=p.querySelector('[data-result]');
 out.classList.toggle('dc-warn',warn);
 out.innerHTML='<h3>'+label+'</h3><div class="dc-number">'+amount+'</div><p class="dc-verdict">'+blurb+'</p>'+chart+rows.map(v=>line(...v)).join('');
 if(badge)p.querySelector('.dc-result-label').textContent=badge;
 const actionsBox=p.querySelector('[data-actions]'),focus=actionsBox.contains(document.activeElement);
 actionsBox.innerHTML=actions;
 if(focus)(actionsBox.querySelector('button')||p.querySelector('input:checked')).focus({preventScroll:true});
 p.dispatchEvent(new Event('casechange'));
}
function init(p){states.set(p,{stage:0,approved:false});paint(p)}
function example(p,key){
 const form=p.querySelector('form'),[a,b]=previews[key];
 if(p.id==='handoff'){
  form.elements.namedItem('pages').value=a;
  if(b)form.elements.namedItem('plan').value=b;
 }else {
  form.elements.namedItem('input-tokens').value=a;
  form.elements.namedItem('output-tokens').value=b;
 }
 init(p);
}
panels.forEach((p,i)=>{
 const f=p.querySelector('form');
 p.setAttribute('role','tabpanel');
 f.addEventListener('submit',e=>e.preventDefault());
 f.addEventListener('input',()=>{init(p);window.portfolioEvent?.('demo',p.id)});
 p.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.classList.contains('dc-reset')){f.reset();const details=f.querySelector('details');if(details)details.open=false;init(p);return}
  if(b.dataset.example||b.dataset.do)window.portfolioEvent?.('demo',p.id);
  if(b.dataset.example){example(p,b.dataset.example);return}
  if(!b.dataset.do)return;
  const st=states.get(p);
  switch(b.dataset.do){
   case 'counter':f.elements.namedItem('extra').value='5';break;
   case 'step':case 'blocked':case 'consent':case 'duplicate':st.stage++;break;
   case 'approve-price':st.approved=true;break;
   case 'decline-price':st.stage=6;break;
   case 'restart':init(p);return;
   case 'stop':st.stage=2;break;
   case 'retry':st.stage=3;break;
   case 'replay':st.stage=4;break;
   case 'toggle':st.stage=1-st.stage;break;
  }
  paint(p);
 });
 tabs[i].setAttribute('role','tab');
 tabs[i].addEventListener('keydown',e=>{
  const j={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
  if(j!==undefined){e.preventDefault();tabs[j].click();tabs[j].focus({preventScroll:true})}
 });
 init(p);
});
function choose(id,scroll){
 if(id==='zero-usage'){example(panels[0],'zero');id='handoff';history.replaceState(null,'','#handoff')}
 if(id==='price-title')id='pricing';
 const idx=Math.max(0,panels.findIndex(p=>p.id===id));
 mobile.value=panels[idx].id;
 panels.forEach((p,i)=>{
  p.hidden=i!==idx;tabs[i].tabIndex=i===idx?0:-1;tabs[i].setAttribute('aria-selected',String(i===idx));
 });
 if(scroll)root.querySelector('.dc-shell').scrollIntoView({behavior:'instant',block:'start'});
}
function go(id,focus=false){
 if(location.hash!=='#'+id)history.pushState(null,'','#'+id);
 choose(id,true);
 if(focus)(mobile.offsetWidth?mobile:tabs.find(t=>t.tabIndex===0)).focus({preventScroll:true});
}
mobile.addEventListener('change',()=>go(mobile.value));
root.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');
 if(a&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){e.preventDefault();go(a.hash.slice(1),a.closest('.dc-browse')!==null)}
});
const route=()=>choose(location.hash.slice(1),['#price-title','#zero-usage',...tabs.map(a=>a.hash)].includes(location.hash));
window.addEventListener('hashchange',route);
window.addEventListener('pageshow',route);
route();
})();
