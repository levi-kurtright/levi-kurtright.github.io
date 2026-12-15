const viewer=get('viewer'), picture=get('full-diagram'), pane=viewer.querySelector('.canvas');
let zoom=1,previous;
function resizeImage(factor,reset=false){
  const cx=(pane.scrollLeft+pane.clientWidth/2)/(picture.offsetWidth||1);
  const cy=(pane.scrollTop+pane.clientHeight/2)/(picture.offsetHeight||1);
  zoom=Math.max(1,Math.min(5,factor));
  const ratio=(picture.naturalWidth/picture.naturalHeight)||2;
  const fit=Math.min(pane.clientWidth-24,(pane.clientHeight-20)*ratio);
  picture.style.width=Math.max(1,fit*zoom)+'px';
  get('smaller').disabled=zoom<=1;get('larger').disabled=zoom>=5;
  pane.scrollLeft=reset?0:cx*picture.offsetWidth-pane.clientWidth/2;
  pane.scrollTop=reset?0:cy*picture.offsetHeight-pane.clientHeight/2;
}
if(viewer.showModal){
  document.querySelectorAll('a.expand,a.image-open').forEach(el=>el.addEventListener('click',e=>{
    if(e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return;
    e.preventDefault();
    const parent=el.closest('figure'), img=parent.querySelector('img');
    previous=parent.querySelector('.expand');
    get('viewer-title').textContent=parent.querySelector('h3').textContent;
    picture.alt=img.alt;
    picture.onload=()=>{if(viewer.open)resizeImage(pane.clientWidth<700?Math.min(5,Math.max(1,1000/pane.clientWidth)):1,true)};
    viewer.showModal();picture.src=img.src;
    if(picture.complete)picture.onload();
    get('done').focus({preventScroll:true});
  }));
  get('smaller').onclick=()=>resizeImage(zoom/1.4);
  get('larger').onclick=()=>resizeImage(zoom*1.4);
  get('fit').onclick=()=>resizeImage(1,true);
  get('done').onclick=()=>viewer.close();
  viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});
  viewer.addEventListener('close',()=>previous?.focus({preventScroll:true}));
  window.addEventListener('resize',()=>{if(viewer.open)resizeImage(zoom,true)});
}
