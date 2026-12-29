/* Pop-up picker for + Material / Labor / Equipment / Sub: opens over the screen (nothing underneath moves),
   tabs for the four kinds, categories + recently used on the left, a qty on each line, picks carried across tabs. Developers first. */
const RPK_B=[['material','📦','Material','materials'],['labor','👷','Labor','labor'],['equipment','🚜','Equipment','equipment'],['sub','🤝','Sub','subs']];
function rpkOn(){return isDev()}
function rpkOpen(p,book){const ec=EC();const a=epGet(ec.root,p);if(!a)return;M={kind:'rpick',p,book,q:'',cat:'',all:false,sel:new Map(),kb:0};showModal();rpkFocus()}
function rpkFocus(pos,all){setTimeout(()=>{const n=document.getElementById('rp-q');if(n){n.focus();if(all){n.select();return}const v=n.value.length;n.setSelectionRange(pos??v,pos??v)}},0)}
function rpkList(){const A=M;const fid=MATL(A.book)?'':rfCtx(A.book);const f=rfGet(fid);const q=String(A.q||'').trim().toLowerCase().split(/\s+/).filter(Boolean);
  let L=cbList(A.book).filter(x=>x.active!==false);if(f&&!A.all)L=L.filter(x=>(f.rates||{})[x.id]);const base=L;
  if(A.cat==='__recent'){const ids=rpkRecent(A.book);L=ids.map(id=>L.find(x=>x.id===id)).filter(Boolean)}else if(A.cat)L=L.filter(x=>x.category===A.cat);
  if(q.length)L=L.filter(x=>{const h=[x.code,x.description,x.category,cbD(x).old_code].join(' ').toLowerCase();return q.every(w=>h.includes(w))});
  if(A.cat!=='__recent')L=L.slice().sort((a,b)=>String(a.code||a.description).localeCompare(String(b.code||b.description),undefined,{numeric:true}));return {L,f,base}}
// what's been used on this estimate lately, most used first
function rpkRecent(book){const d=EC().root;const n=new Map();((d&&d.items)||[]).forEach(it=>(it.acts||[]).forEach(a=>(a.res||[]).forEach(r=>{const x=r.cb&&cbById(r.cb);if(x&&x.book===book)n.set(x.id,(n.get(x.id)||0)+1)})));
  return [...n.entries()].sort((a,b)=>b[1]-a[1]).slice(0,12).map(e=>e[0])}
function rpickModal(){const A=M;const ec=EC();const a=epGet(ec.root,A.p);const {L,f,base}=rpkList();const bk=RPK_B.find(b=>b[0]===A.book);const show=L.slice(0,400);if(A.kb>=show.length)A.kb=Math.max(0,show.length-1);
  const cats=[...base.reduce((m,x)=>{if(x.category)m.set(x.category,(m.get(x.category)||0)+1);return m},new Map())].sort((x,y)=>x[0].localeCompare(y[0]));const rec=rpkRecent(A.book).filter(id=>base.some(x=>x.id===id));
  const cat=(v,l,n)=>`<button class="rp-cat${A.cat===v?' on':''}" data-rpcat="${esc(v)}"><span>${esc(l)}</span>${n!=null?`<small>${n}</small>`:''}</button>`;
  const unit=x=>MATL(A.book)?esc(x.unit||'unit'):'hr';
  const rows=show.map((x,i)=>{const s=A.sel.get(x.id);const op=eqOpr(x);return `<tr class="${s?'on':''}${i===A.kb?' kb':''}" data-rpi="${i}"><td class="rp-ck"><input type="checkbox" data-rpx="${x.id}"${s?' checked':''} tabindex="-1"></td><td class="rp-code">${esc(x.code||'')}</td>
    <td class="rp-desc">${esc(x.description)}${op?` <span class="dim small">+ ${esc(op.it.description)}</span>`:''}${A.book==='sub'&&x.vendor_id?` <span class="dim small">· ${esc(vendorOf(x.vendor_id)?.company||'')}</span>`:''}${x.category&&!A.cat?` <span class="rp-cg">${esc(x.category)}</span>`:''}</td>
    <td class="rp-qty"><input class="field num" data-rpqty="${x.id}" inputmode="decimal" value="${s?esc(String(s.q)):''}" placeholder="1" tabindex="-1"></td><td class="r num rp-pr">${money2(cbCost(x))}<span class="dim">/${unit(x)}</span></td></tr>`}).join('');
  const picks=[...A.sel.values()];
  return `<div class="mhead rp-h"><div><h2>Add to ${esc([a&&a.code,a&&a.desc].filter(Boolean).join(' ')||'this activity')}</h2></div>
    <div class="rp-tabs">${RPK_B.map(([b,ic,l])=>{const n=picks.filter(s=>s.book===b).length;return `<button class="${b===A.book?'on':''}" data-rpbook="${b}">${ic} ${l}${n?` <b>${n}</b>`:''}</button>`}).join('')}</div><button class="x" data-act="close" aria-label="Close">×</button></div>
  <div class="rp-s"><input class="field" id="rp-q" data-rpq placeholder="Search ${bk[3]} by code or name" value="${esc(A.q||'')}" autocomplete="off">${f?`<label class="check small"><input type="checkbox" data-rpall${A.all?' checked':''}> Show all, not just ${esc(f.name)}</label>`:''}</div>
  <div class="rp-b"><nav class="rp-cats">${cat('','All',base.length)}${rec.length?cat('__recent','★ Used on this estimate',rec.length):''}${cats.length?'<div class="rp-cl">Categories</div>':''}${cats.map(([c,n])=>cat(c,c,n)).join('')}</nav>
    <div class="rp-list" id="rp-list"><table><tbody>${rows||`<tr><td><div class="empty small">No ${bk[3]} match${A.q?` “${esc(A.q)}”`:''}.</div></td></tr>`}</tbody></table>${L.length>show.length?`<p class="dim small" style="padding:8px 12px">First ${show.length} of ${L.length}. Search to narrow it down.</p>`:''}</div></div>
  <div class="rp-f"><div class="rp-chips">${picks.map(s=>`<span class="rp-chip">${esc(s.desc)}${num(s.q)&&num(s.q)!==1?` ×${esc(String(s.q))}`:''}<button data-rpun="${s.id}" aria-label="Remove">×</button></span>`).join('')||'<span class="dim small">Tick what you need — picks carry across the tabs.</span>'}</div>
    <span class="rp-kbd"><b>↑↓</b> move <b>Enter</b> tick <b>Ctrl+Enter</b> add</span><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-rpadd${picks.length?'':' disabled'}>Add ${picks.length||''} line${picks.length===1?'':'s'}</button></div>`}
function rpkRedraw(){const el=document.getElementById('rp-q');const pos=el&&document.activeElement===el?el.selectionStart:null;const ls=document.getElementById('rp-list');const st=ls?ls.scrollTop:0;renderModal();const l2=document.getElementById('rp-list');if(l2)l2.scrollTop=st;if(pos!=null)rpkFocus(pos)}
function rpkTick(id,on){const A=M;const x=cbById(id);if(!x)return;if(on===undefined)on=!A.sel.has(id);if(on)A.sel.set(id,{id,book:x.book,desc:x.description,q:(A.sel.get(id)||{}).q||1});else A.sel.delete(id)}
function rpkAdd(){const A=M;const ec=EC();if(ec.ro)return;const act=epGet(ec.root,A.p);if(!act)return;act.res=act.res||[];let n=0,ops=0;
  [...A.sel.values()].forEach(s=>{const x=cbById(s.id);if(!x)return;const r=resFromCb(x);const q=num(s.q);if(q)r.factor=q;act.res.push(r);n++;const op=eqOpr(x);if(op){const lr=resFromCb(op.it);lr.factor=op.qty*(q||1);lr.with=r.id;act.res.push(lr);ops++}});
  closeModal();ec.redraw();toast(`${n} line${n===1?'':'s'} added${ops?` with ${ops} operator${ops===1?'':'s'}`:''}`)}
function rpkKb(){const r=document.querySelector(`#rp-list tr[data-rpi="${M.kb}"]`);document.querySelectorAll('#rp-list tr.kb').forEach(t=>t.classList.remove('kb'));if(r){r.classList.add('kb');r.scrollIntoView({block:'nearest'})}}
// open the pop-up instead of the inline list (the inline list stays for templates in the codebook and for "replace")
document.addEventListener('click',e=>{const t=e.target.closest('[data-act="apk-open"]');if(!t||!rpkOn()||M)return;e.stopImmediatePropagation();e.preventDefault();rpkOpen(t.dataset.p,t.dataset.v)},true);
document.addEventListener('click',e=>{if(!M||M.kind!=='rpick')return;const t=e.target.closest('[data-rpbook],[data-rpcat],[data-rpadd],[data-rpun],#rp-list tr[data-rpi]');if(!t)return;
  if(t.dataset.rpbook){M.book=t.dataset.rpbook;M.cat='';M.kb=0;M.all=false;rpkRedraw();rpkFocus(null,true);return}
  if(t.dataset.rpcat!=null){M.cat=t.dataset.rpcat;M.kb=0;rpkRedraw();return}
  if(t.dataset.rpadd!=null){rpkAdd();return}
  if(t.dataset.rpun){M.sel.delete(t.dataset.rpun);rpkRedraw();return}
  if(t.dataset.rpi!=null){if(e.target.closest('[data-rpqty]'))return;const id=t.querySelector('[data-rpx]').dataset.rpx;M.kb=+t.dataset.rpi;rpkTick(id);rpkRedraw()}});
document.addEventListener('input',e=>{const t=e.target;if(!M||M.kind!=='rpick')return;
  if(t.dataset.rpq!=null){M.q=t.value;M.kb=0;clearTimeout(rpkRedraw._t);rpkRedraw._t=setTimeout(rpkRedraw,140);return}
  if(t.dataset.rpqty){const id=t.dataset.rpqty;if(!M.sel.has(id))rpkTick(id,true);M.sel.get(id).q=t.value;clearTimeout(rpkRedraw._q);rpkRedraw._q=setTimeout(()=>{const f=document.activeElement;const k=f&&f.dataset.rpqty;const pos=f&&f.selectionStart;rpkRedraw();if(k){const n=document.querySelector(`[data-rpqty="${k}"]`);if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(er){}}}},500)}});
document.addEventListener('change',e=>{const t=e.target;if(!M||M.kind!=='rpick')return;if(t.dataset.rpall!=null){M.all=t.checked;rpkRedraw()}});
document.addEventListener('keydown',e=>{if(!M||M.kind!=='rpick')return;const inQ=e.target.dataset&&e.target.dataset.rpq!=null;
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.stopPropagation();if(M.sel.size)rpkAdd();return}
  if(!inQ)return;const n=document.querySelectorAll('#rp-list tr[data-rpi]').length;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();M.kb=Math.max(0,Math.min(n-1,M.kb+(e.key==='ArrowDown'?1:-1)));rpkKb();return}
  if(e.key==='Enter'){e.preventDefault();e.stopPropagation();const r=document.querySelector(`#rp-list tr[data-rpi="${M.kb}"] [data-rpx]`);if(r){rpkTick(r.dataset.rpx);rpkRedraw()}}},true);
