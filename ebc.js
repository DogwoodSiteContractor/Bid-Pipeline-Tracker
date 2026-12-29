/* Compact Build tab (HeavyBid-style): two short header rows, the bid item list shows full names and can be resized,
   bid item / activity / production on tight labelled rows, the resource table gets the rest of the height. Developer switch for now. */
const EBC={k:'bp.ebc',wk:'bp.ebw'};
function ebcOn(){try{return isDev()&&localStorage.getItem(EBC.k)==='1'}catch(e){return false}}
function ebcBtn(){return isDev()?`<button class="btn sm ghost${ebcOn()?' on':''}" data-ebc-tog title="Developer preview: compact Build layout">▤ Compact${ebcOn()?' ✓':''}</button>`:''}
function ebcSync(){const H=document.documentElement;const on=ebcOn()&&!!document.querySelector('#main #eb')&&window.innerWidth>900;H.classList.toggle('ebc',on);
  if(on){let w=0;try{w=+localStorage.getItem(EBC.wk)||0}catch(e){}H.style.setProperty('--ebw',(w||400)+'px')}return on}
// the page-lock fitter: same as before, but sets the compact class first and allows a shorter work area
ebFit=function(){const eb=$('#eb')||$('#bal-fit');const H=document.documentElement;const c=ebcSync();
  if(!eb||window.innerWidth<=(c?900:1180)){H.classList.remove('eb-lock');if(eb)eb.style.height='';return}
  H.classList.add('eb-lock');if(window.scrollY)window.scrollTo(0,0);
  const top=eb.getBoundingClientRect().top;const h=window.innerHeight-top-(c?8:14);
  if(h>=(c?300:440))eb.style.height=h+'px';else{eb.style.height='';H.classList.remove('eb-lock')}};
new MutationObserver(()=>{if(!document.querySelector('#main #eb'))document.documentElement.classList.remove('ebc')}).observe(document.getElementById('main')||document.body,{childList:true});
document.addEventListener('click',e=>{const t=e.target.closest('[data-ebc-tog]');if(!t)return;try{localStorage.setItem(EBC.k,ebcOn()?'0':'1')}catch(er){}render();toast(ebcOn()?'Compact Build layout on (only you see this switch)':'Compact Build layout off')});
// clicking the full name in the outline edits it
document.addEventListener('mousedown',e=>{const t=e.target.closest('html.ebc .eo-dt');if(!t)return;const i=t.parentElement.querySelector('.eo-d');if(i){e.preventDefault();i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(er){}}});
// keep the full-name text in step while typing
document.addEventListener('input',e=>{const t=e.target;if(!t.classList||!t.classList.contains('eo-d'))return;const sp=t.parentElement.querySelector('.eo-dt');if(sp)sp.textContent=t.value});
// drag the list's right edge to resize it
document.addEventListener('pointerdown',e=>{if(!document.documentElement.classList.contains('ebc'))return;const eb=e.target.closest('#eb');const L=eb&&eb.querySelector(':scope>.eb-left');if(!L)return;const r=L.getBoundingClientRect();if(e.clientX<r.right-6||e.clientX>r.right+14)return;
  e.preventDefault();const H=document.documentElement;H.classList.add('ebc-drag');const mv=m=>{const w=Math.max(240,Math.min(640,Math.round(m.clientX-r.left)));H.style.setProperty('--ebw',w+'px');try{localStorage.setItem(EBC.wk,w)}catch(er){}};
  const up=()=>{H.classList.remove('ebc-drag');removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)});
document.addEventListener('pointermove',e=>{const H=document.documentElement;if(!H.classList.contains('ebc')||H.classList.contains('ebc-drag'))return;const eb=e.target.closest&&e.target.closest('#eb');const L=eb&&eb.querySelector(':scope>.eb-left');const r=L&&L.getBoundingClientRect();H.classList.toggle('ebc-edge',!!r&&e.clientX>=r.right-6&&e.clientX<=r.right+14)});
