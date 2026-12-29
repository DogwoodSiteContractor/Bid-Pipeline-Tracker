/* Compact Build tab (HeavyBid-style): two short header rows, the bid item list shows full names and can be resized,
   bid item / activity / production on tight labelled rows, the resource table gets the rest of the height. This is the Build layout for everyone. */
const EBC={k:'bp.ebc',wk:'bp.ebw'};
function ebcOn(){return true}
function ebcBtn(){return ''}
function ebcSync(){const H=document.documentElement;const on=ebcOn()&&!!document.querySelector('#main #eb')&&window.innerWidth>900;H.classList.toggle('ebc',on);
  if(on){let w=0;try{w=+localStorage.getItem(EBC.wk)||0}catch(e){}H.style.setProperty('--ebw',(w||400)+'px')}return on}
// the page-lock fitter: same as before, but sets the compact class first and allows a shorter work area
// every estimate tab: name + totals on one line, and the Build sub-tabs (Estimate / Bid item setup / Resources) sit on the tab row, so the top never shifts
function ehcSync(){const H=document.documentElement;const eh=document.querySelector('#main .eh');H.classList.toggle('ehc',!!eh);if(!eh)return;
  const st=document.querySelector('#main .eh-subtabs'),tabs=document.querySelector('#main .eh-tabs');if(st&&tabs&&st.parentElement!==tabs)tabs.insertBefore(st,tabs.querySelector('.eh-tabs-r'))}
new MutationObserver(ehcSync).observe(document.getElementById('main')||document.body,{childList:true});
ebFit=function(){ehcSync();const eb=$('#eb')||$('#bal-fit');const H=document.documentElement;const c=ebcSync();
  if(!eb||window.innerWidth<=(c?900:1180)){H.classList.remove('eb-lock');if(eb)eb.style.height='';return}
  H.classList.add('eb-lock');if(window.scrollY)window.scrollTo(0,0);
  const top=eb.getBoundingClientRect().top;const h=window.innerHeight-top-(c?8:14);
  if(h>=(c?300:440))eb.style.height=h+'px';else{eb.style.height='';H.classList.remove('eb-lock')}};
new MutationObserver(()=>{if(!document.querySelector('#main #eb'))document.documentElement.classList.remove('ebc')}).observe(document.getElementById('main')||document.body,{childList:true});
document.addEventListener('click',e=>{const t=e.target.closest('[data-ebc-tog]');if(!t)return;try{localStorage.setItem(EBC.k,ebcOn()?'0':'1')}catch(er){}render();toast(ebcOn()?'Compact Build layout on':'Compact Build layout off — click ▤ Compact to turn it back on')});
// clicking the full name in the outline edits it
document.addEventListener('mousedown',e=>{const t=e.target.closest('html.ebc .eo-dt');if(!t)return;const i=t.parentElement.querySelector('.eo-d');if(i){e.preventDefault();i.focus();try{i.setSelectionRange(i.value.length,i.value.length)}catch(er){}}});
// keep the full-name text in step while typing
document.addEventListener('input',e=>{const t=e.target;if(!t.classList||!t.classList.contains('eo-d'))return;const sp=t.parentElement.querySelector('.eo-dt');if(sp)sp.textContent=t.value});
// drag the list's right edge to resize it
document.addEventListener('pointerdown',e=>{if(!document.documentElement.classList.contains('ebc'))return;const eb=e.target.closest('#eb');const L=eb&&eb.querySelector(':scope>.eb-left');if(!L)return;const r=L.getBoundingClientRect();if(e.clientX<r.right-6||e.clientX>r.right+14)return;
  e.preventDefault();const H=document.documentElement;H.classList.add('ebc-drag');const mv=m=>{const w=Math.max(240,Math.min(640,Math.round(m.clientX-r.left)));H.style.setProperty('--ebw',w+'px');try{localStorage.setItem(EBC.wk,w)}catch(er){}};
  const up=()=>{H.classList.remove('ebc-drag');removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)});
document.addEventListener('pointermove',e=>{const H=document.documentElement;if(!H.classList.contains('ebc')||H.classList.contains('ebc-drag'))return;const eb=e.target.closest&&e.target.closest('#eb');const L=eb&&eb.querySelector(':scope>.eb-left');const r=L&&L.getBoundingClientRect();H.classList.toggle('ebc-edge',!!r&&e.clientX>=r.right-6&&e.clientX<=r.right+14)});
// resource table: keep the "+ Material / Labor …" add line and the totals pinned under the scrolling lines
function ebcResFoot(){const H=document.documentElement;const sc=document.querySelector('#main #eb-res');if(!sc||!H.classList.contains('ebc'))return;const low=sc.parentElement;
  const t=sc.querySelector('table.sh');const old=low.querySelector(':scope>.ebc-resfoot');if(!t||t.querySelector('tr.apk-row')){if(old)old.remove();return}
  const add=t.querySelector('tr.sh-add'),tf=t.tFoot;if(!add&&!tf)return;
  const ae=document.activeElement;const had=ae&&((add&&add.contains(ae))||(tf&&tf.contains(ae)))?{el:ae,s:ae.selectionStart,e:ae.selectionEnd}:null;
  const ws=[...t.tHead.rows[0].cells].map(c=>c.getBoundingClientRect().width);
  const box=old||document.createElement('div');box.className='ebc-resfoot';box.innerHTML='';
  const ft=document.createElement('table');ft.className='sh';const cg=document.createElement('colgroup');ws.forEach(w=>{const c=document.createElement('col');c.style.width=w+'px';cg.appendChild(c)});ft.appendChild(cg);
  if(add){const line=document.createElement('div');line.className='ebc-addline';const cell=add.cells[add.cells.length-1];while(cell.firstChild)line.appendChild(cell.firstChild);add.remove();box.appendChild(line)}if(tf){ft.appendChild(tf);ft.style.width=t.getBoundingClientRect().width+'px';box.appendChild(ft)}if(!old)sc.after(box);
  if(had){had.el.focus({preventScroll:true});try{had.el.setSelectionRange(had.s,had.e)}catch(er){}}}
new MutationObserver(()=>{if(document.documentElement.classList.contains('ebc'))ebcResFoot()}).observe(document.getElementById('main')||document.body,{childList:true,subtree:true});
addEventListener('resize',()=>{const f=document.querySelector('.ebc-resfoot table');const t=document.querySelector('#eb-res table.sh');if(!f||!t)return;const ws=[...t.tHead.rows[0].cells].map(c=>c.getBoundingClientRect().width);[...f.querySelectorAll('col')].forEach((c,i)=>c.style.width=(ws[i]||0)+'px');f.style.width=t.getBoundingClientRect().width+'px'});
