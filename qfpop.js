/* Quote folders: who quotes each one, and a Populate preview.
   A vendor fits a folder when its supplier type (trade) matches the folder, or one of its scopes matches the folder —
   unless that vendor's own type has its own folder on this estimate (a precast supplier goes to Precast structures,
   not Storm). Supply houses ("… supply") spread across every folder their scopes match.
   Folder rules can be overridden per folder (settings 'qf_rules': {folderKey:{trades:[],scopes:[]}}). */
const QF_ALIAS={storm:['storm drainage','storm'],sewer:['sanitary sewer','sewer'],sanitary:['sanitary sewer'],water:['water','fire line'],'fire line':['fire line'],
  detention:['underground detention','detention / water quality'],'precast structures':['precast structures'],'erosion control':['erosion control','npdes monitoring','hydroseeding'],
  surveying:['survey','layout','asbuilts'],'clearing & grubbing':['clearing & grubbing'],'concrete & curb':['curb & gutter','concrete paving','sidewalks','concrete flatwork'],
  'retaining walls':['retaining walls','modular','mse','cast in place','gabion basket'],'trucking':['import / export haul'],'hauling and trucking':['import / export haul'],
  'traffic control':['traffic control','striping & signage'],demolition:['site demolition','asphalt cutting','concrete cutting'],'asphalt paving':['asphalt paving'],
  'landscaping & grassing':['lanscaping','landscaping','sod','hydroseeding'],blasting:['mass blasting','trench blasting','rock'],fencing:['temp fencing','metal fencing','chain link fencing'],
  'bypass pumping':['bypass pumping'],'testing & inspection':['sewer testing','tv','mandrel','air','vacuum'],'stone & aggregate':['graded aggregate base']};
const qfN=s=>String(s||'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').replace(/\b(s)\b/g,'').replace(/(\w{4,})s\b/g,'$1').trim();
const qfSame=(a,b)=>{const x=qfN(a),y=qfN(b);return !!x&&!!y&&(x===y||x.replace(/ /g,'')===y.replace(/ /g,''))};
function qfRulesAll(){const r=S.settings&&S.settings.qf_rules;return r&&typeof r==='object'?r:{}}
const qfTrades=()=>[...new Set(S.vendors.map(v=>String(v.trade||'').trim()).filter(Boolean))].sort();
const qfScopes=()=>[...new Set(S.vendors.flatMap(v=>vendorScopes(v)).map(s=>String(s).trim()).filter(Boolean))].sort();
// the rule a folder uses: saved override, or the automatic one
function qfRule(folder){const o=qfRulesAll()[qfKey(folder)];if(o&&(o.trades||o.scopes))return {trades:o.trades||[],scopes:o.scopes||[],saved:true};
  const k=String(folder||'').toLowerCase().trim();const trades=qfTrades().filter(t=>qfSame(t,folder)&&!/^(other|misc)/i.test(t));
  const al=QF_ALIAS[k]||Object.entries(QF_ALIAS).find(([a])=>qfSame(a,folder))?.[1]||[];
  const scopes=qfScopes().filter(s=>qfSame(s,folder)||al.some(a=>qfSame(a,s)));
  return {trades,scopes,saved:false}}
// folders on this estimate whose name is some vendor type (for "a precast supplier belongs in Precast structures")
function qfTypeFolders(folders){const m=new Map();folders.forEach(f=>{qfTrades().forEach(t=>{if(qfSame(t,f))m.set(qfN(t),f)})});return m}
function qfFits(v,folder,folders,tf){if(v.active===false)return null;const R=qfRule(folder);const tr=String(v.trade||'');
  if(R.trades.some(t=>qfSame(t,tr)))return `Supplier type: ${tr}`;
  const vs=vendorScopes(v);const hit=R.scopes.find(s=>vs.some(x=>qfSame(x,s)));if(!hit)return null;
  const own=tf.get(qfN(tr));if(own&&!qfSame(own,folder)&&!/suppl/i.test(tr))return null; // has its own folder here
  return `${tr||'Vendor'} · quotes ${hit}`}
function qfLinesIn(d,f){return (qPkg(d,f).rows||[]).length+qPopPreview(f).lines.length}
/* preview */
function qfPopPlan(only){const E=S.est,d=E.data;const onBid=new Set(S.quotes.filter(q=>q.bid_id===E.bidId&&q.vendor_id).map(q=>q.vendor_id));const all=qfNames();const withLines=all.filter(f=>qfLinesIn(d,f)>0);const tf=qfTypeFolders(withLines);
  const plan=(only?[only]:withLines).map(f=>{const have=new Set(qQuotes(E.bidId,f).map(q=>q.vendor_id));const has=qfLinesIn(d,f)>0;
    const add=has?S.vendors.map(v=>({v,why:qfFits(v,f,withLines,tf),more:onBid.size>0&&!onBid.has(v.id)})).filter(o=>o.why&&!have.has(o.v.id)).sort((a,b)=>(b.v.preferred?1:0)-(a.v.preferred?1:0)||String(a.v.company).localeCompare(String(b.v.company))):[];
    return {f,lines:qfLinesIn(d,f),newLines:qPopPreview(f).lines.length,have:qQuotes(E.bidId,f).filter(q=>q.vendor_id).map(q=>vendorOf(q.vendor_id)?.company).filter(Boolean),add,rule:qfRule(f)}});
  // vendors sitting in folders with no lines, with no prices typed: where they belong
  const stray=only?[]:all.filter(f=>!qfLinesIn(d,f)).flatMap(f=>qQuotes(E.bidId,f).filter(q=>q.vendor_id&&!(q.lines||[]).some(l=>num(l.price))).map(q=>{const v=vendorOf(q.vendor_id);if(!v)return null;
    const to=withLines.filter(g=>qfFits(v,g,withLines,tf)&&!qQuotes(E.bidId,g).some(x=>x.vendor_id===v.id));return {q,v,from:f,to}}).filter(Boolean));
  return {plan,stray,skipped:only?[]:all.filter(f=>!qfLinesIn(d,f)),onBid:onBid.size}}
function qfPopOpen(only){const P=qfPopPlan(only);const off={};P.plan.forEach(p=>{const pref=p.add.some(o=>o.v.preferred&&!o.more);p.add.forEach(o=>{if(o.v.active===false||o.more||(!P.onBid&&pref&&!o.v.preferred))off[p.f+'|'+o.v.id]=1})});M={kind:'qfpop',only,P,off,moveStray:true};showModal()}
function qfPopModal(){const x=M;const P=x.P;const mv=new Set(x.moveStray?P.stray.flatMap(s=>s.to.map(f=>f+'|'+s.v.id)):[]);const n=P.plan.reduce((s,p)=>s+p.add.filter(o=>!x.off[p.f+'|'+o.v.id]&&!mv.has(p.f+'|'+o.v.id)).length,0);const nl=P.plan.reduce((s,p)=>s+p.newLines,0);const ns=x.moveStray?P.stray.filter(s=>s.to.length).length:0;const strayGo=P.stray.filter(s=>s.to.length);
  const row=p=>`<div class="qp-row"><div class="qp-f"><b>${esc(p.f)}</b><span class="small dim">${p.lines} line${p.lines===1?'':'s'}${p.newLines?` (+${p.newLines} new)`:''}</span>${p.add.length?`<span class="qp-cnt">${p.add.filter(o=>!x.off[p.f+'|'+o.v.id]).length} of ${p.add.length} ticked</span>`:''}<button class="linkbtn small" data-qp="rule" data-v="${esc(p.f)}">Who quotes this?</button>${p.add.length>3?`<span class="small"><button class="linkbtn small" data-qp="all" data-v="${esc(p.f)}">All</button> · <button class="linkbtn small" data-qp="none" data-v="${esc(p.f)}">None</button>${p.add.some(o=>o.v.preferred)?` · <button class="linkbtn small" data-qp="pref" data-v="${esc(p.f)}">★ only</button>`:''}</span>`:''}</div>
    <div>${(()=>{const chip=o=>{const k=p.f+'|'+o.v.id;const on=!x.off[k];return `<label class="qp-chip${on?' on':''}" title="${esc(o.why)}"><input type="checkbox" data-qpk="${esc(k)}"${on?' checked':''}> ${esc(o.v.company)}${o.v.preferred?' ★':''}</label>`};
        const mine=p.add.filter(o=>!o.more),more=p.add.filter(o=>o.more);const mk=p.f+'|more';const mOpen=x.moreOpen&&x.moreOpen[p.f];const mOn=more.filter(o=>!x.off[p.f+'|'+o.v.id]).length;
        return (mine.length?mine.map(chip).join(''):`<span class="small dim">${p.have.length?'Already has its vendors from this bid.':x.P.onBid?'None of the vendors on this bid’s RFQs quote this.':'No vendors match. Click “Who quotes this?” to set it.'}</span>`)
          +(more.length?`<div class="qp-more"><button class="linkbtn small" data-qp="more" data-v="${esc(p.f)}">${mOpen?'▾':'▸'} ${more.length} more from your vendor list${mOn?` · ${mOn} ticked`:''}</button>${mOpen?`<div class="qp-morel">${more.map(chip).join('')}</div>`:''}</div>`:'')})()}
      ${p.add.some(o=>!o.more)?`<div class="qp-why small dim">${esc([...new Set(p.add.filter(o=>!o.more).map(o=>o.why.replace(/ · quotes .*/,'')))].slice(0,3).join(' · '))}${p.add.some(o=>!o.more&&/quotes/.test(o.why))?` · quotes ${esc(p.rule.scopes.join(', '))}`:''}</div>`:''}
      ${p.have.length?`<div class="small dim">Already here: ${esc(p.have.join(', '))}</div>`:''}</div></div>`;
  return mhead('Populate vendors',x.P.onBid?`Sorting the ${x.P.onBid} vendor${x.P.onBid===1?'':'s'} on this bid’s RFQs into folders — others from your list are tucked under “more”`:x.only?`“${esc(x.only)}”`:'Who goes in which quote folder — untick anyone you don’t want')+`<div class="mbody qp">
    ${P.plan.length?P.plan.map(row).join(''):'<div class="empty">No folders with lines yet. Sort the estimate’s lines into folders first.</div>'}
    ${strayGo.length?`<div class="qp-stray"><label class="qp-st"><input type="checkbox" data-qp-stray${x.moveStray?' checked':''}> <b>Move ${strayGo.length} vendor${strayGo.length===1?'':'s'} out of folders with no lines</b></label>
      <div class="small dim">${strayGo.map(s=>`${esc(s.v.company)} (${esc(s.from)}) → ${esc(s.to.join(', '))}`).join(' · ')}</div>${P.stray.length>strayGo.length?`<div class="small dim" style="margin-top:4px">Left where they are (no folder matches their supplier type or scopes): ${esc(P.stray.filter(s=>!s.to.length).map(s=>s.v.company).join(', '))}</div>`:''}</div>`:''}
    ${P.skipped.length?`<p class="small dim">Skipped (no lines): ${esc(P.skipped.join(', '))}.</p>`:''}</div>
    <div class="mfoot"><div><button class="btn ghost" data-qp="rules">Matching rules…</button></div><div class="r"><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-qp="go"${n||nl||ns?'':' disabled'}>${[n?`Add ${n} vendor${n===1?'':'s'}`:'',nl?`file ${nl} line${nl===1?'':'s'}`:'',ns?`move ${ns} vendor${ns===1?'':'s'}`:''].filter(Boolean).join(' · ').replace(/^./,c=>c.toUpperCase())||'Nothing to add'}</button></div></div>`}
async function qfPopGo(){const x=M;const E=S.est,d=E.data;const rows=[];let nl=0;const mv=new Set(x.moveStray?x.P.stray.flatMap(s=>s.to.map(f=>f+'|'+s.v.id)):[]);
  x.P.plan.forEach(p=>{const {lines}=qPopPreview(p.f);if(lines.length){const Pk=qPkg(d,p.f);lines.forEach(o=>{if(!Pk.rows.includes(o.rk))Pk.rows.push(o.rk)});nl+=lines.length}
    p.add.filter(o=>!x.off[p.f+'|'+o.v.id]&&!mv.has(p.f+'|'+o.v.id)).forEach(o=>{const src=!o.more&&S.quotes.find(q=>q.bid_id===E.bidId&&q.vendor_id===o.v.id&&!(q.meta&&q.meta.copyOf));rows.push(src?{id:newId(),bid_id:E.bidId,vendor_id:o.v.id,scope:src.scope,status:src.status||'Requested',requested_date:src.requested_date||todayStr(),received_date:src.received_date||null,lines:[],meta:{folder:p.f,copyOf:src.id},updated_by:S.session.user.id}:{id:newId(),bid_id:E.bidId,vendor_id:o.v.id,scope:qScopeFor(p.f),status:'Requested',requested_date:todayStr(),lines:[],meta:{folder:p.f},updated_by:S.session.user.id})})});
  let moved=0,removed=0;
  try{if(rows.length)await run(sb.from('quotes').insert(rows));
    if(x.moveStray)for(const s of x.P.stray){if(s.to.length){await qSetFolder(s.q,s.to[0]);
        const more=s.to.slice(1).map(f=>({id:newId(),bid_id:E.bidId,vendor_id:s.v.id,scope:s.q.scope,status:s.q.status||'Requested',requested_date:s.q.requested_date||todayStr(),received_date:s.q.received_date||null,lines:[],meta:{folder:f,copyOf:s.q.id},updated_by:S.session.user.id}));if(more.length)await run(sb.from('quotes').insert(more));moved++}
      }
    await loadTable('quotes');x.P.plan.forEach(p=>qPkg(d,p.f));estTouch();closeModal();render();
    toast([rows.length?`Added ${rows.length} vendor${rows.length===1?'':'s'}`:'',nl?`${nl} line${nl===1?'':'s'} filed`:'',moved?`moved ${moved} vendor${moved===1?'':'s'} to the right folder`:'',removed?`removed ${removed} with nowhere to go`:''].filter(Boolean).join(' · ')||'Nothing to change')}catch(e){toast(errMsg(e))}}
/* rules editor */
function qfRulesOpen(focus){const E=S.est;const folders=E?qfNames():[];const R={};folders.forEach(f=>{const r=qfRule(f);R[f]={trades:r.trades.slice(),scopes:r.scopes.slice(),saved:r.saved}});M={kind:'qfrules',R,focus,back:M&&M.kind==='qfpop'?M.only??null:undefined};showModal()}
function qfRulesModal(){const x=M;const T=qfTrades(),Sc=qfScopes();const fs=Object.keys(x.R).sort((a,b)=>a===x.focus?-1:b===x.focus?1:a.localeCompare(b));
  const sel=(f,k,list)=>`<div class="qr-chips">${x.R[f][k].map((t,i)=>`<span class="qr-chip">${esc(t)}<button data-qr="rm" data-f="${esc(f)}" data-k="${k}" data-i="${i}">×</button></span>`).join('')}<select class="qr-add" data-qr-add="${k}" data-f="${esc(f)}"><option value="">+ add</option>${list.filter(t=>!x.R[f][k].includes(t)).map(t=>`<option>${esc(t)}</option>`).join('')}</select></div>`;
  const tf=qfTypeFolders(fs);
  return mhead('Who quotes each folder','Populate adds vendors whose supplier type OR scope matches. A vendor whose own type has its own folder here stays in that folder (supply houses excepted).')+`<div class="mbody"><table class="qr-t"><thead><tr><th>Folder</th><th>Supplier types</th><th>Scopes</th><th>Vendors it finds</th><th></th></tr></thead><tbody>
    ${fs.map(f=>{const r=x.R[f];const save={...S.settings.qf_rules};const found=S.vendors.filter(v=>{const tr=String(v.trade||'');if(v.active===false)return false;if(r.trades.some(t=>qfSame(t,tr)))return true;const vs=vendorScopes(v);if(!r.scopes.some(s=>vs.some(z=>qfSame(z,s))))return false;const own=tf.get(qfN(tr));return !(own&&!qfSame(own,f)&&!/suppl/i.test(tr))}).map(v=>v.company);
      return `<tr${f===x.focus?' class="qr-focus"':''}><td><b>${esc(f)}</b>${r.saved?'<div class="small dim">set by hand</div>':'<div class="small dim">automatic</div>'}</td><td>${sel(f,'trades',T)}</td><td>${sel(f,'scopes',Sc)}</td><td class="small">${found.length?esc(found.slice(0,8).join(', '))+(found.length>8?` +${found.length-8}`:''):'<span class="dim">nobody</span>'}</td><td>${r.saved?`<button class="linkbtn small" data-qr="auto" data-f="${esc(f)}">↺ automatic</button>`:''}</td></tr>`}).join('')}</tbody></table>
    <p class="hint">Vendors get their supplier type and scopes on Contacts → Vendors. These rules are shared by everyone.</p></div>
    <div class="mfoot"><div></div><div class="r"><button class="btn" data-qr="back">${x.back!==undefined?'Back':'Close'}</button><button class="btn primary" data-qr="save">Save rules</button></div></div>`}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-qp],[data-qr]');if(!t||!M)return;
  if(M.kind==='qfpop'){const a=t.dataset.qp;if(a==='more'){M.moreOpen=M.moreOpen||{};M.moreOpen[t.dataset.v]=!M.moreOpen[t.dataset.v];renderModal();return}if(['all','none','pref'].includes(a)){const p=M.P.plan.find(z=>z.f===t.dataset.v);p.add.forEach(o=>{const k=p.f+'|'+o.v.id;if(o.more&&!(M.moreOpen||{})[p.f]&&a!=='none')return;if(a==='all'||(a==='pref'&&o.v.preferred))delete M.off[k];else M.off[k]=1});renderModal();return}if(a==='go')qfPopGo();else if(a==='rule'){qfRulesOpen(t.dataset.v)}else if(a==='rules')qfRulesOpen()}
  else if(M.kind==='qfrules'){const a=t.dataset.qr;const x=M;
    if(a==='rm'){x.R[t.dataset.f][t.dataset.k].splice(+t.dataset.i,1);x.R[t.dataset.f].saved=true;x.R[t.dataset.f].dirty=true;renderModal()}
    else if(a==='auto'){x.R[t.dataset.f]={...x.R[t.dataset.f],trades:[],scopes:[],saved:false,reset:true};const keep=S.settings.qf_rules;renderModal()}
    else if(a==='back'){if(x.back!==undefined)qfPopOpen(x.back||undefined);else closeModal()}
    else if(a==='save'){const v={...qfRulesAll()};Object.entries(x.R).forEach(([f,r])=>{const k=qfKey(f);if(r.reset)delete v[k];else if(r.dirty)v[k]={trades:r.trades,scopes:r.scopes,name:f}});
      try{await run(sb.from('settings').upsert({key:'qf_rules',value:v}));await loadTable('settings');toast('Folder rules saved');if(x.back!==undefined)qfPopOpen(x.back||undefined);else closeModal()}catch(err){toast(/row-level|policy|permission/i.test(errMsg(err))?'Saving rules needs update 82 in Supabase.':errMsg(err))}}}});
document.addEventListener('change',e=>{const t=e.target;if(!M)return;
  if(M.kind==='qfpop'&&t.dataset.qpk!=null){if(t.checked)delete M.off[t.dataset.qpk];else M.off[t.dataset.qpk]=1;renderModal()}
  else if(M.kind==='qfpop'&&t.matches('[data-qp-stray]')){M.moveStray=t.checked;renderModal()}
  else if(M.kind==='qfrules'&&t.dataset.qrAdd&&t.value){const r=M.R[t.dataset.f];if(r.reset){r.reset=false}r[t.dataset.qrAdd].push(t.value);r.saved=true;r.dirty=true;renderModal()}});
/* ---------- quotes layout: folder sidebar with statuses, sticky Apply bar, auto-apply ---------- */
function qfStatus(d,n,idx){const rows=((d.pkgs||{})[n]?.rows||[]).length;if(!rows)return {k:'empty',t:'No lines'};
  const C=qCalc(d,n,idx);if(!C.cols.length)return {k:'novend',t:'No vendors',C};
  if(!C.cols.some(c=>c.total>0))return {k:'need',t:'Needs prices',C};
  const pend=qPending(C);if(pend)return {k:'pend',t:`${pend} not applied`,C,pend};
  if(!qApplyPrices(C).length)return {k:'est',t:'Estimate prices',C};
  return {k:'ok',t:'In estimate',C}}
function qfAutoApply(d,names){if(qfAutoApply.busy)return;qfAutoApply.busy=1;try{const idx=estResIndex(d);let n=0;
  names.forEach(f=>{if(!((d.pkgs||{})[f]?.rows||[]).length)return;const C=qCalc(d,f,idx);if(C.cols.length&&qPending(C))n+=qApply(f,false,true)||0});
  if(n)S.est._autoN=(S.est._autoN||0)+n}finally{qfAutoApply.busy=0}}
function qfSide(d,b,names,pk,idx,ro,pkgSugg){if(!names.length)return '';const st=names.map(n=>({n,s:qfStatus(d,n,idx)}));
  const by=a=>(x,y)=>x.n.localeCompare(y.n);
  const grp=[['Needs attention',st.filter(o=>['pend','need'].includes(o.s.k))],['No vendors yet',st.filter(o=>o.s.k==='novend')],['Done',st.filter(o=>['ok','est'].includes(o.s.k))]];
  const empty=st.filter(o=>o.s.k==='empty').sort(by());
  const item=o=>{const qs=qQuotes(b.id,o.n);const rows=((d.pkgs||{})[o.n]?.rows||[]).length;const C=o.s.C;const amt=C?C.sel:0;
    return `<button class="qf-si${o.n===pk?' on':''} st-${o.s.k}" data-act="qf-pkg" data-v="${esc(o.n)}" data-qfctx="${esc(o.n)}"><span class="qf-sr"><span class="qf-sn">${esc(o.n)}</span>${amt>0?`<span class="qf-sa num">${money(amt)}</span>`:''}</span><span class="qf-sr"><span class="qf-sm">${rows} line${rows===1?'':'s'} · ${qs.length} vendor${qs.length===1?'':'s'}</span><span class="qf-ss">${esc(o.s.t)}</span></span></button>`};
  const open=S.est.qEmptyOpen||empty.some(o=>o.n===pk);const live=st.length-empty.length;
  return `<aside class="qf-side"><div class="qf-shead"><b>Folders</b><span>${live}${empty.length?` <span class="dim">+ ${empty.length} empty</span>`:''}</span></div>
    <div class="qf-slist" id="qf-slist" data-keepscroll>${grp.filter(g=>g[1].length).map(([t,L])=>`<div class="qf-sg">${esc(t)} <span>${L.length}</span></div>${L.sort(by()).map(item).join('')}`).join('')||'<div class="dim small" style="padding:10px">No folders with lines yet.</div>'}
    ${empty.length?`<details class="qf-sempty"${open?' open':''}><summary data-qf-emptytog>Empty folders <span>${empty.length}</span></summary>${empty.map(item).join('')}</details>`:''}</div>
    ${ro?'':`<div class="qf-sfoot"><div class="qf-snew"><input class="field sm" id="qf-newpkg" list="qf-pkgsugg" placeholder="New folder…"><datalist id="qf-pkgsugg">${pkgSugg.map(n=>`<option value="${esc(n)}">`).join('')}</datalist><button class="btn sm" data-act="qf-newpkg">Add</button></div>
    <label class="qf-sauto" title="Every price you enter or pick goes straight into the estimate, in every folder of this estimate"><input type="checkbox" data-qfauto${d.qAuto?' checked':''}> Apply prices automatically</label></div>`}</aside>`}
/* lock the page on the Quotes tab: the folder list and the quote sheet each scroll on their own */
// pinned totals: in the locked layout the table's footer rows move into their own strip below the scrolling lines, with matching column widths
function qfFootSync(){const sc=document.querySelector('#main .qf-panel>.qf-scroll');if(!sc)return;const tb=sc.querySelector('table.qf-grid');const on=document.documentElement.classList.contains('qf-lock');
  let fw=sc.parentElement.querySelector(':scope>.qf-footwrap');
  if(!on){if(fw){const tf=fw.querySelector('tfoot');if(tf)tb.appendChild(tf);fw.remove()}return}
  const tf=tb.querySelector('tfoot')||(fw&&fw.querySelector('tfoot'));if(!tf)return;
  const ths=[...tb.tHead.rows[0].cells].map(c=>c.getBoundingClientRect().width);
  if(!fw){fw=document.createElement('div');fw.className='qf-footwrap';sc.after(fw)}
  let ft=fw.querySelector('table');if(!ft){ft=document.createElement('table');ft.className='qf-grid';fw.appendChild(ft)}
  const ae=document.activeElement;const had=ae&&tf.contains(ae)?{el:ae,s:ae.selectionStart,e:ae.selectionEnd}:null;ft.innerHTML='';const cg=document.createElement('colgroup');ths.forEach(w=>{const c=document.createElement('col');c.style.width=w+'px';cg.appendChild(c)});ft.appendChild(cg);ft.appendChild(tf);ft.style.width=tb.getBoundingClientRect().width+'px';if(had){had.el.focus({preventScroll:true});try{had.el.setSelectionRange(had.s,had.e)}catch(e){}}
  fw.scrollLeft=sc.scrollLeft;sc.onscroll=()=>{fw.scrollLeft=sc.scrollLeft}}
function qfLockSync(){const g=document.querySelector('#main .qf-layout');const on=!!g&&window.innerWidth>900;const H=document.documentElement;
  if(on&&!H.classList.contains('qf-lock'))window.scrollTo(0,0);H.classList.toggle('qf-lock',on);
  if(on){const z=parseFloat(getComputedStyle(H).getPropertyValue('--z'))||1;g.style.setProperty('--qftop',(g.getBoundingClientRect().top/z)+'px')}qfFootSync()}
new MutationObserver(()=>qfLockSync()).observe(document.getElementById('main')||document.body,{childList:true});
addEventListener('resize',qfLockSync);
function qfBar(d,C,pk,names,idx){const pend=C.cols.length?qPending(C):0;
  const others=names.filter(n=>n!==pk&&((d.pkgs||{})[n]?.rows||[]).length).map(n=>{const c=qCalc(d,n,idx);return c.cols.length?qPending(c):0}).reduce((a,x)=>a+x,0);
  if(d.qAuto){const n=S.est._autoN;S.est._autoN=0;return `<div class="qf-abar auto"><span>⚡ Applying automatically${n?` — just updated ${n} price${n===1?'':'s'}`:''}. Every price you pick goes straight into the estimate.</span><button class="linkbtn" data-qfauto-off>Turn off</button></div>`}
  if(pend)return `<div class="qf-abar pend"><span><b>${pend} price${pend===1?'':'s'} in this folder ${pend===1?'isn’t':'aren’t'} in the estimate yet.</b> ${others?`<span class="small">(${others} more in other folders)</span>`:''}</span><span class="qf-abtns">${others?`<button class="btn sm" data-act="qf-applyall">Apply all folders</button>`:''}<button class="btn primary" data-act="qf-apply">Apply to estimate</button></span></div>`;
  if(others)return `<div class="qf-abar other"><span>This folder is in the estimate. <b>${others} price${others===1?'':'s'}</b> in other folders still need applying.</span><button class="btn sm" data-act="qf-applyall">Apply all folders</button></div>`;
  if(C.cols.some(c=>c.total>0)&&qApplyPrices(C).length)return `<div class="qf-abar ok"><span>✓ This folder’s picked prices are in the estimate.</span></div>`;
  return ''}
document.addEventListener('change',e=>{const t=e.target;if(t.matches&&t.matches('[data-qfauto]')&&S.est&&S.est.data){S.est.data.qAuto=t.checked;estTouch();render();if(t.checked)toast('Prices now go into the estimate as you enter them')}});
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-qfauto-off],[data-qf-emptytog]');if(!t||!S.est)return;
  if(t.matches('[data-qfauto-off]')){S.est.data.qAuto=false;estTouch();render()}else{S.est.qEmptyOpen=!S.est.qEmptyOpen}});
