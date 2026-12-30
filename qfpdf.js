/* Quote PDF pop-up: a folder's lines and one vendor's prices on the left, that vendor's quote PDF (from the bid's SharePoint project folder) on the right.
   The PDF is linked once per vendor per bid (quote meta.pdf = {drive,id,name}); every folder that vendor is in shows it. */
const QPDF={blobs:{}};
const qpdfOf=(bidId,vid)=>{const q=S.quotes.find(x=>x.bid_id===bidId&&x.vendor_id===vid&&qGet(x).meta&&qGet(x).meta.pdf);return q?qGet(q).meta.pdf:null};
function qpdfOpen(pkg,qid){const E=S.est;const cols=qCalc(E.data,pkg,estResIndex(E.data)).cols.filter(c=>!qIsPlug(c.q));if(!cols.length){toast('Add a vendor to this folder first.');return}
  M={kind:'qfpdf',pkg,qid:qid||cols[0].q.id};QPDF.sel=null;showModal();qpdfLoad();qlLoad()}
function qpdfCur(){const E=S.est;const C=qCalc(E.data,M.pkg,estResIndex(E.data));const cols=C.cols.filter(c=>!qIsPlug(c.q));const j=Math.max(0,cols.findIndex(c=>c.q.id===M.qid));return {C,cols,j,c:cols[j]}}
function qpdfModal(){const {C,cols,j,c}=qpdfCur();if(!c)return mhead('Quote','')+'<div class="mbody empty">This vendor is no longer in the folder.</div>';
  const E=S.est;const vid=c.q.vendor_id;const pdf=qpdfOf(E.bidId,vid);const ro=EC().ro;const ci=C.cols.indexOf(c);
  const rows=C.rows.map((r,i)=>r.missing?'':`<tr${C.low[i]===ci&&C.cols.length>1?' class="qd-low"':''}><td>${esc(r.desc)}</td><td class="r dim small">${qtyFmt(r.q)} ${esc(r.unit)}</td><td class="r"><input class="field num" data-qp="${c.q.id}|${esc(r.rk)}" data-qdn="${i}" inputmode="decimal" value="${c.cells[i].p??''}" placeholder="—"${ro||c.lump?' disabled':''}></td><td class="r small dim" data-qdx="${i}">${c.cells[i].ext!=null?money(c.cells[i].ext):''}</td></tr>`).join('');
  const nav=(k,lbl)=>{const o=cols[j+k];return o?`<button class="btn sm" data-qd="go" data-q="${o.q.id}">${k<0?'‹ ':''}${esc(o.v?.company||'Vendor')}${k>0?' ›':''}</button>`:''};
  const X=M.pick;
  const right=X?qpdfPicker(X):M.learn?qlPanel(c):pdf?`<div class="qd-ph"><span title="${esc(pdf.name)}">📄 ${esc(pdf.name)}</span><span class="qd-pa"><button class="linkbtn" data-qd="learn" title="What Canopy has learned from this vendor’s quotes">🧠 Learned${S.qlearn?` (${qlVen(vid,c.v?.company).length})`:''}</button>${M.url?`<button class="linkbtn" data-qd="tab">Open in a new tab</button>`:''}${ro?'':'<button class="linkbtn" data-qd="pick">Change</button><button class="linkbtn" data-qd="unlink">Unlink</button>'}</span></div>
      ${M.err?`<div class="notice bad small">${esc(M.err)}</div>`:M.url?`<div class="qd-tools"><button class="btn sm" data-qd="zo" aria-label="Zoom out">−</button><span data-qdz>${Math.round((QPDF.zoom||1)*100)}%</span><button class="btn sm" data-qd="zi" aria-label="Zoom in">+</button><button class="btn sm ghost" data-qd="zf">Fit width</button></div><div class="qd-frame" id="qd-host"></div>`:'<div class="qd-wait">Loading the PDF…</div>'}`
    :`<div class="qd-none"><b>No quote PDF linked for ${esc(c.v?.company||'this vendor')}</b><p class="small dim">Pick it from the bid’s SharePoint project folder. You only do this once: every folder this vendor is in will show it.</p>${ro?'':'<button class="btn primary" data-qd="pick">Find it in SharePoint</button>'}</div>`;
  return `<div class="mhead"><div><h2>${esc(M.pkg)} · ${esc(c.v?.company||'Vendor')}</h2><p>${pill(c.q.status,QUOTE_CLS[c.q.status])} ${cols.length>1?`Vendor ${j+1} of ${cols.length}`:''}</p></div><div class="qd-nav">${nav(-1)}${nav(1)}</div><button class="x" data-act="close" aria-label="Close">×</button></div>
  <div class="qd"><div class="qd-l">${c.lump?`<div class="notice small">This vendor gave a lump sum. Enter it on the quote sheet.</div>`:''}<table class="qd-t"><thead><tr><th>Line</th><th class="r">Qty</th><th class="r">Unit $</th><th class="r">Ext.</th></tr></thead><tbody>${rows}
    ${c.lump?'':`<tr><td>Freight / other</td><td></td><td class="r"><input class="field num" data-qm="${c.q.id}|extra" inputmode="decimal" value="${c.meta.extra??''}" placeholder="0"${ro?' disabled':''}></td><td></td></tr>`}</tbody>
    <tfoot><tr><td><b>Quoted total</b></td><td></td><td></td><td class="r"><b data-qdt>${money(c.total)}</b></td></tr></tfoot></table>
    <p class="hint">Prices save as you type and show on the quote sheet. Enter moves down. Lowest price on a line is outlined.</p></div>
  <div class="qd-r">${right}</div></div>`}
/* finding the PDF in SharePoint */
function qpdfRoot(){const b=byId(S.bids,S.est.bidId);const f=b&&rfqOf(b).folder;return f&&folderOk(f)?String(f).trim():''}
async function qpdfPickStart(){const link=qpdfRoot();const {c}=qpdfCur();M.pick={busy:true,items:[],path:[],q:(c.v?.company||'').split(/[\s,.&-]+/).filter(w=>w.length>2)[0]||''};renderModal();
  if(!msTok()){M.pick={err:'Connect Microsoft 365 first (Settings → Microsoft 365).'};renderModal();return}
  if(!link){M.pick={err:'This bid has no SharePoint project folder yet. Pick it on the Project tab, then come back.'};renderModal();return}
  try{const enc='u!'+btoa(unescape(encodeURIComponent(link))).replace(/=+$/,'').replace(/\//g,'_').replace(/\+/g,'-');
    const it=await msJ(`/shares/${enc}/driveItem?$select=id,name,folder,parentReference`);M.pick.drive=it.parentReference.driveId;M.pick.root={id:it.id,name:it.name};M.pick.path=[{id:it.id,name:it.name}];
    await qpdfSearch();await qpdfList(it.id)}catch(e){M.pick.err=errMsg(e)}M.pick.busy=false;if(M&&M.kind==='qfpdf')renderModal()}
async function qpdfSearch(){const X=M.pick;const words=[X.q,'quote'].filter(Boolean);const seen=new Set();X.hits=[];
  for(const w of words){try{const j=await msJ(`/drives/${X.drive}/items/${X.root.id}/search(q='${encodeURIComponent(w.replace(/'/g,"''"))}')?$select=id,name,file,parentReference,lastModifiedDateTime&$top=50`);
    (j.value||[]).filter(f=>f.file&&/\.pdf$/i.test(f.name)&&!seen.has(f.id)).forEach(f=>{seen.add(f.id);X.hits.push({...f,vendor:w===X.q})})}catch(e){}}
  X.hits.sort((a,b)=>(b.vendor-a.vendor)||String(b.lastModifiedDateTime).localeCompare(String(a.lastModifiedDateTime)))}
async function qpdfList(id){const X=M.pick;X.busy=true;if(M.kind==='qfpdf')renderModal();
  try{const j=await msJ(`/drives/${X.drive}/items/${id}/children?$select=id,name,folder,file,lastModifiedDateTime&$top=200&$orderby=name`);X.items=(j.value||[]).filter(f=>f.folder||/\.pdf$/i.test(f.name))}catch(e){X.err=errMsg(e)}X.busy=false;if(M&&M.kind==='qfpdf')renderModal()}
function qpdfPicker(X){const fl=f=>`<button class="qd-fi" data-qd="file" data-id="${esc(f.id)}" data-n="${esc(f.name)}"><span>📄 ${esc(f.name)}</span><small>${f.lastModifiedDateTime?esc(new Date(f.lastModifiedDateTime).toLocaleDateString()):''}</small></button>`;
  return `<div class="qd-ph"><b>Pick the quote PDF</b><span class="qd-pa"><button class="linkbtn" data-qd="cancelpick">Cancel</button></span></div>${X.err?`<div class="notice bad small">${esc(X.err)}</div>`:''}
    <div class="qd-pick">${X.err?'':`${X.hits&&X.hits.length?`<div class="qd-sg">Likely matches${X.q?` for “${esc(X.q)}”`:''}</div>${X.hits.slice(0,12).map(fl).join('')}`:X.busy?'':'<div class="small dim" style="padding:6px 2px">No PDFs with the vendor’s name or “quote” in it. Browse below.</div>'}
    ${X.path&&X.path.length?`<div class="qd-sg">Browse: ${X.path.map((p,i)=>i<X.path.length-1?`<button class="linkbtn" data-qd="up" data-i="${i}">${esc(p.name)}</button> ›`:`<b>${esc(p.name)}</b>`).join(' ')}</div>`:''}
    ${X.busy?'<div class="qd-wait">Looking in SharePoint…</div>':(X.items||[]).map(f=>f.folder?`<button class="qd-fi" data-qd="dir" data-id="${esc(f.id)}" data-n="${esc(f.name)}"><span>📁 ${esc(f.name)}</span><small>${f.folder.childCount??''}</small></button>`:fl(f)).join('')||'<div class="small dim">Empty folder.</div>'}`}</div>`}
/* loading the PDF into the viewer */
async function qpdfLoad(){if(!M||M.kind!=='qfpdf')return;const {c}=qpdfCur();if(!c)return;const pdf=qpdfOf(S.est.bidId,c.q.vendor_id);M.url=null;M.err=null;if(!pdf){renderModal();return}
  const key=pdf.drive+'/'+pdf.id;if(QPDF.blobs[key]){M.url=QPDF.blobs[key];renderModal();return}renderModal();
  try{const r=await msRaw(`/drives/${pdf.drive}/items/${pdf.id}/content`);if(!r.ok)throw new Error(r.status===404?'That file was moved or deleted in SharePoint. Pick it again.':'SharePoint returned '+r.status);
    const bl=await r.blob();const u=URL.createObjectURL(new Blob([bl],{type:'application/pdf'}));QPDF.blobs[key]=u;if(M&&M.kind==='qfpdf'&&qpdfCur().c?.q.vendor_id===c.q.vendor_id){M.url=u;renderModal()}}
  catch(e){if(M&&M.kind==='qfpdf'){M.err=errMsg(e);renderModal()}}}
function qpdfLink(f){const E=S.est;const {c}=qpdfCur();const pdf={drive:M.pick.drive,id:f.id,name:f.name};
  S.quotes.filter(q=>q.bid_id===E.bidId&&q.vendor_id===c.q.vendor_id).forEach(q=>qEdit(q.id,x=>{x.meta.pdf=pdf}));M.pick=null;toast(`Linked ${f.name} to ${c.v?.company||'this vendor'}`);qpdfLoad()}
document.addEventListener('click',e=>{const t=e.target.closest('[data-qd]');if(!t)return;
  if(t.dataset.qd==='open'){e.preventDefault();qpdfOpen(t.dataset.pkg,t.dataset.q);return}
  if(!M||M.kind!=='qfpdf')return;const a=t.dataset.qd;
  if(a==='go'){M.qid=t.dataset.q;M.pick=null;M.learn=false;QPDF.sel=null;qpdfLoad()}
  else if(a==='pick')qpdfPickStart();
  else if(a==='cancelpick'){M.pick=null;renderModal()}
  else if(a==='dir'){M.pick.path.push({id:t.dataset.id,name:t.dataset.n});qpdfList(t.dataset.id)}
  else if(a==='up'){M.pick.path=M.pick.path.slice(0,+t.dataset.i+1);qpdfList(M.pick.path[M.pick.path.length-1].id)}
  else if(a==='file')qpdfLink({id:t.dataset.id,name:t.dataset.n});
  else if(a==='unlink'){const {c}=qpdfCur();S.quotes.filter(q=>q.bid_id===S.est.bidId&&q.vendor_id===c.q.vendor_id).forEach(q=>qEdit(q.id,x=>{delete x.meta.pdf}));M.url=null;renderModal()}});
// keep the pop-up's totals current while typing, without redrawing the PDF
document.addEventListener('input',e=>{const t=e.target;if(!M||M.kind!=='qfpdf'||!(t.dataset.qp||t.dataset.qm))return;
  setTimeout(()=>{const {C,c}=qpdfCur();if(!c)return;const m=document.querySelector('#modal');if(!m)return;
    m.querySelectorAll('[data-qdx]').forEach(el=>{const i=+el.dataset.qdx;el.textContent=c.cells[i].ext!=null?money(c.cells[i].ext):''});const tt=m.querySelector('[data-qdt]');if(tt)tt.textContent=money(c.total)},0)});
document.addEventListener('keydown',e=>{const t=e.target;if(e.key!=='Enter'||!M||M.kind!=='qfpdf'||t.dataset.qdn==null)return;e.preventDefault();e.stopPropagation();
  const n=document.querySelector(`#modal [data-qdn="${+t.dataset.qdn+1}"]`)||document.querySelector('#modal [data-qm$="|extra"]');if(n){n.focus();n.select&&n.select()}},true);

/* PDF drawing with pdf.js (the browser's own viewer is often blocked inside the app) */
QPDF.views={};QPDF.zoom=1;
function qpdfLib(){if(window.pdfjsLib)return Promise.resolve(window.pdfjsLib);if(QPDF.libP)return QPDF.libP;
  QPDF.libP=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    s.onload=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';ok(window.pdfjsLib)};s.onerror=()=>{QPDF.libP=null;no(new Error('Could not load the PDF viewer.'))};document.head.appendChild(s)});return QPDF.libP}
async function qpdfDraw(url,host){let V=QPDF.views[url];
  if(!V){V=QPDF.views[url]={el:document.createElement('div'),top:0,z:null};V.el.className='qd-pages';
    try{const lib=await qpdfLib();V.doc=await lib.getDocument(url).promise}catch(e){V.el.innerHTML=`<div class="notice bad small" style="margin:12px">${esc(errMsg(e))}</div>`;delete QPDF.views[url];host.appendChild(V.el);return}}
  host.appendChild(V.el);const w=Math.max(300,host.clientWidth-28);
  if(V.z!==QPDF.zoom||V.w!==w){V.z=QPDF.zoom;V.w=w;const tok=V.tok=Math.random();V.el.innerHTML='';const dpr=window.devicePixelRatio||1;
    for(let i=1;i<=V.doc.numPages;i++){const pg=await V.doc.getPage(i);if(V.tok!==tok)return;const base=pg.getViewport({scale:1});const sc=w/base.width*QPDF.zoom;const vp=pg.getViewport({scale:sc*dpr});
      const wrap=document.createElement('div');wrap.className='qd-pg';wrap.dataset.pg=i;const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;c.style.width=(vp.width/dpr)+'px';c.style.height=(vp.height/dpr)+'px';wrap.appendChild(c);V.el.appendChild(wrap);
      await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      if(!V.lines||V.linesFor!==tok){if(i===1){V.lines=[];V.items=0}await qpdfLines(V,pg,i,pg.getViewport({scale:sc}))}}
    V.linesFor=tok;V.scan=V.items<8;const t=document.querySelector('.qd-tools');if(t){let n=t.querySelector('.qd-scan');if(V.scan&&!n){n=document.createElement('span');n.className='qd-scan';n.textContent='This quote is a scan, so it can’t be searched.';t.appendChild(n)}}
    qlNameCheck(V);if(QPDF.want!=null)qpdfFind(QPDF.want)}
  host.scrollTop=V.top||0;host.onscroll=()=>{V.top=host.scrollTop}}
// after the pop-up draws, put the PDF pages back in
new MutationObserver(()=>{const h=document.getElementById('qd-host');if(h&&!h.firstChild&&M&&M.kind==='qfpdf'&&M.url)qpdfDraw(M.url,h)}).observe(document.getElementById('modal')||document.body,{childList:true,subtree:true});
document.addEventListener('click',e=>{const t=e.target.closest('[data-qd]');if(!t||!M||M.kind!=='qfpdf')return;const a=t.dataset.qd;
  if(a==='zi'||a==='zo'||a==='zf'){QPDF.zoom=a==='zf'?1:Math.min(3,Math.max(.5,+(QPDF.zoom+(a==='zi'?.25:-.25)).toFixed(2)));const z=document.querySelector('[data-qdz]');if(z)z.textContent=Math.round(QPDF.zoom*100)+'%';const h=document.getElementById('qd-host');if(h&&M.url)qpdfDraw(M.url,h)}
  else if(a==='tab'&&M.url){const w=window.open(M.url,'_blank');if(!w)toast('Your browser blocked the new tab.')}});

/* ---------- smart find: click a price box and the matching lines on the quote light up ----------
   You stay in charge: click a lit line to drop it, click any other line to add it, click a number to make it that line's price.
   "Use it" teaches Canopy (table quote_learn, shared by everyone): what this vendor calls the item, lines that aren't it,
   where the vendor puts the price, and how their name prints on their quotes. */
// read each page's words with their positions and group them into lines (in on-screen px of the drawn page)
async function qpdfLines(V,pg,n,vp){let tc;try{tc=await pg.getTextContent()}catch(e){return}const rows=[];
  tc.items.forEach(it=>{const str=(it.str||'').trim();if(!str)return;V.items++;const h=Math.hypot(it.transform[2],it.transform[3])||it.height||8;
    const [x0,yb]=vp.convertToViewportPoint(it.transform[4],it.transform[5]);const [x1]=vp.convertToViewportPoint(it.transform[4]+(it.width||str.length*h*.5),it.transform[5]);const top=yb-h*vp.scale;
    let r=rows.find(r=>Math.abs(r.yb-yb)<h*vp.scale*.45);if(!r){r={yb,top,h:h*vp.scale,parts:[]};rows.push(r)}r.top=Math.min(r.top,top);r.parts.push({x0:Math.min(x0,x1),x1:Math.max(x0,x1),str})});
  rows.sort((a,b)=>a.yb-b.yb).forEach(r=>{r.parts.sort((a,b)=>a.x0-b.x0);const text=r.parts.map(p=>p.str).join(' ');
    const pv=V.lines[V.lines.length-1];const L1={pg:n,text,tok:qpdfTok(text),parts:r.parts,pw:vp.width};if(pv&&pv.pg===n)pv.nx=L1;V.lines.push(Object.assign(L1,{x0:Math.min(...r.parts.map(p=>p.x0)),x1:Math.max(...r.parts.map(p=>p.x1)),top:r.top,bot:r.yb+r.h*.25}))})}
const QPDF_SYN={class:'cl',cl:'cl',iii:'3',ii:'2',iv:'4',v:'5',inch:'in',inches:'in',ft:'ft',feet:'ft',foot:'ft',each:'ea',ea:'ea',ton:'ton',tons:'ton',lf:'lf',lnft:'lf',sch:'sch',schedule:'sch',reinforced:'rcp',degree:'deg',deg:'deg',
  san:'sanitary',sani:'sanitary',swr:'sewer',stm:'storm',strm:'storm',conc:'concrete',prec:'precast',hyd:'hydrant',hydt:'hydrant',assy:'assembly',asm:'assembly',vlv:'valve',
  mhs:'manhole',cbs:'cb',dbl:'double',sgl:'single',frm:'frame',fr:'frame',grt:'grate',grates:'grate',mj:'mj',bend:'bend',bends:'bend',ell:'bend',elbow:'bend',tees:'tee',
  reducer:'reducer',red:'reducer',ductile:'ductile',dia:'dia',diameter:'dia'};
// shorthand that stands for several words (on the quote or in the estimate, both sides are expanded the same way)
const QPDF_EXP={ssmh:'sanitary sewer manhole',sdmh:'storm drain manhole',smh:'sewer manhole',mh:'manhole',cb:'catch basin',ci:'curb inlet',jb:'junction box',yi:'yard inlet',
  fh:'fire hydrant',gv:'gate valve',bfp:'backflow preventer',rpz:'backflow preventer rpz',fdc:'fire department connection',dip:'ductile iron',dicl:'ductile iron',fes:'flared end section',
  hw:'headwall',ews:'endwall',ocs:'outlet control structure',wm:'water main',fm:'force main',tbv:'tapping valve',tsv:'tapping sleeve valve',ts:'tapping sleeve',ftg:'fitting',ftgs:'fitting'};
const QPDF_STOP=new Set(['the','and','of','a','w','with','to','for','x','per','pipe','-','&','dia','complete','includes','including','incl','new','type','std','standard']);
function qpdfTok(t){const out=[];String(t).toLowerCase().replace(/\bhead\s*-?\s*walls?\b/g,'headwall').replace(/\bend\s*-?\s*walls?\b/g,'endwall').replace(/\bpre\s*-?\s*cast\b/g,'precast').replace(/\bman\s*-?\s*holes?\b/g,'manhole')
    .replace(/([a-z])(\d)/g,'$1 $2').replace(/(\d)([a-z]{2,})/g,(m,d,w)=>/^(in|inch|inches|ft|feet|deg)$/.test(w)?m:d+' '+w).replace(/(\d)\s*(["″”]|in\b|inch(es)?\b)/g,'$1in ').replace(/(\d)\s*(['’′]|ft\b|feet\b)/g,'$1ft ').replace(/(\d)\s*°/g,'$1 deg ')
    .replace(/[^a-z0-9.\/$ ]+/g,' ').split(/\s+/).forEach(w=>{w=w.replace(/^\.+|\.+$/g,'');if(!w)return;if(QPDF_EXP[w]){out.push(...QPDF_EXP[w].split(' '));return}
      if(w.length>4&&/[^s]s$/.test(w)&&!/\d/.test(w))w=w.slice(0,-1);if(QPDF_EXP[w]){out.push(...QPDF_EXP[w].split(' '));return}out.push(QPDF_SYN[w]||w)});return out}
// a line's "signature": its words and sizes without prices, quantities or item numbers — what Canopy remembers
const qpdfSig=t=>qpdfTok(t).filter(w=>!/^\$|^[\d,]+(\.\d+)?$/.test(w)&&!QPDF_STOP.has(w));
function qpdfJac(a,b){const A=new Set(a),B=new Set(b);if(!A.size||!B.size)return 0;let n=0;A.forEach(x=>{if(B.has(x))n++});return n/(A.size+B.size-n)}
function qpdfScore(line,want){const L=new Set(line.tok);let s=0,tot=0,wHit=0,wAll=0;want.toks.forEach(w=>{const num=/^\d/.test(w);const wt=num?2:1;tot+=wt;if(!num)wAll++;if(L.has(w)){s+=wt;if(!num)wHit++}else if(num&&/^\d+(in|ft)$/.test(w)&&L.has(w.replace(/[a-z]+$/,''))){s+=wt*.6}else if(!num&&w.length>3&&line.tok.some(x=>x.startsWith(w.slice(0,4)))){s+=wt*.6;wHit++}});if(wAll&&!wHit)return 0;
  let sc=tot?s/tot:0;if(want.unit&&L.has(want.unit))sc+=.08;if(want.q&&line.tok.some(x=>Math.abs(parseFloat(x.replace(/[,$]/g,''))-want.q)<.001))sc+=.12;return sc}

/* the numbers on a line, with where they sit. Money: has a $ or two decimals. Sizes (48", 4x4, 0-6') are set apart. */
function qpdfFigs(l){if(l.figs)return l.figs;const out=[];(l.parts||[]).forEach(p=>{const re=/(\$\s?)?\d[\d,]*(?:\.\d+)?/g;let m;const L=p.str.length||1;
  while((m=re.exec(p.str))){const s=m[0];const v=parseFloat(s.replace(/[$,\s]/g,''));if(!isFinite(v))continue;const before=p.str.slice(Math.max(0,m.index-1),m.index),after=p.str.slice(m.index+s.length,m.index+s.length+3);
    const money=!!m[1]||/\d\.\d\d$/.test(s);const dim=!money&&(/[a-z]$/i.test(before)||/^[a-z]/i.test(after)||/^\s*(["'″’”′]|in\b|ft\b|x|×|-\s*\d|\/|°|%)/i.test(after)||/[x×\/#-]$/i.test(before));
    out.push({v,s,money,dol:!!m[1],dim,x0:p.x0+(p.x1-p.x0)*m.index/L,x1:p.x0+(p.x1-p.x0)*(m.index+s.length)/L})}});
  // a line that uses $ signs: only the $ figures are money (a height like 6.89 is not)
  if(out.some(f=>f.dol))out.forEach(f=>{if(f.money&&!f.dol)f.money=false});return l.figs=out}
// work out a line's unit price, line total and quantity. pick = the number you clicked; prof = where this vendor puts the price
function qpdfAna(l,prof,pick){const F=qpdfFigs(l);F.forEach((f,k)=>{if(k===0&&f.x0-l.x0<3&&f.v<1e4){f.money=false;f.lead=true}});const $=F.filter(f=>f.money&&f.v>0),Q=F.filter(f=>!f.money&&!f.dim&&f.v>0&&f.v<1e5);const near=(a,b)=>Math.abs(a-b)<=Math.max(.011*b,.05);
  const rel=f=>{for(const e of F)if(e!==f&&e.v>f.v&&!e.dim)for(const q of Q)if(q!==f&&q!==e&&near(f.v*q.v,e.v))return {unit:f.v,ext:e.v,qty:q.v,fig:f};
    for(const u of F)if(u!==f&&u.v<f.v&&!u.dim)for(const q of Q)if(q!==f&&q!==u&&near(u.v*q.v,f.v))return {unit:u.v,ext:f.v,qty:q.v,fig:f,extFig:true};return null};
  let f=pick!=null?F[pick]:null,learned=false;
  if(!f&&prof&&prof.xr!=null&&l.pw){const cx=prof.xr*l.pw;const c=F.filter(x=>!x.dim).map(x=>({x,d:Math.abs((x.x0+x.x1)/2-cx)})).sort((a,b)=>a.d-b.d)[0];if(c&&c.d<l.pw*.06){f=c.x;learned=true}}
  if(f)return rel(f)||{val:f.v,type:pick!=null?null:prof&&prof.type,fig:f,learned};
  for(const u of $){const r=rel(u);if(r&&!r.extFig)return r}
  if($.length>=2){const e=$[$.length-1],u=$[$.length-2];if(u.v<=e.v){const lq=Q.find(q=>near(u.v*q.v,e.v));return {unit:u.v,ext:e.v,qty:lq?lq.v:u.v?+(e.v/u.v).toFixed(3):1,fig:e}}}
  if($.length>=1){const e=$[$.length-1];const lq=F.find(f=>f.lead);if(lq&&$.length===1&&lq.v>0)return {unit:e.v/lq.v,ext:e.v,qty:lq.v,fig:e};}
  if($.length===1)return {val:$[0].v,type:prof&&prof.type||null,fig:$[0]};return F.some(f=>!f.dim&&f.v>=100)?null:qpdfBlock(l,prof)}  // only a heading line (no figures of its own) is priced from the block under it
function qpdfBlock(l,prof){let x=l.nx,n=0,sum=0,pieces=0;const B=[],S2=[];while(x&&n<15){n++;const t=x.text.trim();const F=qpdfFigs(x).filter(f=>f.money&&f.v>0);
    if(/^\$?\s?[\d,]+\.\d\d$/.test(t)&&F.length===1){const v=F[0].v;return {unit:v,ext:v,qty:1,block:pieces||1,fig:null,show:[{l:x,f:F[0],sub:true}],blk:B}}
    if(!F.length){if(pieces)break;x=x.nx;continue}const a=qpdfAna(Object.assign({},x,{nx:null}),prof);if(a){sum+=a.ext!=null?a.ext:a.val||0;pieces++;B.push(x);if(a.fig)S2.push({l:x,f:a.fig})}x=x.nx}
  return pieces?{unit:sum,ext:sum,qty:1,block:pieces,fig:null,show:S2,blk:B}:null}

/* ---------- what Canopy has learned (shared) ---------- */
function qlLoad(force){if(QPDF.qlP&&!force&&Date.now()-QPDF.qlAt<60000)return QPDF.qlP;QPDF.qlAt=Date.now();
  return QPDF.qlP=(async()=>{try{const {data,error}=await sb.from('quote_learn').select('*').order('created_at',{ascending:false}).limit(10000);if(error)throw error;S.qlearn=data||[];QPDF.qlOk=true}catch(e){S.qlearn=S.qlearn||[];QPDF.qlOk=false}
    if(M&&M.kind==='qfpdf'&&QPDF.want!=null)qpdfFind(QPDF.want);return S.qlearn})()}
const qlAll=()=>S.qlearn||[];
const qlVen=(vid,name)=>{const n=normH(name||'');return qlAll().filter(x=>(vid&&x.vendor_id===vid)||(!x.vendor_id&&n&&normH(x.vendor_name||'')===n))};
const qlItem=(x,r)=>x.item_key===r.rk||(r.cb&&x.item_key===r.cb)||(x.item_desc&&normH(x.item_desc)===normH(r.desc));
function qlProf(vid,name){const p=qlVen(vid,name).find(x=>x.kind==='price');return p?p.data:null}

/* ---------- finding the lines ---------- */
function qpdfFind(i){QPDF.want=i;const V=M&&M.kind==='qfpdf'&&M.url&&QPDF.views[M.url];if(!V||!V.lines||!V.lines.length){document.querySelectorAll('.qd-sug').forEach(e=>e.remove());return}
  const {C,c}=qpdfCur();const r=C&&C.rows[i];if(!r||!c)return;const key=M.url+'|'+i+'|'+c.q.id;
  if(!QPDF.sel||QPDF.sel.key!==key){const A=qpdfAuto(V,r,c);QPDF.sel={key,i,on:new Map(A.hits.map(x=>[x,null])),auto:new Set(A.hits),off:new Set(),alt:new Set(A.maybe),learned:A.learned,fig:null};QPDF.scrollTo=true}
  qpdfPaint(V,i,c)}
// the lines Canopy thinks are this item: good word matches, plus lines someone already confirmed for this vendor, minus lines someone turned off
function qpdfAuto(V,r,c){const vid=c.q.vendor_id,vn=c.v?.company||'';const mine=qlVen(vid,vn).filter(x=>qlItem(x,r));
  const al=mine.filter(x=>x.kind==='alias').map(x=>qpdfSig(x.phrase||'')),rj=mine.filter(x=>x.kind==='reject').map(x=>qpdfSig(x.phrase||''));
  const others=qlAll().filter(x=>x.kind==='alias'&&qlItem(x,r)&&!(vid&&x.vendor_id===vid)).map(x=>qpdfSig(x.phrase||''));
  const unit=QPDF_SYN[String(r.unit||'').toLowerCase()]||String(r.unit||'').toLowerCase(),q=num(r.q);
  const wants=[{toks:qpdfTok(r.desc).filter(w=>!QPDF_STOP.has(w)),unit,q,w:1}].concat(others.slice(0,30).map(t=>({toks:t,unit,q,w:.95}))).filter(w=>w.toks.length);
  const sc=[],learned=new Set();V.lines.forEach((l,ix)=>{const sg=qpdfSig(l.text);if(!sg.length)return;
    if(rj.some(t=>qpdfJac(t,sg)>=.85))return;if(al.some(t=>qpdfJac(t,sg)>=.85)){learned.add(ix);return}
    let s=0;wants.forEach(w=>{s=Math.max(s,qpdfScore(l,w)*w.w)});if(s>=.45)sc.push({ix,s})});
  sc.sort((a,b)=>b.s-a.s);const best=sc[0]?sc[0].s:0;
  const hits=[...learned,...sc.filter(o=>o.s>=best*.97&&!learned.has(o.ix)).slice(0,80).map(o=>o.ix)];
  const maybe=sc.filter(o=>o.s<best*.97&&o.s>=best*.85).slice(0,6).map(o=>o.ix);return {hits:learned.size&&best<.6?[...learned]:hits,maybe,learned}}
// draw: every line can be clicked; lit lines are the ones being priced; their numbers can be clicked to choose the price
function qpdfPaint(V,i,c){const X=QPDF.sel;document.querySelectorAll('.qd-hl,.qd-ln,.qd-fig,.qd-tag,.qd-blk').forEach(e=>e.remove());const prof=qlProf(c.q.vendor_id,c.v?.company);let first=null;
  V.lines.forEach((l,ix)=>{const pgEl=V.el.querySelector(`.qd-pg[data-pg="${l.pg}"]`);if(!pgEl)return;const on=X.on.has(ix);
    const d=document.createElement('div');d.className='qd-ln'+(on?' on'+(X.learned.has(ix)?' lrn':''):X.alt.has(ix)?' alt':'')+(X.off.has(ix)?' off':'');d.dataset.ln=ix;
    d.style.cssText=`left:${l.x0-4}px;top:${l.top-3}px;width:${l.x1-l.x0+8}px;height:${l.bot-l.top+6}px`;d.title=on?'Click to leave this line out':'Click to add this line';pgEl.appendChild(d);
    if(on){if(!first)first=d;const a=qpdfAna(l,prof,X.on.get(ix));
      if(a){const amt=a.ext!=null?a.ext:a.unit!=null&&a.qty?a.unit*a.qty:a.val;const tg=document.createElement('div');tg.className='qd-tag'+(a.block?' blk':'');tg.textContent=money2(amt);
        tg.title=a.block?'Price taken from the lines under this heading':a.ext!=null?'Line total (extension) used':'Price used';const rx=Math.max(l.x1,...(a.blk||[]).map(b=>b.x1));tg.style.cssText=rx+95<l.pw?`left:${rx+10}px;top:${l.top-2}px`:`right:${l.pw-rx}px;top:${l.top-17}px`;pgEl.appendChild(tg)}
      else{const tg=document.createElement('div');tg.className='qd-tag none';tg.textContent='no price — click it';tg.style.cssText=`left:${l.x1+10}px;top:${l.top-2}px`;pgEl.appendChild(tg)}
      if(a&&a.blk)a.blk.forEach(b=>{const e=document.createElement('div');e.className='qd-blk';e.style.cssText=`left:${b.x0-4}px;top:${b.top-2}px;width:${b.x1-b.x0+8}px;height:${b.bot-b.top+4}px`;pgEl.appendChild(e)});
      if(a&&a.show)a.show.forEach(({l:b,f})=>{const e=document.createElement('div');e.className='qd-fig use ro';e.style.cssText=`left:${f.x0-2}px;top:${b.top-2}px;width:${f.x1-f.x0+4}px;height:${b.bot-b.top+4}px`;pgEl.appendChild(e)});qpdfFigs(l).forEach((f,fx)=>{if(!(f.v>0)||f.dim&&!f.money||(!f.money&&f.x0-l.x0<3&&fx===0))return;const b=document.createElement('div');
      b.className='qd-fig'+(a&&a.fig===f?' use':'')+(a&&(a.ext===f.v&&a.fig!==f)?' ext':'');b.dataset.ln=ix;b.dataset.fx=fx;b.title='Use this number as the price';
      b.style.cssText=`left:${f.x0-2}px;top:${l.top-2}px;width:${f.x1-f.x0+4}px;height:${l.bot-l.top+4}px`;pgEl.appendChild(b)})}});
  const host=document.getElementById('qd-host');if(QPDF.scrollTo&&first&&host){QPDF.scrollTo=false;const hr=host.getBoundingClientRect(),er=first.getBoundingClientRect();if(er.top<hr.top+30||er.bottom>hr.bottom-30)host.scrollTo({top:host.scrollTop+er.top-hr.top-hr.height*.25,behavior:'smooth'})}
  qpdfSug(i,c,V,prof)}
// clicks on the PDF: a line toggles in or out; a number becomes that line's price
document.addEventListener('mousedown',e=>{const t=e.target.closest('.qd-ln,.qd-fig');if(!t||!M||M.kind!=='qfpdf'||!QPDF.sel)return;e.preventDefault();
  const X=QPDF.sel,ix=+t.dataset.ln,V=QPDF.views[M.url];if(!V)return;const {c}=qpdfCur();
  if(t.classList.contains('qd-fig')){const fx=+t.dataset.fx;X.on.set(ix,fx);const l=V.lines[ix],f=qpdfFigs(l)[fx];X.fig={ix,fx,xr:(f.x0+f.x1)/2/l.pw};X.off.delete(ix)}
  else if(X.on.has(ix)){X.on.delete(ix);if(X.auto.has(ix))X.off.add(ix)}else{X.on.set(ix,null);X.off.delete(ix)}
  qpdfPaint(V,X.i,c);const inp=document.querySelector(`#modal [data-qdn="${X.i}"]`);if(inp)inp.focus({preventScroll:true})});
// the suggestion under the price box
function qpdfSug(i,c,V,prof){document.querySelectorAll('.qd-sug').forEach(e=>e.remove());if(!c||c.lump)return;const inp=document.querySelector(`#modal [data-qdn="${i}"]`);if(!inp)return;
  const X=QPDF.sel,q=num(qpdfCur().C.rows[i].q);const L=[...X.on.keys()].sort((a,b)=>a-b);const box=document.createElement('div');box.className='qd-sug';
  const tip='<div class="qd-tip">Click lines on the quote to add or drop them · click a number to make it the price</div>';
  if(!L.length){box.innerHTML=`<div class="dim">Nothing picked on the quote.</div>${tip}`;qpdfSugPut(box,inp);return}
  const A=L.map(ix=>({ix,a:qpdfAna(V.lines[ix],prof,X.on.get(ix))}));const none=A.filter(x=>!x.a).length;const ok=A.filter(x=>x.a);
  let html='';if(L.length===1&&ok.length){const a=ok[0].a;const p=a.unit!=null?a.unit:(a.type==='ext'&&q?a.val/q:a.val);const P=+p.toFixed(2);
    html=`<button type="button" data-use="${P}">On the quote: <b>${money2(P)}</b>${a.block?` <small class="dim">(total of the ${a.block>1?a.block+' pieces':'piece'} under it)</small>`:''}${!a.block&&a.unit!=null&&a.qty&&a.ext?` <small class="dim">(${fmtN(a.qty,a.qty%1?2:0)} × ${money2(a.unit)} = ${money2(a.ext)})</small>`:a.type==='ext'&&q?` <small class="dim">(${money2(a.val)} ÷ ${fmtN(q,0)})</small>`:''} · Use it</button>`}
  else if(ok.length){const tot=ok.reduce((s,{a})=>s+(a.ext!=null?a.ext:a.unit!=null&&a.qty?a.unit*a.qty:a.val),0);const qs=ok.reduce((s,{a})=>s+(a.qty||1),0);
    const pE=q?+(tot/q).toFixed(2):null,pA=+(tot/qs).toFixed(2);const allAuto=!X.learned.size&&L.every(ix=>X.auto.has(ix));const off=allAuto&&q&&Math.abs(qs-q)>.001;
    html=`<div>${L.length} lines · total <b>${money2(tot)}</b></div>${q?`<button type="button" data-use="${pE}">÷ ${fmtN(q,q%1?2:0)} in the estimate = <b>${money2(pE)}</b> each · Use it</button>`:`<button type="button" data-use="${pA}">Average <b>${money2(pA)}</b> each · Use it</button>`}
      ${off?`<div class="qd-off">⚠ ${fmtN(q,q%1?2:0)} in the estimate · ${fmtN(qs,qs%1?2:0)} on the quote</div><button type="button" class="lnk" data-use="${pA}">or the quote’s average: ${money2(pA)} each</button>`:''}`}
  if(none)html+=`<div class="qd-off">⚠ No price found on ${none===1?'1 line':none+' lines'}. Click its price on the quote.</div>`;
  if(X.learned.size)html+=`<div class="qd-lrn">🧠 ${X.learned.size===1?'1 line':X.learned.size+' lines'} found from what was learned on earlier quotes</div>`;
  box.innerHTML=html+tip;box.onclick=e=>{const t=e.target.closest('[data-use]');if(!t)return;const v=t.dataset.use;inp.value=v;inp.dispatchEvent(new Event('input',{bubbles:true}));qlTeach(i,c,V);box.remove();
    const nx=document.querySelector(`#modal [data-qdn="${i+1}"]`);if(nx){nx.focus();nx.select&&nx.select()}};qpdfSugPut(box,inp)}
function qpdfSugPut(box,inp){box.onmousedown=e=>e.preventDefault();inp.closest('td').appendChild(box)}

/* ---------- teaching it: runs when "Use it" is clicked ---------- */
async function qlTeach(i,c,V){const X=QPDF.sel;if(!X||!QPDF.qlOk)return;const r=qpdfCur().C.rows[i];if(!r)return;const vid=c.q.vendor_id||null,vn=c.v?.company||'';
  const base={vendor_id:vid,vendor_name:vn,item_key:r.rk,item_desc:r.desc,created_by:S.session?.user?.id,created_by_name:myName()};const mine=qlVen(vid,vn).filter(x=>qlItem(x,r));const rows=[];
  const has=(k,sg)=>mine.some(x=>x.kind===k&&qpdfJac(qpdfSig(x.phrase||''),sg)>=.85)||rows.some(x=>x.kind===k&&qpdfJac(qpdfSig(x.phrase),sg)>=.85);
  [...X.on.keys()].slice(0,40).forEach(ix=>{const t=V.lines[ix].text,sg=qpdfSig(t);if(sg.length&&!has('alias',sg))rows.push({...base,kind:'alias',phrase:t.slice(0,300)})});
  [...X.off].slice(0,40).forEach(ix=>{const t=V.lines[ix].text,sg=qpdfSig(t);if(sg.length&&!has('reject',sg))rows.push({...base,kind:'reject',phrase:t.slice(0,300)})});
  // drop an old lesson that now contradicts this one
  const undo=mine.filter(x=>(x.kind==='reject'&&[...X.on.keys()].some(ix=>qpdfJac(qpdfSig(x.phrase||''),qpdfSig(V.lines[ix].text))>=.85))||(x.kind==='alias'&&[...X.off].some(ix=>qpdfJac(qpdfSig(x.phrase||''),qpdfSig(V.lines[ix].text))>=.85)));
  if(X.fig){const l=V.lines[X.fig.ix];const a=qpdfAna(l,null,X.fig.fx);const f=qpdfFigs(l)[X.fig.fx];const type=a&&a.unit===f.v?'unit':a&&a.ext===f.v?'ext':X.on.size>1?'ext':'unit';
    const p=qlProf(vid,vn);if(!p||Math.abs((p.xr||0)-X.fig.xr)>.02||p.type!==type)rows.push({...base,item_key:'*',item_desc:null,kind:'price',phrase:null,data:{xr:+X.fig.xr.toFixed(4),type}})}
  if(vid&&!qlVen(vid,vn).some(x=>x.kind==='name')){const top=V.lines.filter(l=>l.pg===1).slice(0,2).map(l=>l.text).join(' · ');if(top)rows.push({...base,item_key:'*',item_desc:null,kind:'name',phrase:top.slice(0,300)})}
  try{if(undo.length){await sb.from('quote_learn').delete().in('id',undo.map(x=>x.id));S.qlearn=qlAll().filter(x=>!undo.includes(x))}
    if(rows.length){const {data,error}=await sb.from('quote_learn').insert(rows).select();if(error)throw error;S.qlearn=(data||[]).concat(qlAll())}}catch(e){console.warn('quote learning',e)}
  QPDF.sel=null}
// does this PDF look like another vendor's quote? (their letterhead, as remembered)
function qlNameCheck(V){const {c}=qpdfCur();if(!c||!V.lines)return;const top=qpdfSig(V.lines.filter(l=>l.pg===1).slice(0,2).map(l=>l.text).join(' '));if(!top.length)return;
  const mine=qlVen(c.q.vendor_id,c.v?.company).filter(x=>x.kind==='name');if(mine.some(x=>qpdfJac(qpdfSig(x.phrase||''),top)>=.6))return;
  const o=qlAll().find(x=>x.kind==='name'&&x.vendor_id!==c.q.vendor_id&&qpdfJac(qpdfSig(x.phrase||''),top)>=.75);const t=document.querySelector('.qd-tools');
  if(o&&t&&!t.querySelector('.qd-who')){const n=document.createElement('span');n.className='qd-who';n.textContent=`⚠ This looks like ${o.vendor_name||'another vendor'}’s quote`;t.appendChild(n)}}

/* ---------- "What it learned": in the pop-up and on the vendor ---------- */
function qlList(vid,name){const L=qlVen(vid,name);if(!L.length)return '<div class="empty small">Nothing learned yet. Every time someone clicks <b>Use it</b> beside this vendor’s quote, Canopy remembers what they confirmed.</div>';
  const g=new Map();L.filter(x=>x.kind==='alias'||x.kind==='reject').forEach(x=>{const k=x.item_desc||x.item_key;if(!g.has(k))g.set(k,[]);g.get(k).push(x)});
  const who=x=>`<small class="dim">${esc(x.created_by_name||'')}${x.created_at?' · '+fmtDate(String(x.created_at).slice(0,10)):''}</small>`;const del=x=>`<button class="rm" data-ql-del="${x.id}" title="Forget this" aria-label="Forget this">×</button>`;
  const pr=L.find(x=>x.kind==='price'),nm=L.find(x=>x.kind==='name');
  return `<div class="ql-list">${pr?`<div class="ql-r"><span>💲 Price is the <b>${pr.data?.type==='ext'?'line total':'unit price'}</b> about ${Math.round((pr.data?.xr||0)*100)}% across the page</span>${who(pr)}${del(pr)}</div>`:''}
    ${nm?`<div class="ql-r"><span>🏷 Their quotes start with “${esc(String(nm.phrase).slice(0,90))}”</span>${who(nm)}${del(nm)}</div>`:''}
    ${[...g].map(([k,xs])=>`<div class="ql-g"><b>${esc(k)}</b>${xs.map(x=>`<div class="ql-r ${x.kind}"><span>${x.kind==='reject'?'✕ not ':'= '}“${esc(String(x.phrase).slice(0,120))}”</span>${who(x)}${del(x)}</div>`).join('')}</div>`).join('')}</div>`}
function qlPanel(c){return `<div class="qd-ph"><b>🧠 What Canopy learned about ${esc(c.v?.company||'this vendor')}</b><span class="qd-pa"><button class="linkbtn" data-qd="learn">Back to the quote</button></span></div>
  <div class="qd-pick">${QPDF.qlOk===false?'<div class="notice bad small">Learning isn’t set up yet (the update-83 SQL hasn’t been run).</div>':''}${qlList(c.q.vendor_id,c.v?.company)}</div>`}
function qlVendorBox(vid){const v=byId(S.vendors,vid);if(!S.qlearn){qlLoad();return ''}const n=qlVen(vid,v?.company).length;
  return `<fieldset><legend>What Canopy learned from their quotes${n?` (${n})`:''}</legend>${qlList(vid,v?.company)}</fieldset>`}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-ql-del]');if(!t)return;e.preventDefault();const id=t.dataset.qlDel;
  try{const {error}=await sb.from('quote_learn').delete().eq('id',id);if(error)throw error;S.qlearn=qlAll().filter(x=>x.id!==id);QPDF.sel=null;renderModal();toast('Forgotten')}catch(er){toast(errMsg(er))}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-qd="learn"]');if(!t||!M||M.kind!=='qfpdf')return;M.learn=!M.learn;M.pick=null;renderModal()});
document.addEventListener('focusin',e=>{const t=e.target;if(!M||M.kind!=='qfpdf'||!t.dataset||t.dataset.qdn==null)return;qpdfFind(+t.dataset.qdn)});
