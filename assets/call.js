// The example call is scripted, with no audio capture or links to the private services.
const steps=Array.from(document.querySelectorAll('.responses article'));
const cues=Array.from(document.querySelectorAll('.indicators button'));
const advance=document.getElementById('advance');
let current=0;
function showStep(i){
  current=i;
  steps.forEach((el,n)=>{el.hidden=i!==n;cues[n].setAttribute('aria-pressed',String(i===n))});
  advance.querySelector('span').textContent=['Hand off to Quinn','See the decision','Replay example'][i];
}
cues.forEach((el,i)=>el.addEventListener('click',()=>showStep(i)));
advance.addEventListener('click',()=>showStep((current+1)%steps.length));
showStep(0);
document.querySelector('.callsteps').hidden=false;
