/* Quote PDF pop-up: a folder's lines and one vendor's prices on the left, that vendor's quote PDF (from the bid's SharePoint project folder) on the right.
   The PDF is linked once per vendor per bid (quote meta.pdf = {drive,id,name}); every folder that vendor is in shows it. */
const QPDF={blobs:{}};
const qpdfOf=(bidId,vid)=>{const q=S.quotes.find(x=>x.bid_id===bidId&&x.vendor_id===vid&&qGet(x).meta&&qGet(x).meta.pdf);return q?qGet(q).meta.pdf:null};
function qpdfOpen(pkg,qid){const E=S.est;const cols=qCalc(E.data,pkg,estResIndex(E.data)).cols.filter(c=>!qIsPlug(c.q));if(!cols.length){toast('Add a vendor to this folder first.');return}
  M={kind:'qfpdf',pkg,qid:qid||cols[0].q.id};showModal();qpdfLoad()}
function qpdfCur(){const E=S.est;const C=qCalc(E.data,M.pkg,estResIndex(E.data));const cols=C.cols.filter(c=>!qIsPlug(c.q));const j=Math.max(0,cols.findIndex(c=>c.q.id===M.qid));return {C,cols,j,c:cols[j]}}
function qpdfModal(){const {C,cols,j,c}=qpdfCur();if(!c)return mhead('Quote','')+'<div class="mbody empty">This vendor is no longer in the folder.</div>';
  const E=S.est;const vid=c.q.vendor_id;const pdf=qpdfOf(E.bidId,vid);const ro=EC().ro;const ci=C.cols.indexOf(c);
  const rows=C.rows.map((r,i)=>r.missing?'':`<tr${C.low[i]===ci&&C.cols.length>1?' class="qd-low"':''}><td>${esc(r.desc)}</td><td class="r dim small">${qtyFmt(r.q)} ${esc(r.unit)}</td><td class="r"><input class="field num" data-qp="${c.q.id}|${esc(r.rk)}" data-qdn="${i}" inputmode="decimal" value="${c.cells[i].p??''}" placeholder="—"${ro||c.lump?' disabled':''}></td><td class="r small dim" data-qdx="${i}">${c.cells[i].ext!=null?money(c.cells[i].ext):''}</td></tr>`).join('');
  const nav=(k,lbl)=>{const o=cols[j+k];return o?`<button class="btn sm" data-qd="go" data-q="${o.q.id}">${k<0?'‹ ':''}${esc(o.v?.company||'Vendor')}${k>0?' ›':''}</button>`:''};
  const X=M.pick;
  const right=X?qpdfPicker(X):pdf?`<div class="qd-ph"><span title="${esc(pdf.name)}">📄 ${esc(pdf.name)}</span><span class="qd-pa">${M.url?`<button class="linkbtn" data-qd="tab">Open in a new tab</button>`:''}${ro?'':'<button class="linkbtn" data-qd="pick">Change</button><button class="linkbtn" data-qd="unlink">Unlink</button>'}</span></div>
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
  if(a==='go'){M.qid=t.dataset.q;M.pick=null;qpdfLoad()}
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
      const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;c.style.width=(vp.width/dpr)+'px';c.style.height=(vp.height/dpr)+'px';V.el.appendChild(c);
      await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise}}
  host.scrollTop=V.top||0;host.onscroll=()=>{V.top=host.scrollTop}}
// after the pop-up draws, put the PDF pages back in
new MutationObserver(()=>{const h=document.getElementById('qd-host');if(h&&!h.firstChild&&M&&M.kind==='qfpdf'&&M.url)qpdfDraw(M.url,h)}).observe(document.getElementById('modal')||document.body,{childList:true,subtree:true});
document.addEventListener('click',e=>{const t=e.target.closest('[data-qd]');if(!t||!M||M.kind!=='qfpdf')return;const a=t.dataset.qd;
  if(a==='zi'||a==='zo'||a==='zf'){QPDF.zoom=a==='zf'?1:Math.min(3,Math.max(.5,+(QPDF.zoom+(a==='zi'?.25:-.25)).toFixed(2)));const z=document.querySelector('[data-qdz]');if(z)z.textContent=Math.round(QPDF.zoom*100)+'%';const h=document.getElementById('qd-host');if(h&&M.url)qpdfDraw(M.url,h)}
  else if(a==='tab'&&M.url){const w=window.open(M.url,'_blank');if(!w)toast('Your browser blocked the new tab.')}});
