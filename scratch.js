/* ============ Scratchpad: notes + Excel-style sheets, docked or popped out into its own window ============
   Pads are private (table scratch_pads, owner only) unless shared. A pad can be attached to a bid; then
   notes can go to the bid's notes, numbers into the estimate, and a sheet can be attached to the bid as backup (bid_sheets).
   The spreadsheet is Univer (Apache-2.0), bundled in vendor/univer and loaded only when a sheet is opened. */
const PAD={open:false,list:null,cur:null,tab:null,uv:null,uvTab:null,popped:null,win:false,saveT:null,dirty:false,sheets:{},bc:null,wid:Math.random().toString(36).slice(2)};
const PAD_LIB='vendor/univer/canopy-sheet.js?v=170',PAD_CSS='vendor/univer/canopy-sheet.css?v=170';
const padOn=()=>typeof isDev==='function'&&isDev();
function padBtn(){if(!padOn()||PAD.win)return '';return `<button class="pad-tbtn${PAD.open?' on':''}" data-pad="toggle" title="Scratchpad (Ctrl+Shift+S)" aria-label="Scratchpad">📝<span>Scratchpad</span></button>`}
const padRoot=()=>{let r=document.getElementById('pad-root');if(!r){r=document.createElement('div');r.id='pad-root';document.body.appendChild(r)}return r};
const padTabOf=()=>PAD.cur&&(PAD.cur.tabs||[]).find(t=>t.id===PAD.tab);
const padDark=()=>document.documentElement.dataset.theme==='dark'||(document.documentElement.dataset.theme!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);
const padMine=p=>p&&S.session&&p.owner===S.session.user.id;
const padRO=()=>!padMine(PAD.cur);
function padErr(e){const m=e&&e.message||String(e);return /does not exist|relation|schema cache/i.test(m)?'Scratchpad needs update 84 in Supabase.':m}

/* ---------- data ---------- */
async function padLoadList(){try{const {data,error}=await sb.from('scratch_pads').select('id,title,bid_id,shared,owner,owner_name,updated_at').order('updated_at',{ascending:false}).limit(300);if(error)throw error;PAD.list=data||[];PAD.err=''}catch(e){PAD.list=[];PAD.err=padErr(e)}return PAD.list}
async function padOpen(id){await padFlush();try{const {data,error}=await sb.from('scratch_pads').select('*').eq('id',id).single();if(error)throw error;PAD.cur=data;PAD.cur.tabs=Array.isArray(data.tabs)?data.tabs:[];
    if(!PAD.cur.tabs.length)PAD.cur.tabs=[padNewTab('note')];PAD.tab=(PAD.cur.tabs.find(t=>t.id===localStorage.getItem('bp.padtab.'+id))||PAD.cur.tabs[0]).id;localStorage.setItem('bp.pad',id)}catch(e){toast(padErr(e));return}
  padShell()}
function padNewTab(kind,name){return kind==='sheet'?{id:newId(),kind:'sheet',name:name||'Sheet',wb:null}:{id:newId(),kind:'note',name:name||'Notes',html:''}}
async function padCreate(bidId,title){const b=bidId&&byId(S.bids,bidId);const row={owner:S.session.user.id,owner_name:myName(),title:title||(b?b.name+' — scratch':'Scratch '+new Date().toLocaleDateString()),bid_id:bidId||null,tabs:[padNewTab('note'),padNewTab('sheet','Sheet 1')]};
  try{const {data,error}=await sb.from('scratch_pads').insert(row).select().single();if(error)throw error;(PAD.list=PAD.list||[]).unshift(data);return data}catch(e){toast(padErr(e));return null}}
function padTouch(){if(padRO())return;PAD.dirty=true;clearTimeout(PAD.saveT);PAD.saveT=setTimeout(padFlush,900);padStatus('Saving…')}
async function padFlush(){clearTimeout(PAD.saveT);if(!PAD.cur||!PAD.dirty||padRO())return;PAD.dirty=false;padGrab();const c=PAD.cur;
  try{const {error}=await sb.from('scratch_pads').update({title:c.title,bid_id:c.bid_id,shared:c.shared,tabs:c.tabs,updated_at:new Date().toISOString()}).eq('id',c.id);if(error)throw error;
    const l=(PAD.list||[]).find(x=>x.id===c.id);if(l)Object.assign(l,{title:c.title,bid_id:c.bid_id,shared:c.shared,updated_at:new Date().toISOString()});padStatus('Saved');padCast({t:'saved',id:c.id})}
  catch(e){PAD.dirty=true;padStatus('Not saved — '+padErr(e),true)}}
function padStatus(t,bad){const e=document.getElementById('pad-st');if(e){e.textContent=t;e.classList.toggle('bad',!!bad)}}
// copy what's on screen into the pad before saving or switching tabs
function padGrab(){const t=padTabOf();if(!t)return;if(t.kind==='note'){const el=document.getElementById('pad-note');if(el)t.html=el.innerHTML}
  else if(PAD.uv&&PAD.uvTab===t.id){try{const wb=PAD.uv.api.getActiveWorkbook();if(wb)t.wb=wb.save()}catch(e){}}}

/* ---------- windows talk to each other ---------- */
function padCast(m){try{(PAD.bc=PAD.bc||new BroadcastChannel('canopy-pad')).postMessage({...m,from:PAD.wid})}catch(e){}}
function padListen(){try{PAD.bc=PAD.bc||new BroadcastChannel('canopy-pad');PAD.bc.onmessage=e=>{const m=e.data||{};if(m.from===PAD.wid)return;
  if(m.t==='popped'&&!PAD.win){if(PAD.cur&&PAD.cur.id===m.id){padGrab();PAD.dirty=false;padUnmountSheet()}PAD.popped=m.id;if(PAD.open)padShell()}
  else if(m.t==='docked'&&!PAD.win){if(PAD.popped===m.id)PAD.popped=null;PAD.open=true;padOpen(m.id);render()}
  else if(m.t==='ping'&&!PAD.win){padCast({t:'pong',id:m.id})}
  else if(m.t==='pong'&&PAD.win){PAD.mainUp=true}
  else if(m.t==='apply'&&!PAD.win){padApplyHere(m)}
  else if(m.t==='applied'&&PAD.win){padToast(m.msg)}
  else if(m.t==='saved'&&PAD.list){padLoadList().then(()=>{if(PAD.open)padHead()})}}}catch(e){}}
function padToast(t){toast(t)}

/* ---------- the panel ---------- */
async function padToggle(force){PAD.open=force!=null?force:!PAD.open;if(PAD.open){if(!PAD.list)await padLoadList();if(!PAD.cur){const last=localStorage.getItem('bp.pad');const id=(PAD.list.find(p=>p.id===last)||PAD.list.find(p=>padMine(p))||{}).id;if(id)await padOpen(id);else padShell()}else padShell()}
  else{await padFlush();padUnmountSheet();padRoot().innerHTML='';document.documentElement.classList.remove('pad-docked')}render()}
function padShell(){const r=padRoot();if(!PAD.open&&!PAD.win){r.innerHTML='';return}document.documentElement.classList.toggle('pad-docked',!PAD.win);
  r.className=PAD.win?'pad-full':'pad-dock';r.style.setProperty('--padw',(+localStorage.getItem('bp.padw')||560)+'px');
  if(!PAD.win&&PAD.cur&&PAD.popped===PAD.cur.id){padUnmountSheet();r.innerHTML=`<div class="pad"><div class="pad-h1"><b>📝 ${esc(PAD.cur.title)}</b><span class="pad-sp"></span><button class="pad-x" data-pad="close" title="Close">×</button></div>
    <div class="pad-away"><div>This pad is open in its own window.</div><button class="btn primary" data-pad="focuswin">Go to that window</button><button class="btn" data-pad="dockback">Bring it back here</button></div></div>`;return}
  r.innerHTML=`<div class="pad">${PAD.win?'':'<div class="pad-grip" title="Drag to resize"></div>'}<div class="pad-head" id="pad-head"></div><div class="pad-tabs" id="pad-tabs"></div><div class="pad-body" id="pad-body"></div></div>`;
  padHead();padTabs();padBody()}
function padHead(){const h=document.getElementById('pad-head');if(!h)return;const c=PAD.cur;const L=PAD.list||[];const ro=padRO();
  const mine=L.filter(p=>padMine(p)),team=L.filter(p=>!padMine(p));const b=c&&c.bid_id&&byId(S.bids,c.bid_id);
  const bids=(S.bids||[]).filter(x=>!x.archived).slice().sort((a,z)=>String(a.name).localeCompare(String(z.name)));
  h.innerHTML=`<div class="pad-h1"><select class="field sm pad-pick" data-pad="pick" title="Your pads">${c?'':'<option value="">Pick a pad…</option>'}
      <optgroup label="My pads">${mine.map(p=>`<option value="${p.id}"${c&&p.id===c.id?' selected':''}>${esc(p.title)}</option>`).join('')}</optgroup>
      ${team.length?`<optgroup label="Shared with me">${team.map(p=>`<option value="${p.id}"${c&&p.id===c.id?' selected':''}>${esc(p.title)} · ${esc(p.owner_name||'')}</option>`).join('')}</optgroup>`:''}
      <option value="__new">＋ New pad…</option></select>
    <span class="pad-sp"></span><span class="pad-st" id="pad-st">${PAD.err?esc(PAD.err):ro&&c?'Read-only · '+esc(c.owner_name||''):''}</span>
    ${c?(PAD.win?`<button class="btn sm" data-pad="dockback" title="Put it back beside Canopy">⇲ Dock back</button>`:`<button class="btn sm" data-pad="popout" title="Open it in its own window — drag it to another screen and make it full size">⧉ Pop out</button>`):''}
    ${c?`<button class="btn sm primary" data-pad="apply">Apply to bid ▾</button>`:''}${PAD.win?'':'<button class="pad-x" data-pad="close" title="Close">×</button>'}</div>
  ${c?`<div class="pad-h2"><input class="field sm pad-title" data-pad="title" value="${esc(c.title)}"${ro?' disabled':''} aria-label="Pad name">
    <select class="field sm pad-bid" data-pad="bid"${ro?' disabled':''} title="Attach this pad to a bid"><option value="">🔗 Not on a bid</option>${bids.map(x=>`<option value="${x.id}"${b&&x.id===b.id?' selected':''}>🔗 ${esc(x.name)}</option>`).join('')}</select>
    ${ro?'':`<button class="pad-share${c.shared?' on':''}" data-pad="share" title="${c.shared?'The team can open this pad (read-only). Click to make it private.':'Only you can see this pad. Click to share it with the team (read-only).'}">${c.shared?'👥 Shared':'🔒 Only me'}</button>`}</div>`:
    `<div class="pad-empty">${PAD.err?'':'No pad open. Pick one above or make a new one.'}<button class="btn primary" data-pad="new">＋ New pad</button></div>`}`}
function padTabs(){const e=document.getElementById('pad-tabs');if(!e)return;const c=PAD.cur;if(!c){e.innerHTML='';return}const ro=padRO();
  e.innerHTML=c.tabs.map(t=>`<button class="pad-tab${t.id===PAD.tab?' on':''}" data-pad="tab" data-id="${t.id}" title="${ro?'':'Double-click to rename · right-click for more'}">${t.kind==='sheet'?'▦':'📝'} ${esc(t.name)}</button>`).join('')+
    (ro?'':`<button class="pad-tab add" data-pad="addtab" title="Add a page">＋</button>`)}
function padBody(){const e=document.getElementById('pad-body');if(!e)return;const t=padTabOf();if(!t){padUnmountSheet();e.innerHTML='';return}
  if(t.kind==='note'){padUnmountSheet();const ro=padRO();
    e.innerHTML=`${ro?'':`<div class="pad-tb">${[['formatBlock:H1','H1'],['formatBlock:H2','H2'],['formatBlock:P','¶'],['bold','<b>B</b>'],['italic','<i>I</i>'],['underline','<u>U</u>'],['insertUnorderedList','•'],['insertOrderedList','1.'],['chk','☑'],['table','▦ Table'],['link','🔗'],['removeFormat','⌫']].map(([c,l])=>`<button class="ic" data-pad="fmt" data-c="${c}" title="${c.replace(/^formatBlock:/,'')}">${l}</button>`).join('')}</div>`}
      <div class="pad-note" id="pad-note" contenteditable="${ro?'false':'true'}" spellcheck="true" data-ph="Type notes here… paste screenshots, make checklists, add tables.">${t.html||''}</div>`;return}
  padMountSheet(e,t)}

/* ---------- spreadsheet (Univer) ---------- */
function padLib(){if(window.CanopySheet)return Promise.resolve();if(PAD.libP)return PAD.libP;
  return PAD.libP=new Promise((ok,no)=>{const l=document.createElement('link');l.rel='stylesheet';l.href=PAD_CSS;document.head.appendChild(l);const s=document.createElement('script');s.src=PAD_LIB;s.onload=()=>ok();s.onerror=()=>{PAD.libP=null;no(new Error('Could not load the spreadsheet'))};document.head.appendChild(s)})}
function padUnmountSheet(){if(!PAD.uv)return;try{PAD.uv.dispose&&PAD.uv.dispose()}catch(e){}PAD.uv=null;PAD.uvTab=null}
async function padMountSheet(host,t){padUnmountSheet();host.innerHTML='<div class="pad-load">Opening the spreadsheet…</div>';
  try{await padLib()}catch(e){host.innerHTML=`<div class="pad-load">${esc(e.message)}</div>`;return}
  if(padTabOf()!==t)return;host.innerHTML='<div class="pad-sheet" id="pad-sheet"></div>';const box=host.firstChild;
  const dark=padDark();const {univer,univerAPI}=CanopySheet.make(box,dark);
  const snap=t.wb||{id:t.id,name:t.name,sheetOrder:['s1'],sheets:{s1:{id:'s1',name:'Sheet1',rowCount:500,columnCount:26,cellData:{}}}};
  const wb=univerAPI.createWorkbook(snap);if(padRO())try{wb.setEditable(false)}catch(e){}
  PAD.uv={api:univerAPI,dispose:()=>{try{ev.dispose()}catch(e){}univer.dispose()}};PAD.uvTab=t.id;
  const ev=univerAPI.addEvent(univerAPI.Event.CommandExecuted,e=>{if(e.type===2&&!padRO())padTouch()})}
// the selected cells: their values, a number (one cell, or the total of several), and a label like B2:E6
function padSel(){try{const wb=PAD.uv.api.getActiveWorkbook(),ws=wb.getActiveSheet();const rg=ws.getSelection().getActiveRange();const V=rg.getValues();
    const nums=V.flat().map(v=>typeof v==='number'?v:typeof v==='string'&&v.trim()!==''&&isFinite(+v.replace(/[$,]/g,''))?+v.replace(/[$,]/g,''):null).filter(v=>v!=null);
    return {V,label:rg.getA1Notation(),num:nums.length?+nums.reduce((s,v)=>s+v,0).toFixed(6):null,n:nums.length,sheet:ws.getSheetName()}}catch(e){return null}}

/* ---------- apply to the bid ---------- */
function padApplyMenu(btn){const c=PAD.cur,t=padTabOf();if(!c||!t)return;document.querySelectorAll('.pad-menu').forEach(x=>x.remove());const b=c.bid_id&&byId(S.bids,c.bid_id);
  const m=document.createElement('div');m.className='pad-menu';let h='';
  if(!b)h+=`<div class="pad-mh">Pick the bid first</div><div class="pad-mi off">🔗<div>Attach this pad to a bid<small>Use the 🔗 box at the top of the pad</small></div></div>`;
  else if(t.kind==='sheet'){const s=padSel();const v=s&&s.num!=null?s.num:null;
    h+=`<div class="pad-mh">${s?`Selected ${esc(s.label)}${v!=null?' · '+(s.n>1?'total ':'')+fmtN(v,v%1?2:0):''}`:'Select a cell first'}</div>
      <div class="pad-mi${v==null?' off':''}" data-pm="qty">🎯<div>Into an estimate quantity…<small>A bid item, activity or resource quantity on ${esc(b.name)}</small></div></div>
      <div class="pad-mi${v==null?' off':''}" data-pm="price">💲<div>Into a price…<small>A resource’s unit price</small></div></div>
      <div class="pad-mh">Notes</div><div class="pad-mi${s?'':' off'}" data-pm="snote">🗒<div>Add the selected cells to the bid’s notes<small>As a small table of text</small></div></div>
      <div class="pad-mh">Whole sheet</div><div class="pad-mi" data-pm="attach">📎<div>Attach this sheet to the bid as backup<small>The team can open a copy from the bid. Attach again to update it.</small></div></div>`}
  else{const sel=String(window.getSelection()||'').trim();h+=`<div class="pad-mh">Notes</div><div class="pad-mi" data-pm="note">🗒<div>${sel?'Add the highlighted text to the bid’s notes':'Add this whole page to the bid’s notes'}<small>${esc(b.name)} · stamped with today’s date and your name</small></div></div>
      <div class="pad-mi" data-pm="copy">📋<div>Copy ${sel?'the highlighted text':'this page'}<small>As plain text</small></div></div>`}
  m.innerHTML=h;const r=btn.getBoundingClientRect();m.style.top=(r.bottom+6)+'px';m.style.right=Math.max(8,innerWidth-r.right)+'px';document.body.appendChild(m);
  m.onmousedown=e=>e.preventDefault();m.onclick=e=>{const it=e.target.closest('[data-pm]');if(!it||it.classList.contains('off'))return;m.remove();padApplyGo(it.dataset.pm)};
  setTimeout(()=>document.addEventListener('mousedown',function f(e){if(!m.contains(e.target)){m.remove();document.removeEventListener('mousedown',f)}}),0)}
const padTxt=html=>{const d=document.createElement('div');d.innerHTML=String(html||'').replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr)>/gi,'\n$&');return d.textContent.replace(/\n{3,}/g,'\n\n').trim()};
async function padApplyGo(k){const c=PAD.cur,b=byId(S.bids,c.bid_id);if(!b)return;
  if(k==='qty'||k==='price'){const s=padSel();if(!s||s.num==null)return;const msg={t:'apply',kind:k,v:s.num,label:`${PAD.cur.title} · ${s.label}`,bid:b.id};
    if(PAD.win){PAD.mainUp=false;padCast({t:'ping',id:c.id});padCast(msg);setTimeout(()=>{if(!PAD.mainUp)toast('Open Canopy in another window (on this bid’s estimate) to send numbers into it.')},1200)}else padApplyHere(msg);return}
  if(k==='note'||k==='snote'||k==='copy'){let text='';if(k==='snote'){const s=padSel();text=(s.V||[]).map(r=>r.map(v=>v==null?'':String(v)).join('\t')).join('\n')}
    else{const sel=String(window.getSelection()||'').trim();text=sel||padTxt((document.getElementById('pad-note')||{}).innerHTML)}
    if(!text){toast('Nothing to add');return}
    if(k==='copy'){try{await navigator.clipboard.writeText(text);toast('Copied')}catch(e){toast('Copy didn’t work here')}return}
    const stamp=`— ${new Date().toLocaleDateString()} ${myName()} (from Scratchpad: ${c.title})`;const notes=(b.notes?String(b.notes).replace(/\s+$/,'')+'\n\n':'')+stamp+'\n'+text;
    try{await run(sb.from('bids').update({notes,updated_by:S.session.user.id}).eq('id',b.id));b.notes=notes;toast(`Added to ${b.name}’s notes`);if(!PAD.win)render()}catch(e){toast(e.message||String(e))}return}
  if(k==='attach'){padGrab();const t=padTabOf();if(!t||!t.wb)return;
    try{const {error}=await sb.from('bid_sheets').upsert({bid_id:b.id,pad_id:c.id,tab_id:t.id,name:`${t.name} (${c.title})`,data:t.wb,created_by:S.session.user.id,created_by_name:myName(),updated_at:new Date().toISOString()},{onConflict:'pad_id,tab_id'});if(error)throw error;
      delete PAD.sheets[b.id];toast(`Attached to ${b.name}`);if(!PAD.win)render()}catch(e){toast(padErr(e))}}}
// in the main Canopy window: put a number into the open estimate
function padApplyHere(m){const E=S.est;const fail=t=>{toast(t);padCast({t:'applied',msg:t})};
  if(!E||!E.data||S.view!=='estimate')return fail('Open the bid’s estimate in Canopy first, then send the number again.');
  if(E.bidId!==m.bid){const b=byId(S.bids,m.bid);return fail(`The estimate open in Canopy isn’t ${b?b.name:'this pad’s bid'}.`)}
  if(typeof EC==='function'&&EC().ro)return fail('That estimate is read-only for you.');
  M={kind:'padsend',mode:m.kind,v:m.v,label:m.label,q:''};showModal();padCast({t:'applied',msg:'Pick where it goes in the Canopy window.'});try{window.focus()}catch(e){}}
function padSendModal(){const E=S.est,d=E.data,q=String(M.q||'').toLowerCase().trim();const hit=s=>!q||String(s||'').toLowerCase().includes(q);const P=M.mode==='price';
  const btn=(p,l,cur)=>`<button class="btn sm" data-psend="${p}">${l}${cur!=null&&cur!==''?` <span class="dim">(now ${fmtN(+cur||0,(+cur||0)%1?2:0)})</span>`:''}</button>`;let rows='';
  d.sections.forEach(sec=>{const its=d.items.filter(i=>i.sec===sec.id);let sh='';its.forEach(it=>{const ii=d.items.indexOf(it);let ih='';
    it.acts.forEach((a,ai)=>{let ah='';a.res.forEach((r,ri)=>{if(!hit(r.desc)&&!hit(a.desc)&&!hit(it.desc))return;ah+=`<div class="ps-r ps-res"><span>${esc(r.desc||'Resource')} <small class="dim">${esc(r.unit||'')}</small></span>${P?btn(`items.${ii}.acts.${ai}.res.${ri}.price`,'Set price',r.price):btn(`items.${ii}.acts.${ai}.res.${ri}.qty`,'Set qty',r.qty)}</div>`});
      if(!P&&(hit(a.desc)||hit(it.desc)))ah=`<div class="ps-r ps-act"><span>${esc(a.desc||'Activity')}</span>${btn(`items.${ii}.acts.${ai}.qty`,'Set qty',a.qty)}</div>`+ah;else if(ah)ah=`<div class="ps-r ps-act"><span>${esc(a.desc||'Activity')}</span></div>`+ah;ih+=ah});
    if(!P&&hit(it.desc))ih=`<div class="ps-r ps-item"><span><b>${esc(it.desc||'Bid item')}</b> <small class="dim">${esc(it.unit||'')}</small></span>${btn(`items.${ii}.qty`,'Set qty',it.qty)}</div>`+ih;else if(ih)ih=`<div class="ps-r ps-item"><span><b>${esc(it.desc||'Bid item')}</b></span></div>`+ih;sh+=ih});
    if(sh)rows+=`<div class="ps-sec">${esc(sec.name||'Section')}</div>${sh}`});
  return mhead(P?'Send a price to the estimate':'Send a quantity to the estimate',`${fmtN(M.v,M.v%1?2:0)} from ${M.label}`)+`<div class="mbody"><input class="field" id="ps-q" placeholder="Find a bid item, activity or resource…" value="${esc(M.q||'')}" autofocus>
    <div class="ps-list">${rows||'<div class="empty small">Nothing matches.</div>'}</div></div><div class="mfoot"><button class="btn" data-act="close">Cancel</button></div>`}
document.addEventListener('input',e=>{if(e.target.id==='ps-q'&&M&&M.kind==='padsend'){M.q=e.target.value;const p=e.target.selectionStart;renderModal();const i=document.getElementById('ps-q');if(i){i.focus();i.setSelectionRange(p,p)}}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-psend]');if(!t||!M||M.kind!=='padsend')return;const E=S.est;const path=t.dataset.psend.split('.');let o=E.data;for(let i=0;i<path.length-1;i++)o=o[path[i]];
  o[path[path.length-1]]=+M.v;estTouch();const v=M.v;closeModal();render();toast(`Set to ${fmtN(v,v%1?2:0)}`)});

/* ---------- on the bid page: its pads and attached sheets ---------- */
function padBidCard(b){if(!padOn())return '';if(!PAD.list&&!PAD.listing){PAD.listing=true;padLoadList().then(()=>{PAD.listing=false;render()})}
  if(PAD.sheets[b.id]===undefined){PAD.sheets[b.id]=null;sb.from('bid_sheets').select('id,name,created_by_name,updated_at').eq('bid_id',b.id).order('updated_at',{ascending:false}).then(({data,error})=>{PAD.sheets[b.id]=error?[]:data||[];render()})}
  const pads=(PAD.list||[]).filter(p=>p.bid_id===b.id),sh=PAD.sheets[b.id]||[];
  return `<div class="bp-card"><h4>📝 Scratchpads & worksheets <span class="dim small">🔧</span></h4>
    ${pads.map(p=>`<div class="pad-bl"><button class="linkbtn" data-pad="openpad" data-id="${p.id}">📝 ${esc(p.title)}</button><small class="dim">${padMine(p)?(p.shared?'shared':'only you'):esc(p.owner_name||'')}</small></div>`).join('')}
    ${sh.map(s=>`<div class="pad-bl"><button class="linkbtn" data-pad="viewsheet" data-id="${s.id}">▦ ${esc(s.name)}</button><small class="dim">${esc(s.created_by_name||'')} · ${fmtDate(String(s.updated_at).slice(0,10))}</small></div>`).join('')}
    ${pads.length||sh.length?'':'<div class="dim small">No notes or worksheets on this bid yet.</div>'}
    <button class="btn sm" data-pad="newfor" data-id="${b.id}">＋ New pad for this bid</button></div>`}
async function padViewSheet(id){try{const {data,error}=await sb.from('bid_sheets').select('*').eq('id',id).single();if(error)throw error;M={kind:'bidsheet',row:data};showModal();setTimeout(padViewMount,30)}catch(e){toast(padErr(e))}}
function padSheetView(){const r=M.row;return mhead(r.name,`Attached by ${r.created_by_name||'someone'} · ${fmtDate(String(r.updated_at).slice(0,10))} · read-only copy`)+`<div class="mbody"><div class="pad-view" id="pad-view"><div class="pad-load">Opening…</div></div></div>`}
async function padViewMount(){const h=document.getElementById('pad-view');if(!h||!M||M.kind!=='bidsheet')return;if(PAD.view){try{PAD.view.dispose()}catch(e){}PAD.view=null}
  try{await padLib()}catch(e){h.innerHTML=esc(e.message);return}h.innerHTML='';const {univer,univerAPI}=CanopySheet.make(h,padDark());const wb=univerAPI.createWorkbook(M.row.data);try{wb.setEditable(false)}catch(e){}PAD.view=univer}
// close the viewer cleanly when the modal goes away
new MutationObserver(()=>{if(PAD.view&&!document.getElementById('pad-view')){try{PAD.view.dispose()}catch(e){}PAD.view=null}}).observe(document.getElementById('modal')||document.body,{childList:true});

/* ---------- clicks, typing, keys ---------- */
document.addEventListener('click',async e=>{const t=e.target.closest('[data-pad]');if(!t)return;const a=t.dataset.pad;if(['pick','bid','title'].includes(a))return;e.preventDefault();
  if(a==='toggle')return padToggle();
  if(a==='close')return padToggle(false);
  if(a==='tab'){if(t.dataset.id===PAD.tab)return;padGrab();PAD.tab=t.dataset.id;localStorage.setItem('bp.padtab.'+PAD.cur.id,PAD.tab);padTabs();padBody();return}
  if(a==='addtab'){padTabMenu(t);return}
  if(a==='new'){const p=await padCreate(null);if(p)await padOpen(p.id);return}
  if(a==='newfor'){const p=await padCreate(t.dataset.id);if(p){PAD.open=true;await padOpen(p.id);render()}return}
  if(a==='openpad'){PAD.open=true;await padOpen(t.dataset.id);render();return}
  if(a==='viewsheet')return padViewSheet(t.dataset.id);
  if(a==='share'){PAD.cur.shared=!PAD.cur.shared;padHead();padTouch();toast(PAD.cur.shared?'Shared with the team (they can read it)':'Only you can see this pad now');return}
  if(a==='apply')return padApplyMenu(t);
  if(a==='fmt')return padFmt(t.dataset.c);
  if(a==='popout'){await padFlush();padGrab();const id=PAD.cur.id;const w=window.open(location.pathname+'?pad='+id,'canopy-pad-'+id,'popup=yes,width='+Math.min(screen.availWidth,1500)+',height='+Math.min(screen.availHeight,950));
    if(!w){toast('Your browser blocked the new window — allow pop-ups for Canopy');return}PAD.popped=id;PAD.winRef=w;padShell();return}
  if(a==='focuswin'){try{PAD.winRef&&PAD.winRef.focus()}catch(er){}return}
  if(a==='dockback'){if(PAD.win){await padFlush();padCast({t:'docked',id:PAD.cur.id});PAD.closing=true;window.close();return}try{PAD.winRef&&PAD.winRef.close()}catch(er){}const id=PAD.popped;PAD.popped=null;await padOpen(id);return}});
document.addEventListener('change',async e=>{const t=e.target.closest('[data-pad]');if(!t)return;const a=t.dataset.pad;
  if(a==='pick'){const v=t.value;if(v==='__new'){const p=await padCreate(null);if(p)await padOpen(p.id);else padHead();return}if(v)await padOpen(v);return}
  if(a==='bid'){PAD.cur.bid_id=t.value||null;padTouch();return}});
document.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.pad==='title'){PAD.cur.title=e.target.value;padTouch()}else if(e.target.id==='pad-note')padTouch()});
// tabs: double-click to rename, right-click to rename / duplicate / delete
document.addEventListener('dblclick',e=>{const t=e.target.closest('[data-pad="tab"]');if(!t||padRO())return;const tab=PAD.cur.tabs.find(x=>x.id===t.dataset.id);const n=prompt('Page name',tab.name);if(n&&n.trim()){tab.name=n.trim();padTabs();padTouch()}});
document.addEventListener('contextmenu',e=>{const t=e.target.closest('[data-pad="tab"]');if(!t||padRO())return;e.preventDefault();const tab=PAD.cur.tabs.find(x=>x.id===t.dataset.id);
  actmOpen(e.clientX,e.clientY,[['✏️','Rename',()=>{const n=prompt('Page name',tab.name);if(n&&n.trim()){tab.name=n.trim();padTabs();padTouch()}}],
    ['⧉','Duplicate',()=>{padGrab();const c=JSON.parse(JSON.stringify(tab));c.id=newId();c.name=tab.name+' copy';if(c.wb)c.wb.id=c.id;PAD.cur.tabs.splice(PAD.cur.tabs.indexOf(tab)+1,0,c);padTabs();padTouch()}],
    ['🗑','Delete this page',()=>{if(PAD.cur.tabs.length<2){toast('A pad needs at least one page');return}if(!confirm(`Delete “${tab.name}”? This can’t be undone.`))return;PAD.cur.tabs=PAD.cur.tabs.filter(x=>x!==tab);if(PAD.tab===tab.id){PAD.tab=PAD.cur.tabs[0].id;padBody()}padTabs();padTouch()}]])});
function padTabMenu(btn){const r=btn.getBoundingClientRect();actmOpen(r.left,r.bottom+4,[['📝','Notes page',()=>padAddTab('note')],['▦','Spreadsheet',()=>padAddTab('sheet')]])}
function padAddTab(k){padGrab();const n=PAD.cur.tabs.filter(t=>t.kind===k).length+1;const t=padNewTab(k,k==='sheet'?'Sheet '+n:'Notes '+n);PAD.cur.tabs.push(t);PAD.tab=t.id;padTabs();padBody();padTouch()}
// notes toolbar
function padFmt(c){const ed=document.getElementById('pad-note');if(!ed)return;ed.focus();
  if(c.startsWith('formatBlock:'))document.execCommand('formatBlock',false,c.split(':')[1]);
  else if(c==='chk'){document.execCommand('insertHTML',false,'<ul class="pad-chk"><li>&#8203;</li></ul>')}
  else if(c==='table'){const row=n=>'<tr>'+'<td>&#8203;</td>'.repeat(n)+'</tr>';document.execCommand('insertHTML',false,`<table class="pad-tbl"><tbody>${row(3).replace(/td>/g,'th>')}${row(3)}${row(3)}</tbody></table><p>&#8203;</p>`)}
  else if(c==='link'){const u=prompt('Link address (https://…)');if(u&&/^https?:\/\//i.test(u))document.execCommand('createLink',false,u)}
  else document.execCommand(c,false,null);padTouch()}
// checklist: click the box to tick it
document.addEventListener('mousedown',e=>{const li=e.target.closest('#pad-note .pad-chk>li');if(!li||padRO())return;const r=li.getBoundingClientRect();if(e.clientX-r.left<22){e.preventDefault();li.classList.toggle('done');padTouch()}});
// pasted pictures go into the note (kept small)
document.addEventListener('paste',e=>{const ed=e.target.closest&&e.target.closest('#pad-note');if(!ed)return;const f=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(!f)return;e.preventDefault();
  const file=f.getAsFile();if(file.size>4e6){toast('That picture is too big to paste (4 MB max)');return}const fr=new FileReader();fr.onload=()=>{const img=new Image();img.onload=()=>{const k=Math.min(1,1400/img.width);const cv=document.createElement('canvas');cv.width=img.width*k;cv.height=img.height*k;cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);
    document.execCommand('insertHTML',false,`<img src="${cv.toDataURL('image/jpeg',.82)}" alt="">`);padTouch()};img.src=fr.result};fr.readAsDataURL(file)});
document.addEventListener('keydown',e=>{if(e.ctrlKey&&e.shiftKey&&(e.key==='S'||e.key==='s')&&padOn()&&!PAD.win){e.preventDefault();padToggle()}});
// drag the left edge of the docked pad to make it wider
document.addEventListener('mousedown',e=>{if(!e.target.classList||!e.target.classList.contains('pad-grip'))return;e.preventDefault();const r=padRoot();
  const mv=ev=>{const w=Math.max(380,Math.min(innerWidth-300,innerWidth-ev.clientX));r.style.setProperty('--padw',w+'px');localStorage.setItem('bp.padw',w)};const up=()=>{document.removeEventListener('mousemove',mv);document.removeEventListener('mouseup',up)};
  document.addEventListener('mousemove',mv);document.addEventListener('mouseup',up)});
window.addEventListener('beforeunload',()=>{if(PAD.dirty){padGrab();padFlush()}if(PAD.win&&PAD.cur&&!PAD.closing)padCast({t:'docked',id:PAD.cur.id})});

/* ---------- start-up: the popped-out window shows only the pad ---------- */
(function padBoot(){padListen();const id=new URLSearchParams(location.search).get('pad');if(!id)return;PAD.win=true;document.documentElement.classList.add('pad-win');
  const go=()=>{if(typeof S==='undefined'||!S.session||!S.profile||S.loading){setTimeout(go,250);return}if(typeof closeModal==='function'&&M&&M.kind!=='padsend')closeModal();
    padLoadList().then(()=>padOpen(id)).then(()=>{document.title='📝 '+(PAD.cur?PAD.cur.title:'Scratchpad')+' · Canopy';padCast({t:'popped',id})})};go()})();
