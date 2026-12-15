// The public endpoint takes a fixed scenario and numeric inputs only. No customer identifiers.
(() => {
  const dollars=c=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(c/100);
  const api='https://levi-pricing-lab.pages.dev/v1/';
  const selected=name=>document.querySelector('input[name="'+name+'"]:checked').value;
  function scenario(id){
    if(id==='pricing')return 'order/'+selected('desks')+'/'+selected('extra');
    if(id==='handoff')return 'print/'+get('pages').value;
    if(id==='metering')return 'usage/'+get('input-tokens').value+'/'+get('output-tokens').value;
    return 'credit/'+selected('credit-case');
  }
  const el=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;return e};
  const duration=n=>n<1000?n+' ms':(n/1000).toFixed(2)+' s';
  function report(id,payload,box){
    const {result:r,at,elapsed}=payload;
    const rows=el('div','');rows.className='checks';
    const step=(name,value,time)=>{
      const row=el('div','');row.append(el('span',name),el('strong',value),el('small',duration(time)));rows.append(row)
    };
    let title,summary;
    if(id==='pricing'){
      step('Summit estimate',dollars(r.estimate.net),r.estimate.ms);
      step('Salesforce Revenue Cloud',dollars(r.rca.net),r.rca.ms);
      step('Stripe invoice preview',dollars(r.stripe.net),r.stripe.ms);
      title=r.match?'All three totals match':'Pricing difference detected';
      const rule=r.estimate.review?'Under Summit policy a manager would need to review this order.':'This order falls within Summit’s approval limits.';
      summary=(r.stripe.coupon?'Stripe applied the existing discount coupon to its catalog price.':'Stripe applied Revenue Cloud’s adjustment to its list price. This checks the invoice math.')+' '+rule;
      if(r.estimate.builtin)summary+=' Summit used its backup catalog.';
      if(!r.match)box.classList.add('caution');
    }else if(id==='handoff'){
      step('Stripe price catalog','2 plans',r.ratesMs);
      step('5K invoice preview',dollars(r.small.net),r.small.ms);
      step('25K invoice preview',dollars(r.large.net),r.large.ms);
      const saving=Math.abs(r.small.net-r.large.net);
      title=saving?(r.small.net<r.large.net?'5K':'25K')+' saves '+dollars(saving)+' a month':'Both plans cost the same';
      summary='The preview uses the two Stripe plans and your sample page count. The agent conversation is simulated. No subscription changed.';
    }else if(id==='metering'){
      step('Metronome · per million',dollars(r.input)+' in / '+dollars(r.output)+' out',r.meterMs);
      step('Stripe invoice preview',dollars(r.net),r.ms);
      title=r.over?dollars(r.over)+' above the commitment':'Covered by the commitment';
      summary='Summit applied the $250 sample commitment to usage at Metronome’s current rates. Stripe previewed the monthly total. No usage was posted.';
    }else{
      const preview=r.decision==='preview',repeat=r.decision==='repeat';
      step(preview?'Stripe credit preview':'Stripe credit history',preview?dollars(r.after)+' left due':repeat?'Already credited':'Over balance',r.ms);
      title=preview?'Eligible for a $30 credit':repeat?'Duplicate request stopped':'Specialist review required';
      summary=preview?'Stripe returned the proposed balance. The test invoice still has $74.69 due.':repeat?'The service found the existing $25 credit for the same reason on the test invoice. No second credit was issued.':'The request exceeds the test invoice balance. No credit or case was created.';
    }
    const local=box.closest('.dc-case');
    if(id==='pricing'||id==='handoff'||id==='metering'){
      const expected=local.dataset.expected;
      const actual=String(id==='pricing'?r.estimate.net:id==='handoff'?[r.small.net,r.large.net]:r.net);
      if(expected!==actual){
        box.classList.add('caution');
        summary='The instant estimate differs from the sandbox. '+summary;
      }
    }
    const heading=el('div','');heading.className='check-head';
    heading.append(el('b',title),el('small','Live results · '+new Date(at).toLocaleTimeString()+' · '+duration(elapsed)));
    box.replaceChildren(heading,rows,el('p',summary));
  }
  for(const section of document.querySelectorAll('.dc-case')){
    const bar=section.querySelector('.dc-verification');
    if(!bar)continue;
    const button=bar.querySelector('button'),box=bar.querySelector('.dc-response');
    const description=bar.querySelector('.dc-source'),standard=description.textContent;
    let pending=null;
    function clear(){
      pending?.abort();pending=null;
      const sample=scenario(section.id)==='credit/limit', applied=section.dataset.applied==='true';
      button.hidden=sample||applied;
      description.textContent=applied?'The sample credit exists only in this browser. Reset to preview the original invoice in Stripe.':sample?'Sample only. The $80 prior credit is hypothetical. Select another case to check the Stripe test invoice.':standard;
      button.disabled=false;button.textContent='Validate against live systems';
      box.replaceChildren();box.hidden=true;box.classList.remove('caution');
      box.removeAttribute('aria-busy');
    }
    section.addEventListener('casechange',clear);
    clear();bar.hidden=false;
    button.addEventListener('click',async()=>{
      const path=scenario(section.id);
      if(pending||button.hidden||path==='credit/limit')return;
      const task=new AbortController();pending=task;
      const timer=setTimeout(()=>task.abort(),20000);
      button.disabled=true;button.textContent='Checking…';
      box.hidden=false;box.classList.remove('caution');box.setAttribute('aria-busy','true');
      box.textContent='Requesting the current sandbox result…';
      try{
        const response=await fetch(api+path,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:task.signal});
        if(!response.ok)throw Error(response.status===429?'busy':'unavailable');
        const data=await response.json();
        if(pending===task&&path===scenario(section.id)){
          report(section.id,data,box);
          window.portfolioEvent?.('validation',section.id)
        }
      }catch(error){
        if(pending===task){
          box.classList.add('caution');
          box.textContent=error.message==='busy'?'Live checks are at capacity. The instant estimate is still available.':'Live preview unavailable. The sample still works. Try again in a moment.';
        }
      }finally{
        clearTimeout(timer);
        if(pending===task){
          pending=null;button.disabled=false;button.textContent='Validate again';
          box.setAttribute('aria-busy','false');
        }
      }
    });
  }
})();
