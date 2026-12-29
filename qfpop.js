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
  const k=String(folder||'').toLowerCase().trim();const trades=qfTrades().filter(t=>qfSame(t,folder));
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
function qfPopPlan(only){const E=S.est,d=E.data;const all=qfNames();const withLines=all.filter(f=>qfLinesIn(d,f)>0);const tf=qfTypeFolders(withLines);
  const plan=(only?[only]:withLines).map(f=>{const have=new Set(qQuotes(E.bidId,f).map(q=>q.vendor_id));const has=qfLinesIn(d,f)>0;
    const add=has?S.vendors.map(v=>({v,why:qfFits(v,f,withLines,tf)})).filter(o=>o.why&&!have.has(o.v.id)).sort((a,b)=>(b.v.preferred?1:0)-(a.v.preferred?1:0)||String(a.v.company).localeCompare(String(b.v.company))):[];
    return {f,lines:qfLinesIn(d,f),newLines:qPopPreview(f).lines.length,have:qQuotes(E.bidId,f).filter(q=>q.vendor_id).map(q=>vendorOf(q.vendor_id)?.company).filter(Boolean),add,rule:qfRule(f)}});
  // vendors sitting in folders with no lines, with no prices typed: where they belong
  const stray=only?[]:all.filter(f=>!qfLinesIn(d,f)).flatMap(f=>qQuotes(E.bidId,f).filter(q=>q.vendor_id&&!(q.lines||[]).some(l=>num(l.price))).map(q=>{const v=vendorOf(q.vendor_id);if(!v)return null;
    const to=withLines.filter(g=>qfFits(v,g,withLines,tf)&&!qQuotes(E.bidId,g).some(x=>x.vendor_id===v.id));return {q,v,from:f,to}}).filter(Boolean));
  return {plan,stray,skipped:only?[]:all.filter(f=>!qfLinesIn(d,f))}}
function qfPopOpen(only){const P=qfPopPlan(only);const off={};P.plan.forEach(p=>p.add.forEach(o=>{if(o.v.active===false)off[p.f+'|'+o.v.id]=1}));M={kind:'qfpop',only,P,off,moveStray:true};showModal()}
function qfPopModal(){const x=M;const P=x.P;const mv=new Set(x.moveStray?P.stray.flatMap(s=>s.to.map(f=>f+'|'+s.v.id)):[]);const n=P.plan.reduce((s,p)=>s+p.add.filter(o=>!x.off[p.f+'|'+o.v.id]&&!mv.has(p.f+'|'+o.v.id)).length,0);const nl=P.plan.reduce((s,p)=>s+p.newLines,0);const ns=x.moveStray?P.stray.filter(s=>s.to.length).length:0;
  const row=p=>`<div class="qp-row"><div class="qp-f"><b>${esc(p.f)}</b><span class="small dim">${p.lines} line${p.lines===1?'':'s'}${p.newLines?` (+${p.newLines} new)`:''}</span><button class="linkbtn small" data-qp="rule" data-v="${esc(p.f)}">Who quotes this?</button>${p.add.length>3?`<span class="small"><button class="linkbtn small" data-qp="all" data-v="${esc(p.f)}">All</button> · <button class="linkbtn small" data-qp="none" data-v="${esc(p.f)}">None</button>${p.add.some(o=>o.v.preferred)?` · <button class="linkbtn small" data-qp="pref" data-v="${esc(p.f)}">★ only</button>`:''}</span>`:''}</div>
    <div>${p.add.length?p.add.map(o=>{const k=p.f+'|'+o.v.id;const on=!x.off[k];return `<label class="qp-chip${on?' on':''}" title="${esc(o.why)}"><input type="checkbox" data-qpk="${esc(k)}"${on?' checked':''}> ${esc(o.v.company)}${o.v.preferred?' ★':''}</label>`}).join(''):`<span class="small dim">${p.have.length?'Nothing new — already has its vendors.':'No vendors match. Click “Who quotes this?” to set it.'}</span>`}
      ${p.add.length?`<div class="qp-why small dim">${esc([...new Set(p.add.map(o=>o.why.replace(/ · quotes .*/,'')))].slice(0,3).join(' · '))}${p.add.some(o=>/quotes/.test(o.why))?` · quotes ${esc(p.rule.scopes.join(', '))}`:''}</div>`:''}
      ${p.have.length?`<div class="small dim">Already here: ${esc(p.have.join(', '))}</div>`:''}</div></div>`;
  return mhead('Populate vendors',x.only?`“${esc(x.only)}”`:'Who goes in which quote folder — untick anyone you don’t want')+`<div class="mbody qp">
    ${P.plan.length?P.plan.map(row).join(''):'<div class="empty">No folders with lines yet. Sort the estimate’s lines into folders first.</div>'}
    ${P.stray.length?`<div class="qp-stray"><label class="qp-st"><input type="checkbox" data-qp-stray${x.moveStray?' checked':''}> <b>Move ${P.stray.length} vendor${P.stray.length===1?'':'s'} out of folders with no lines</b></label>
      <div class="small dim">${P.stray.slice(0,12).map(s=>`${esc(s.v.company)} (${esc(s.from)}) → ${s.to.length?esc(s.to.join(', ')):'<i>no matching folder — removed</i>'}`).join(' · ')}${P.stray.length>12?' …':''}</div></div>`:''}
    ${P.skipped.length?`<p class="small dim">Skipped (no lines): ${esc(P.skipped.join(', '))}.</p>`:''}</div>
    <div class="mfoot"><div><button class="btn ghost" data-qp="rules">Matching rules…</button></div><div class="r"><button class="btn" data-act="close">Cancel</button><button class="btn primary" data-qp="go"${n||nl||ns?'':' disabled'}>${n?`Add ${n} vendor${n===1?'':'s'}`:'Add'}${nl?` + ${nl} line${nl===1?'':'s'}`:''}${ns?` · move ${ns}`:''}</button></div></div>`}
async function qfPopGo(){const x=M;const E=S.est,d=E.data;const rows=[];let nl=0;const mv=new Set(x.moveStray?x.P.stray.flatMap(s=>s.to.map(f=>f+'|'+s.v.id)):[]);
  x.P.plan.forEach(p=>{const {lines}=qPopPreview(p.f);if(lines.length){const Pk=qPkg(d,p.f);lines.forEach(o=>{if(!Pk.rows.includes(o.rk))Pk.rows.push(o.rk)});nl+=lines.length}
    p.add.filter(o=>!x.off[p.f+'|'+o.v.id]&&!mv.has(p.f+'|'+o.v.id)).forEach(o=>rows.push({id:newId(),bid_id:E.bidId,vendor_id:o.v.id,scope:qScopeFor(p.f),status:'Requested',requested_date:todayStr(),lines:[],meta:{folder:p.f},updated_by:S.session.user.id}))});
  let moved=0,removed=0;
  try{if(rows.length)await run(sb.from('quotes').insert(rows));
    if(x.moveStray)for(const s of x.P.stray){if(s.to.length){await qSetFolder(s.q,s.to[0]);await run(sb.from('quotes').update({scope:qScopeFor(s.to[0])}).eq('id',s.q.id));
        const more=s.to.slice(1).map(f=>({id:newId(),bid_id:E.bidId,vendor_id:s.v.id,scope:qScopeFor(f),status:s.q.status||'Requested',requested_date:s.q.requested_date||todayStr(),lines:[],meta:{folder:f},updated_by:S.session.user.id}));if(more.length)await run(sb.from('quotes').insert(more));moved++}
      else{await run(sb.from('quotes').delete().eq('id',s.q.id));removed++}}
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
  if(M.kind==='qfpop'){const a=t.dataset.qp;if(['all','none','pref'].includes(a)){const p=M.P.plan.find(z=>z.f===t.dataset.v);p.add.forEach(o=>{const k=p.f+'|'+o.v.id;if(a==='all'||(a==='pref'&&o.v.preferred))delete M.off[k];else M.off[k]=1});renderModal();return}if(a==='go')qfPopGo();else if(a==='rule'){qfRulesOpen(t.dataset.v)}else if(a==='rules')qfRulesOpen()}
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
