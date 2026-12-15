const menu = document.querySelector('button.menu');
const nav = document.querySelector('nav');
function navigation(open) {
  menu.setAttribute('aria-expanded',String(open));
  nav.classList.toggle('expanded',open);
}
menu.addEventListener('click',()=>{
  navigation(!nav.classList.contains('expanded'));
  if(nav.classList.contains('expanded'))nav.querySelector('a').focus({preventScroll:true});
});
document.addEventListener('click',e=>{if(!menu.contains(e.target))navigation(false)});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && nav.classList.contains('expanded')){navigation(false);menu.focus()}
});
document.addEventListener('focusin',e=>{if(!nav.contains(e.target)&& !menu.contains(e.target))navigation(false)});
// Route links to individual panels without breaking browser Back or native anchors.
const sets=[];
const aliases={'lab-title':'ai-lab','quote-to-cash':'architecture',approach:'architecture','h-quinn':'quinn','h-riley':'riley','price-title':'pricing'};
for(const set of document.querySelectorAll('.panel-set')){
  const bar=set.querySelector('.switches');
  const tabs=Array.from(bar.children), panels=tabs.map(t=>document.getElementById(t.hash.slice(1)));
  function select(i){
    tabs.forEach((tab,k)=>{
      tab.setAttribute('aria-selected',String(i===k));tab.tabIndex=i===k?0:-1;
      panels[k].hidden=i!==k;
    });
  }
  function switchTo(i){
    select(i);
    history.replaceState(null,'',tabs[i].hash);
    tabs[i].focus({preventScroll:true});
    if (bar.getBoundingClientRect().top < document.querySelector('header').offsetHeight) set.scrollIntoView();
  }
  bar.setAttribute('role','tablist');
  tabs.forEach((tab,i)=>{
    tab.setAttribute('role','tab');tab.id='tab-'+panels[i].id;
    tab.setAttribute('aria-controls',panels[i].id);
    panels[i].setAttribute('role','tabpanel');panels[i].setAttribute('aria-labelledby',tab.id);panels[i].tabIndex=0;
    tab.addEventListener('click',event=>{
      if(event.ctrlKey||event.shiftKey||event.metaKey||event.altKey)return;
      event.preventDefault();switchTo(i);
    });
    tab.addEventListener('keydown',event=>{
      const position={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if(position!==undefined){event.preventDefault();switchTo(position)}
    });
  });
  select(0);
  sets.push({set,panels,select});
}
function routeTo(){
  const id=location.hash.slice(1);
  if(!id)return;
  const target=document.getElementById(aliases[id]||id);
  if(!target)return;
  for(const group of sets){
    const i=group.panels.indexOf(target);
    if(i>=0){group.select(i);group.set.scrollIntoView({block:'start',behavior:'instant'});return}
  }
  if(target.matches('details'))target.open=true;
  if(target.matches('details')||aliases[id])target.scrollIntoView({block:'start',behavior:'instant'});
}
window.addEventListener('hashchange',routeTo);
window.addEventListener('pageshow',routeTo);
routeTo();
const get=id=>document.getElementById(id);
const put=(id,v)=>{get(id).textContent=v};
document.addEventListener('click',e=>{
  const a=e.target.closest('a');
  if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!a.hash)return;
  if(a.pathname===location.pathname&&a.hash===location.hash)routeTo();
});
