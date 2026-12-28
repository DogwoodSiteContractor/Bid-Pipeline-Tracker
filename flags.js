/* Flags & errors: checks run on the estimate automatically. Before the Proposal tab will open, someone has to
   review this page and acknowledge it. A changed set of open flags asks for a new acknowledgement. */
const FL_SEV={err:{n:'Errors',d:'probably wrong',ic:'🔴'},warn:{n:'Warnings',d:'worth a look',ic:'🟠'},info:{n:'Checks',d:'just so you know',ic:'🔵'}};
const flWorks=a=>!!a.crew||(a.res||[]).some(r=>r.kind==='labor'||r.kind==='equipment');
const flTimed=['hrs','shifts','days','weeks'];
function flRun(d,R){const out=[];const add=(sev,key,title,detail,go)=>out.push({sev,key,title,detail:detail||'',go});
  const lbl=it=>`${it.code?it.code+' ':''}${it.desc||'(no description)'}`;const tax=num(R.ctx.tax)||0;const typed=[];const seen=new Map();
  const qUsed=new Set();d.items.forEach(it=>(it.acts||[]).forEach(a=>(a.res||[]).forEach(r=>{if(r.src&&r.src.q)qUsed.add(r.src.q)})));
  const H=flHist();
  d.items.forEach((it,i)=>{const x=R.items[i];if(!x)return;const L=lbl(it);const go={t:'item',id:it.id};const alt=!!it.alt;
    if(!(x.q>0))add('err','qty0:'+it.id,`${L}: quantity is 0`,alt?'Alternate':'Enter a quantity, or remove the item if it isn’t in the bid.',go);
    if(!(x.total>0)&&!alt)add('err','nocost:'+it.id,`${L}: no cost`,'Nothing priced on this bid item, so it bids at $0.',go);
    if(alt&&!(x.total>0))add('info','alt0:'+it.id,`${L}: alternate priced at $0`,'',go);
    (it.acts||[]).forEach((a,j)=>{const A=x.acts[j]||{};const ag={t:'act',id:a.id};const al=a.desc&&normH(a.desc)!==normH(it.desc||'')?`${L} › ${a.desc}`:L;
      if(flWorks(a)&&!(A.hrs>0))add('err','noprod:'+a.id,`${al}: no production time`,'It has a crew or labor/equipment but no production rate or hours, so its labor and equipment cost $0.',ag);
      if(a.crew&&a.crew.id&&!cbById(a.crew.id))add('err','crewgone:'+a.id,`${al}: crew “${a.crew.name||a.crew.desc||'?'}” isn’t in the codebook anymore`,'It still prices from the copy saved on the estimate. Pick a current crew to be sure the rates are right.',ag);
      if(flWorks(a)&&flTimed.includes(a.mode))typed.push(al);
      (a.res||[]).forEach(r=>{const rn=r.desc||r.code||r.kind;const rl=normH(rn)!==normH(a.desc||'')&&normH(rn)!==normH(it.desc||'')?`${al} › ${rn}`:`${al} (${r.kind} line)`;const f=num(r.factor);
        if(!(num(r.price)>0)&&!r.lump&&!(r.kind==='labor'&&num(r.otp)>0))add('err','res0:'+r.id,`${rl}: $0 price`,'',ag);
        if(f===0)add('err','fac0:'+r.id,`${rl}: quantity factor is 0`,'',ag);
        const cb=r.cb&&cbById(r.cb);if(r.cb&&!cb)add('warn','cbgone:'+r.id,`${rl}: no longer in the codebook`,'Its price won’t update with the codebook.',ag);
        if(cb&&!r.src&&num(r.price)>0){const cp=num(cbCost(cb))||0;if(cp>0){const k=num(r.price)/cp;if(k>1.5||k<0.5)add('warn','cbprice:'+r.id,`${rl}: ${money2(r.price)} vs codebook ${money2(cp)}`,`${k>1?fmtN((k-1)*100,0)+'% higher':fmtN((1-k)*100,0)+'% lower'} than the codebook.`,ag)}}
        if(r.kind==='material'&&tax>0&&r.tax===false&&!(r.src&&r.src.q))add('warn','notax:'+r.id,`${rl}: material without sales tax`,`Tax is ${fmtN(tax,2)}% on this estimate.`,ag);
        const w=num(r.waste)||0;if(w>25||w<0)add('warn','waste:'+r.id,`${rl}: waste ${fmtN(w,1)}%`,w<0?'Negative waste lowers the quantity.':'Unusually high.',ag)})});
    if(!alt&&x.total>0&&(x.c.sub||0)>0.5*x.total&&!(it.acts||[]).some(a=>(a.res||[]).some(r=>r.kind==='sub'&&r.src&&r.src.q)))add('warn','subnoq:'+it.id,`${L}: mostly sub cost with no sub quote applied`,`${money(x.c.sub)} of ${money(x.total)} is sub cost.`,go);
    if(!alt&&x.q>0&&x.unitPrice>0&&H){const hk=flKey(it);const P=H.get(hk);if(P&&P.length>=3){const s=[...P].sort((a,b)=>a-b);const med=s[Math.floor(s.length/2)];const k=x.unitPrice/med;
      if(k>2||k<0.5)add('warn','hist:'+it.id,`${L}: ${money2(x.unitPrice)}/${it.unit||'unit'} is ${k>1?fmtN(k,1)+'× higher':fmtN(1/k,1)+'× lower'} than usual`,`Recent estimates: ${money2(med)}/${it.unit||'unit'} typical (${P.length} estimates, ${money2(s[0])}–${money2(s[s.length-1])}).`,go)}}
    if(!alt){const dk=normH(it.desc||'')+'|'+(it.unit||'');if(it.desc&&seen.has(dk))add('warn','dup:'+it.id,`${L}: listed twice`,`Same description and unit as ${seen.get(dk)}.`,go);else seen.set(dk,lbl(it))}});
  // Project tab: what's still blank
  if(S.est&&!S.est.tpl){const b=byId(S.bids,S.est.bidId);const I=estInfo(d,b);const pg={tab:'info'};const miss=(cond,key,what,why)=>{if(cond)add('warn','info-'+key,`Project tab: ${what}`,why,pg)};
    miss(!(I.engineer&&String(I.engineer.name||'').trim()),'eng','no engineer','It goes on the proposal’s first inclusion.');
    miss(!I.planRev,'plandate','no plan date','It goes on the proposal’s first inclusion.');
    miss(!String(I.planRevNote||'').trim(),'planset','no plan set / revision','e.g. “LDP Resubmittal 6” — it goes on the proposal’s first inclusion.');
    miss(!(I.owner&&String(I.owner.name||'').trim()),'owner','no Owner / GC','');
    miss(!String(I.location||'').trim(),'loc','no location','');
    miss(!String(I.projectType||'').trim(),'type','no project type','');
    miss(!String((I.addr&&I.addr.street)||'').trim(),'addr','no project street address','');
    miss(!I.start,'start','no estimated start date','');
    miss(!!b&&!b._sbx&&!folderOk(rfqOf(b).folder),'spfolder','no SharePoint project folder','Emailed proposal PDFs are saved there. Pick it on the Project tab.');}
  // job length & time-based indirects
  const timed=(d.ind||[]).some((l,k)=>['week','month','day'].includes(l.basis)&&(num(l.rate)||0)>0&&(l.qty==null||l.qty===''));
  if(timed&&!(R.dur.days>0))add('err','dur0',`Job length is 0 days`,'Weekly, monthly and daily indirects (supervision, trucks, rentals…) come out to $0. Add production to the bid items or type the duration on Schedule & indirects.',{tab:'ind'});
  if(R.total>0&&R.marginPct<0)add('err','margin',`Negative margin (${fmtN(R.marginPct,1)}%)`,'The bid total is below cost.',{tab:'sum'});
  // quotes received but not used
  if(S.est&&S.est.bidId)(S.quotes||[]).filter(q=>q.bid_id===S.est.bidId&&/received/i.test(q.status||'')&&!qUsed.has(q.id)).forEach(q=>{const v=byId(S.vendors||[],q.vendor_id);add('warn','qunused:'+q.id,`${v?.company||'A vendor'}’s quote isn’t used in the estimate`,q.amount?`Quote total ${money(q.amount)}.`:'',{tab:'quotes'})});
  // mobilization & erosion control (the calculators on Resources)
  if(typeof mobCalc==='function'){const C=mobCalc(d);const ma=mobApplied(d);if(C.total>0&&ma==null)add('warn','mob-none','Mobilization calculator not applied',`Calculator says ${money(C.total)}.`,{tab:'res'});else if(ma!=null&&Math.abs(ma-C.total)>=0.5)add('warn','mob-stale',`Mobilization is out of date`,`The bid item has ${money(ma)}; with today’s machines it’s ${money(C.total)}.`,{tab:'res'});
    const ec=ecmItems(d);if(ec.length){const t=ecmTarget(d);const E2=ecmCalc(d,R);if(!t)add('warn','ec-none','Erosion control on the bid but no EC maintenance item','',{tab:'res'});else{const ea=ecmApplied(d);if(E2.days>0&&(ea==null||Math.abs(ea-E2.days)>=0.05))add('warn','ec-stale','EC maintenance days out of date',`${t.code} has ${ea!=null?fmtN(ea,1)+' days':'no days'}; the calculator says ${fmtN(E2.days,1)}.`,{tab:'res'})}}}
  // checks
  const big=R.items.map((x,i)=>({x,it:d.items[i]})).filter(o=>!o.it.alt&&o.x.total>0).sort((a,b)=>b.x.total-a.x.total).slice(0,5);
  if(big.length&&R.cost>0)add('info','top5','Biggest cost items',big.map(o=>`${lbl(o.it)} ${money(o.x.total)} (${fmtN(o.x.total/R.cost*100,0)}%)`).join(' · '));
  if(R.ot>0)add('info','ot',`Overtime adds ${money(R.ot)}`,'From the work schedule on Schedule & indirects.',{tab:'ind'});
  if(typed.length)add('info','typed',`${typed.length} activit${typed.length===1?'y uses':'ies use'} typed hours/days instead of a production rate`,typed.slice(0,6).join(' · ')+(typed.length>6?' …':''));
  return out}
const flKey=it=>it.tpl?'t:'+it.tpl:'d:'+normH(it.desc||'')+'|'+String(it.unit||'').toUpperCase();
// unit prices of the same bid items in recent estimates (loaded once, in the background)
function flHist(){const F=S.flHist;if(F&&F.map)return F.map;if(!F&&S.est&&S.est.row&&sb){S.flHist={loading:true};flHistLoad()}return null}
async function flHistLoad(){try{const me=S.est&&S.est.row&&S.est.row.id;const {data,error}=await sb.from('estimates').select('id,data').order('updated_at',{ascending:false}).limit(30);if(error)throw error;
  const m=new Map();(data||[]).filter(r=>r.id!==me&&r.data&&Array.isArray(r.data.items)).forEach(r=>{try{const R=estCalc(r.data);r.data.items.forEach((it,i)=>{const x=R.items[i];if(it.alt||!x||!(x.q>0)||!(x.unitPrice>0))return;const k=flKey(it);if(!m.has(k))m.set(k,[]);m.get(k).push(x.unitPrice)})}catch(e){}});
  S.flHist={map:m}}catch(e){S.flHist={map:new Map()}}if(S.view==='estimate')render()}
// per-estimate state: flags marked OK, and the acknowledgement
function flState(d){if(!d.flags||typeof d.flags!=='object')d.flags={ok:{},ack:null};d.flags.ok=d.flags.ok||{};return d.flags}
function flagsFor(d,R){const all=flRun(d,R);const ok=(d.flags&&d.flags.ok)||{};const open=all.filter(f=>!ok[f.key]);const sig=flSig(open.filter(f=>f.sev!=='info').map(f=>f.key));
  return {all,open,okd:all.filter(f=>ok[f.key]),sig,count:open.filter(f=>f.sev!=='info').length,errs:open.filter(f=>f.sev==='err').length}}
function flSig(keys){const s=[...keys].sort().join('|');let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return keys.length+':'+h}
function flAcked(d,R,F){const a=d.flags&&d.flags.ack;if(!a)return false;return a.sig===(F||flagsFor(d,R)).sig}
const flWho=()=>(S.profile&&S.profile.full_name)||'';
function flagsView(d,R,ro){const F=flagsFor(d,R);const ack=d.flags&&d.flags.ack;const acked=flAcked(d,R,F);
  const card=(f,isOk)=>`<div class="fl-row fl-${f.sev}${isOk?' okd':''}"><span class="fl-ic">${FL_SEV[f.sev].ic}</span><div class="fl-tx"><b>${esc(f.title)}</b>${f.detail?`<div class="small dim">${esc(f.detail)}</div>`:''}${isOk?`<div class="small dim">Marked OK by ${esc(d.flags.ok[f.key].by||'')} · ${esc(new Date(d.flags.ok[f.key].at).toLocaleDateString())}</div>`:''}</div>
    <div class="fl-acts">${f.go?`<button class="btn sm" data-flx="go" data-v="${esc(JSON.stringify(f.go))}">Go to it</button>`:''}${ro||f.sev==='info'?'':isOk?`<button class="btn sm ghost" data-flx="unok" data-v="${esc(f.key)}">Undo OK</button>`:`<button class="btn sm ghost" data-flx="ok" data-v="${esc(f.key)}">OK, it’s right</button>`}</div></div>`;
  const grp=sev=>{const L=F.open.filter(f=>f.sev===sev);if(!L.length)return '';return `<div class="fl-grp"><h3>${FL_SEV[sev].ic} ${FL_SEV[sev].n} <span class="dim">${L.length} · ${FL_SEV[sev].d}</span></h3>${L.map(f=>card(f)).join('')}</div>`};
  const head=acked?`<div class="fl-ack ok"><b>✓ Reviewed</b><span>by ${esc(ack.by||'')} · ${esc(new Date(ack.at).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))} — the proposal is unlocked.</span>${ro?'':`<button class="btn sm" data-act="est-tab" data-v="prop">Go to the proposal →</button>`}</div>`
    :`<div class="fl-ack"><div><b>${F.count?`${F.count} flag${F.count===1?'':'s'} to review`:'No flags'}${F.errs?` · ${F.errs} error${F.errs===1?'':'s'}`:''}</b><span>${ack?'Something changed since the last review. ':''}Look these over, fix what’s wrong or mark it OK, then acknowledge to unlock the proposal.</span></div>
      ${ro?'':`<button class="btn primary" data-flx="ack">${F.errs?`I’ve reviewed the ${F.errs} error${F.errs===1?'':'s'} — unlock the proposal`:'I’ve reviewed this — unlock the proposal'}</button>`}</div>`;
  return `<div class="fl">${head}${F.open.length?grp('err')+grp('warn')+grp('info'):'<div class="empty">Nothing flagged on this estimate. 👍</div>'}
    ${F.okd.length?`<details class="fl-okd"><summary>Marked OK (${F.okd.length})</summary>${F.okd.map(f=>card(f,true)).join('')}</details>`:''}
    <p class="hint">Checks run automatically as you build. ${S.flHist&&S.flHist.loading?'Still loading recent estimates to compare prices…':'Unit prices are compared with the same bid items in your 30 most recent estimates.'} “OK, it’s right” silences a flag on this estimate only.</p></div>`}
function flagsGate(d,R){const F=flagsFor(d,R);const ack=d.flags&&d.flags.ack;
  return `<div class="fl-gate panel pad"><div class="fl-gate-ic">🚩</div><h2>Review Flags & errors first</h2><p>${ack?'The estimate changed since its flags were last reviewed.':'Before a proposal can be made, someone has to look over this estimate’s flags and acknowledge them.'} ${F.count?`There ${F.count===1?'is':'are'} <b>${F.count}</b> open flag${F.count===1?'':'s'}${F.errs?`, ${F.errs} of them error${F.errs===1?'':'s'}`:''}.`:'Nothing is flagged right now — it takes one click.'}</p>
    <button class="btn primary" data-act="est-tab" data-v="flags">Open Flags & errors</button></div>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-flx]');if(!t||!S.est||!S.est.data)return;const d=S.est.data;const a=t.dataset.flx;
  if(a==='ok'){flState(d).ok[t.dataset.v]={by:flWho(),at:new Date().toISOString()};estTouch();render()}
  else if(a==='unok'){delete flState(d).ok[t.dataset.v];estTouch();render()}
  else if(a==='ack'){const R=estCalc(d);const F=flagsFor(d,R);flState(d).ack={by:flWho(),at:new Date().toISOString(),sig:F.sig,open:F.count};estTouch();S.est.tab='prop';render();window.scrollTo(0,0);toast('Flags reviewed — proposal unlocked')}
  else if(a==='go'){let g;try{g=JSON.parse(t.dataset.v)}catch(_){return}const E=S.est;
    if(g.tab){E.tab=g.tab;render();window.scrollTo(0,0);return}
    const f=estFind(d,g.t,g.id);if(!f)return;const open=estOpenSet();if(g.t==='act'){open.add(f.it.id);open.add(f.it.sec)}else{open.add(f.o.sec);open.add(f.o.id)}estOpenSave();
    E.tab='build';E.sel={t:g.t,id:g.id};render();requestAnimationFrame(()=>{const r=document.querySelector(`#eo-scroll tr[data-id="${CSS.escape(g.id)}"]`);if(r){r.scrollIntoView({block:'center'});r.classList.add('fl-flash');setTimeout(()=>r.classList.remove('fl-flash'),1500)}})}});
/* Proposal tab: lock the page; the settings column and the proposal preview each scroll on their own */
function prLockSync(){const g=document.querySelector('#main .pr-grid');const on=!!g&&window.innerWidth>1100;const H=document.documentElement;
  if(on&&!H.classList.contains('pr-lock'))window.scrollTo(0,0);H.classList.toggle('pr-lock',on);
  if(on){const z=parseFloat(getComputedStyle(H).getPropertyValue('--z'))||1;g.style.setProperty('--prtop',(g.getBoundingClientRect().top/z)+'px')}}
new MutationObserver(()=>prLockSync()).observe(document.getElementById('main')||document.body,{childList:true});
addEventListener('resize',prLockSync);

/* Project tab: empty boxes fill in from the bid form (never overwrites what someone typed on the estimate) */
function infoSeed(I,b){let ch=false;const set=(o,k,v)=>{if(v!=null&&String(v).trim()!==''&&(o[k]==null||String(o[k]).trim()==='')){o[k]=v;ch=true}};const r=rfqOf(b);
  set(I,'location',b.location);set(I,'projectType',b.project_type);set(I,'planRev',r.planDate);set(I,'planRevNote',r.planSet);set(I,'start',b.start_date);
  // Owner / GC: the GC that gets the proposal (or the owner when there's no GC)
  const gcId=(propIds(b)||[])[0];const gc=gcId&&byId(S.clients,gcId);if(gc&&I.owner){set(I.owner,'name',gc.company);set(I.owner,'contact',(b.client_contacts||{})[gcId]);set(I.owner,'address',gc.address);
    const k=(gc.contacts||[]).find(x=>normH(x.name)===normH((b.client_contacts||{})[gcId]||''));if(k){set(I.owner,'phone',k.phone);set(I.owner,'email',k.email)}}
  // engineer: typed on the bid, or an engineering firm on the bid
  if(I.engineer){const eng=r.engineer||((b.client_ids||[]).map(id=>byId(S.clients,id)).find(c=>c&&/engineer/i.test(c.type||''))||{}).company;set(I.engineer,'name',eng);const ec=eng&&infoClient(eng);if(ec)set(I.engineer,'address',ec.address)}
  // street address, when the bid's location is one ("123 Main St, Cumming, GA 30040")
  const a=String(b.location||'').trim();const m=a.match(/^(\d+[^,]*),\s*([^,]+),\s*([A-Za-z]{2})\.?\s*(\d{5})?/);if(m&&I.addr){set(I.addr,'street',m[1]);set(I.addr,'city',m[2]);set(I.addr,'state',m[3].toUpperCase());set(I.addr,'zip',m[4])}
  return ch}

/* Project tab: the bid's SharePoint project folder — pick it, open it, and check it before proposals get saved there */
function spCard(b,ro){if(!b||b._sbx)return '';const r=rfqOf(b);const ok=folderOk(r.folder);const C=S.spChk&&S.spChk.bid===b.id?S.spChk:null;const ms=typeof msAccess==='function';
  const body=ok?`<div class="spc-f"><span class="spc-ic">📁</span><div><b>${esc(r.folderName||'Project folder')}</b><div class="small dim spc-url">${esc(r.folder)}</div></div><a class="btn sm" href="${esc(r.folder)}" target="_blank" rel="noopener">Open ↗</a></div>
      ${C?C.busy?'<div class="small dim">Checking…</div>':C.err?`<div class="spc-bad">✕ ${esc(C.err)}</div>`:`<div class="spc-ok">✓ Found it${C.path?` — <b>${esc(C.path)}</b>`:''}. ${C.n} item${C.n===1?'':'s'} inside${C.prop?'; proposals go in its <b>Proposals</b> folder.':'; a <b>Proposals</b> folder will be made there on the first email.'}</div>${C.kids&&C.kids.length?`<div class="spc-kids">${C.kids.slice(0,12).map(k=>`<span>${k.folder?'📁':'📄'} ${esc(k.name)}</span>`).join('')}${C.kids.length>12?`<span class="dim">+${C.kids.length-12} more</span>`:''}</div>`:''}`:''}
      <div class="spc-acts"><button class="btn sm" data-spc="check">✓ Check the folder</button>${ro?'':'<button class="btn sm ghost" data-spc="pick">Change folder…</button>'}</div>`
    :`<div class="spc-bad">No SharePoint folder picked for this bid yet — proposal PDFs can’t be saved.</div>${ro?'':'<div class="spc-acts"><button class="btn sm primary" data-spc="pick">Pick the project folder…</button></div>'}`;
  return `<section class="ic spc"><header>${ii('bld')}<h3>SharePoint project folder</h3></header><div class="ic-b">${body}<p class="hint" style="margin:8px 0 0">The same folder as on the bid form. Emailed proposals are saved to its <b>Proposals</b> folder.</p></div></section>`}
async function spCheck(b){S.spChk={bid:b.id,busy:true};render();try{const r=rfqOf(b);const enc='u!'+btoa(unescape(encodeURIComponent(String(r.folder).trim()))).replace(/=+$/,'').replace(/\//g,'_').replace(/\+/g,'-');
    const it=await msJ(`/shares/${enc}/driveItem?$select=id,name,folder,parentReference,webUrl`);if(!it.folder)throw new Error('That link is a file, not a folder.');
    const kids=(await msJ(`/drives/${it.parentReference.driveId}/items/${it.id}/children?$select=name,folder,file&$top=200`)).value||[];
    const path=[String(it.parentReference.path||'').replace(/^.*root:\/?/,'').split('/').filter(Boolean).slice(-2).join(' › '),it.name].filter(Boolean).join(' › ');
    S.spChk={bid:b.id,n:kids.length,kids:kids.sort((a,c)=>(!!c.folder-!!a.folder)||a.name.localeCompare(c.name)),prop:kids.some(k=>k.folder&&/^proposals?$/i.test(k.name)),path}}
  catch(e){S.spChk={bid:b.id,err:/not connected|Connect/i.test(e.message||'')?'Connect Microsoft 365 first (My profile → Connect), then check again.':`Couldn’t open that folder (${errMsg(e)}). Pick it again.`}}render()}
document.addEventListener('click',e=>{const t=e.target.closest('[data-spc]');if(!t||!S.est)return;const b=byId(S.bids,S.est.bidId);if(!b)return;
  if(t.dataset.spc==='check')spCheck(b);
  else if(t.dataset.spc==='pick'){const r=rfqOf(b);spPickOpen(async({url,id,drive,name})=>{r.folder=url;r.folderRef={drive,id};r.folderName=name;
      try{await run(sb.from('bids').update({rfq:r,updated_by:S.session.user.id}).eq('id',b.id));toast(`Project folder set to “${name}”`)}catch(err){toast(errMsg(err))}spCheck(b)},{folders:true,title:'Pick the project folder',start:folderOk(r.folder)?r.folder:undefined})}});
