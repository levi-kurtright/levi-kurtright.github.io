// Independent, browser-only illustration of a single desk line in the demo catalog.
function examplePrice(n,discount) {
  const tier=n>=200?15:n>=50?10:5;
  const cents=54900*n;
  const afterVolume=cents*(100-tier)/100;
  const total=Math.round(cents*(100-tier)*(100-discount)/10000);
  return {tier,cents,afterVolume,total,byAmount:total>5000000,byDiscount:discount>5};
}
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
function dollars(cents){return usd.format(cents/100)}
function showPricing(){
  const target=id=>document.getElementById(id);
  const read=name=>Number(document.querySelector('input[name="'+name+'"]:checked').value);
  const change=(id,value)=>target(id).textContent=value;
  const n=read('desks'),e=read('extra');
  const {tier,cents,afterVolume,total,byAmount,byDiscount}=examplePrice(n,e);
  change('order',n+' desks at list price');
  change('list',dollars(cents));
  change('tier','Volume discount · '+tier+'%');
  change('tier-value',dollars(afterVolume-cents).replace('-','−'));
  change('reduction','Extra discount · '+e+'%');
  change('extra-value',dollars(total-afterVolume).replace('-','−'));
  change('total',dollars(total));
  const review=byAmount||byDiscount;
  target('route').parentElement.classList.toggle('review',review);
  change('route',review?'Manager review required':'Within policy');
  const gap=dollars(examplePrice(49,e).total-examplePrice(50,e).total);
  let detail='The volume rate doubles at 50. At the same extra discount, 50 desks cost '+gap+' less than 49.';
  if(byDiscount&&byAmount) detail='Both limits apply. The extra discount exceeds 5% and the total exceeds $50,000.';
  else if(byDiscount) detail='The extra '+e+'% exceeds the 5% limit. A manager must approve it before the buyer can accept.';
  else if(byAmount) detail='The discount is within policy. The order exceeds $50,000 before tax, so a manager must review it.';
  change('why',detail);
}
document.querySelector('.selectors').addEventListener('change',showPricing);
showPricing();
function printEstimate(){
  const n=Number(get('pages').value);
  const current=document.querySelector('input[name="plan"]:checked').value;
  const over5=Math.round(Math.max(0,n-5000)*12/10);
  const over25=Math.round(Math.max(0,n-25000)*9/10);
  const small=4900+over5,large=19900+over25,preferred=small<large?'5K':'25K';
  put('page-count',n.toLocaleString('en-US'));
  get('pages').setAttribute('aria-valuetext',n.toLocaleString('en-US')+' pages');
  put('overage-label','Riley · Overage on '+current);
  put('overage',dollars(current==='5K'?over5:over25));put('small',dollars(small));put('large',dollars(large));put('saving',dollars(Math.abs(small-large)));
  put('advice',small===large?'Both plans cost the same':'Quinn recommends '+(current===preferred?'keeping ':'switching to ')+preferred);
  put('plan-detail',small===large?'At 17,500 pages, both plans cost $199.00. The dealer can keep the current plan.':current===preferred?'The current plan already costs less. The dealer can stay on '+current+'.':'The dealer decides. Any approved change starts next billing period.');
  document.querySelectorAll('.presets button').forEach(b=>b.setAttribute('aria-pressed',String(n===Number(b.dataset.value)&&(!b.dataset.plan||current===b.dataset.plan))));
}
get('pages').addEventListener('input',printEstimate);
document.querySelectorAll('input[name="plan"]').forEach(input=>input.addEventListener('change',printEstimate));
document.querySelectorAll('.presets button').forEach(b=>b.addEventListener('click',()=>{
  if(b.dataset.plan)document.querySelector('input[name="plan"][value="'+b.dataset.plan+'"]').checked=true;
  get('pages').value=b.dataset.value;printEstimate();
}));
function usageBill(){
  const n=Number(get('input-tokens').value),m=Number(get('output-tokens').value);
  const total=400*n+1600*m,credit=25000;
  put('in-count',n+' million');put('out-count',m+' million');
  get('input-tokens').setAttribute('aria-valuetext',n+' million tokens');
  get('output-tokens').setAttribute('aria-valuetext',m+' million tokens');
  put('in-usd',dollars(n*400));put('out-usd',dollars(m*1600));
  put('prepaid',dollars(Math.min(total,credit)));put('due',dollars(Math.max(0,total-credit)));
  put('credit',total<credit?dollars(credit-total)+' in credit left':'Prepaid credit fully used');
  put('spend','The monthly bill is '+dollars(Math.max(credit,total))+' before tax.');
  get('spend').parentElement.classList.toggle('review',total>credit);
}
for (const id of ['input-tokens','output-tokens'])get(id).addEventListener('input',usageBill);
printEstimate();usageBill();
// Illustrative data only. All amounts are in cents.
const credits = {
  eligible:{amount:3000,prior:2500},repeat:{amount:2500,prior:2500},
  limit:{amount:3000,prior:8000},
  balance:{amount:9000,prior:2500}
};
let selectedCredit='eligible', creditStage='preview';
const creditAction=get('credit-act');
function showCredit(){
  const {amount,prior}=credits[selectedCredit];
  const opening=7469;
  const overBalance=amount>opening,overLimit=amount+prior>10000;
  const blocked=overBalance||overLimit;
  const applied=!blocked && creditStage!=='preview';
  const due=applied?opening-amount:opening;
  put('prior-credit',dollars(prior));
  put('ask-credit',dollars(amount));
  put('now-due',dollars(due));
  get('credit-decision').parentElement.classList.toggle('review',blocked);
  creditAction.hidden=blocked||selectedCredit==='repeat';
  creditAction.parentElement.hidden=false;
  creditAction.textContent=applied?'Repeat request':'Approve sample credit';
  let heading='Waiting for sample approval';
  let detail='A '+dollars(amount)+' credit would leave '+dollars(opening-amount)+' due. The invoice stays at '+dollars(opening)+' until the dealer agrees.';
  if(selectedCredit==='repeat'){
    heading='Repeat recognized';
    detail='The original $25 credit already reduced the balance. The same request cannot lower it again.';
  }else if(blocked){
    heading='Refer to a billing specialist';
    detail=overBalance?'The request exceeds the outstanding balance by '+dollars(amount-opening)+'. Riley leaves the invoice unchanged.':'The earlier credit leaves '+dollars(10000-prior)+' of the $100 phone limit. Riley refers the full request for review.';
  } else if(creditStage==='approved'){
    heading='Sample credit applied';
    detail='The dealer approved '+dollars(amount)+'. The new balance is '+dollars(due)+'. Try repeating the same request.';
  } else if(creditStage==='repeat'){
    heading='Repeat recognized';
    detail='The invoice, amount and reason match the existing credit note. The balance stays at '+dollars(due)+'.';
  }
  put('credit-decision',heading);put('credit-reason',detail);
}
document.querySelectorAll('[name="credit-case"]').forEach(input=>{
  if(input.checked)selectedCredit=input.value;
  input.addEventListener('change',()=>{
    selectedCredit=input.value;creditStage='preview';showCredit();
  });
});
creditAction.addEventListener('click',()=>{
  if(creditAction.hidden)return;
  creditStage=creditStage==='preview'?'approved':'repeat';
  showCredit();
});
get('credit-reset').addEventListener('click',()=>{
  selectedCredit='eligible';creditStage='preview';
  document.querySelector('[name="credit-case"][value="eligible"]').checked=true;
  showCredit();
});
showCredit();



if(location.hash==='#zero-usage'){document.querySelector('.presets button[data-value="0"]').click();history.replaceState(null,'','#handoff');routeTo()}
