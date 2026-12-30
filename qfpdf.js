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
      const wrap=document.createElement('div');wrap.className='qd-pg';wrap.dataset.pg=i;const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;c.style.width=(vp.width/dpr)+'px';c.style.height=(vp.height/dpr)+'px';wrap.appendChild(c);V.el.appendChild(wrap);
      await pg.render({canvasContext:c.getContext('2d'),viewport:vp}).promise;
      if(!V.lines||V.linesFor!==tok){if(i===1){V.lines=[];V.items=0}await qpdfLines(V,pg,i,pg.getViewport({scale:sc}))}}
    V.linesFor=tok;V.scan=V.items<8;const t=document.querySelector('.qd-tools');if(t){let n=t.querySelector('.qd-scan');if(V.scan&&!n){n=document.createElement('span');n.className='qd-scan';n.textContent='This quote is a scan, so it can’t be searched.';t.appendChild(n)}}
    if(QPDF.want!=null)qpdfFind(QPDF.want)}
  host.scrollTop=V.top||0;host.onscroll=()=>{V.top=host.scrollTop}}
// after the pop-up draws, put the PDF pages back in
new MutationObserver(()=>{const h=document.getElementById('qd-host');if(h&&!h.firstChild&&M&&M.kind==='qfpdf'&&M.url)qpdfDraw(M.url,h)}).observe(document.getElementById('modal')||document.body,{childList:true,subtree:true});
document.addEventListener('click',e=>{const t=e.target.closest('[data-qd]');if(!t||!M||M.kind!=='qfpdf')return;const a=t.dataset.qd;
  if(a==='zi'||a==='zo'||a==='zf'){QPDF.zoom=a==='zf'?1:Math.min(3,Math.max(.5,+(QPDF.zoom+(a==='zi'?.25:-.25)).toFixed(2)));const z=document.querySelector('[data-qdz]');if(z)z.textContent=Math.round(QPDF.zoom*100)+'%';const h=document.getElementById('qd-host');if(h&&M.url)qpdfDraw(M.url,h)}
  else if(a==='tab'&&M.url){const w=window.open(M.url,'_blank');if(!w)toast('Your browser blocked the new tab.')}});

/* ---------- smart find: click a price box and the matching line on the quote lights up ---------- */
// read each page's words with their positions and group them into lines (in on-screen px of the drawn page)
async function qpdfLines(V,pg,n,vp){let tc;try{tc=await pg.getTextContent()}catch(e){return}const rows=[];
  tc.items.forEach(it=>{const str=(it.str||'').trim();if(!str)return;V.items++;const h=Math.hypot(it.transform[2],it.transform[3])||it.height||8;
    const [x0,yb]=vp.convertToViewportPoint(it.transform[4],it.transform[5]);const [x1]=vp.convertToViewportPoint(it.transform[4]+(it.width||str.length*h*.5),it.transform[5]);const top=yb-h*vp.scale;
    let r=rows.find(r=>Math.abs(r.yb-yb)<h*vp.scale*.45);if(!r){r={yb,top,h:h*vp.scale,parts:[]};rows.push(r)}r.top=Math.min(r.top,top);r.parts.push({x0:Math.min(x0,x1),x1:Math.max(x0,x1),str})});
  rows.forEach(r=>{r.parts.sort((a,b)=>a.x0-b.x0);const text=r.parts.map(p=>p.str).join(' ');V.lines.push({pg:n,text,tok:qpdfTok(text),x0:Math.min(...r.parts.map(p=>p.x0)),x1:Math.max(...r.parts.map(p=>p.x1)),top:r.top,bot:r.yb+r.h*.25})})}
const QPDF_SYN={class:'cl',cl:'cl',iii:'3',ii:'2',iv:'4',v:'5',inch:'in',inches:'in','"':'in','″':'in',ft:'ft',feet:'ft',foot:'ft',each:'ea',ea:'ea',ton:'ton',tons:'ton',lf:'lf',lnft:'lf',sch:'sch',schedule:'sch',reinforced:'rcp',degree:'deg','°':'deg',deg:'deg'};
const QPDF_STOP=new Set(['the','and','of','a','w','with','to','for','x','per','pipe','-','&']);
function qpdfTok(t){return String(t).toLowerCase().replace(/(\d)\s*(["″”]|in\b|inch(es)?\b)/g,'$1in ').replace(/(\d)\s*°/g,'$1 deg ').replace(/[^a-z0-9.\/ ]+/g,' ').split(/\s+/).map(w=>w.replace(/^\.+|\.+$/g,'')).filter(Boolean).map(w=>QPDF_SYN[w]||w)}
function qpdfScore(line,want){const L=new Set(line.tok);let s=0,tot=0,wHit=0,wAll=0;want.toks.forEach(w=>{const num=/^\d/.test(w);const wt=num?2:1;tot+=wt;if(!num)wAll++;if(L.has(w)){s+=wt;if(!num)wHit++}else if(!num&&w.length>3&&line.tok.some(x=>x.startsWith(w.slice(0,4)))){s+=wt*.6;wHit++}});if(wAll&&!wHit)return 0;
  let sc=tot?s/tot:0;if(want.unit&&L.has(want.unit))sc+=.08;if(want.q&&line.tok.some(x=>Math.abs(parseFloat(x.replace(/,/g,''))-want.q)<.001))sc+=.12;return sc}
// the unit price on a matched line: the money figure that times the quantity gives another figure on the line, else the first money figure
// the unit price on a matched line — only dollar figures count (heights, quantities and item numbers are ignored);
// with two dollar figures, the one that times the quantity gives the other is the unit price
function qpdfPrice(line,q){const nums=(line.text.match(/\$\s?\d[\d,]*(?:\.\d+)?/g)||[]).map(x=>parseFloat(x.replace(/[$,\s]/g,''))).filter(x=>x>0);if(!nums.length)return null;
  if(q&&nums.length>1)for(const a of nums)if(nums.some(b=>b!==a&&Math.abs(a*q-b)<=Math.max(.02*b,.05)))return a;return nums.length>1?Math.min(...nums.slice(0,2)):nums[0]}
function qpdfFind(i){QPDF.want=i;const V=M&&M.kind==='qfpdf'&&M.url&&QPDF.views[M.url];document.querySelectorAll('.qd-hl,.qd-sug').forEach(e=>e.remove());if(!V||!V.lines||!V.lines.length)return;
  const {C,c}=qpdfCur();const r=C&&C.rows[i];if(!r)return;const want={toks:qpdfTok(r.desc).filter(w=>!QPDF_STOP.has(w)),unit:QPDF_SYN[String(r.unit||'').toLowerCase()]||String(r.unit||'').toLowerCase(),q:num(r.q)};if(!want.toks.length)return;
  const sc=V.lines.map(l=>({l,s:qpdfScore(l,want)})).filter(o=>o.s>=.45).sort((a,b)=>b.s-a.s);if(!sc.length)return;const best=sc[0];
  // every line that matches about as well as the best one (a precast quote can list 20 catch basins)
  const hits=sc.filter(o=>o.s>=best.s*.97).slice(0,80),maybe=sc.filter(o=>o.s<best.s*.97&&o.s>=best.s*.85).slice(0,6);
  const mark=(o,cls)=>{const pgEl=V.el.querySelector(`.qd-pg[data-pg="${o.l.pg}"]`);if(!pgEl)return null;const d=document.createElement('div');d.className='qd-hl '+cls;d.style.cssText=`left:${o.l.x0-4}px;top:${o.l.top-3}px;width:${o.l.x1-o.l.x0+8}px;height:${o.l.bot-o.l.top+6}px`;d.title='Click to use just this line’s price';d.onclick=()=>{qpdfSug(i,[o.l],c);document.querySelectorAll('.qd-hl.pick').forEach(x=>x.classList.remove('pick'));d.classList.add('pick')};pgEl.appendChild(d);return d};
  const el=hits.map(o=>mark(o,'best'))[0];maybe.forEach(o=>mark(o,'alt'));const host=document.getElementById('qd-host');
  if(el&&host){const hr=host.getBoundingClientRect(),er=el.getBoundingClientRect();if(er.top<hr.top+30||er.bottom>hr.bottom-30)host.scrollTo({top:host.scrollTop+er.top-hr.top-hr.height*.25,behavior:'smooth'})}
  qpdfSug(i,hits.map(o=>o.l),c)}
// one line: offer its price. Several (e.g. 18 catch basins): add their prices up and divide by the line item's quantity in the estimate;
// if the counts differ it says so, and the plain average of the quote's lines is one click away
function qpdfSug(i,lines,c){document.querySelectorAll('.qd-sug').forEach(e=>e.remove());if(!c||c.lump)return;const inp=document.querySelector(`#modal [data-qdn="${i}"]`);if(!inp)return;
  const q=num(qpdfCur().C.rows[i].q);const ps=lines.map(l=>qpdfPrice(l,lines.length>1?0:q)).filter(p=>p!=null);if(!ps.length)return;
  const n=ps.length,tot=ps.reduce((a,b)=>a+b,0);const many=n>1;const pEst=many&&q?+(tot/q).toFixed(2):null,pAvg=+(many?tot/n:ps[0]).toFixed(2);const p=pEst??pAvg;
  if(!many&&Math.abs((num(inp.value)||0)-p)<.0001)return;
  const box=document.createElement('div');box.className='qd-sug';const off=many&&q&&Math.round(q)!==n;
  box.innerHTML=many?`<div>${n} on the quote · total <b>${money2(tot)}</b></div>${q?`<button type="button" data-use="${pEst}">÷ ${fmtN(q,0)} in the estimate = <b>${money2(pEst)}</b> each · Use it</button>`:''}${off?`<div class="qd-off">⚠ ${fmtN(q,0)} in the estimate · ${n} on the quote</div><button type="button" class="lnk" data-use="${pAvg}">or the quote’s average: ${money2(pAvg)} each</button>`:''}${!q?`<button type="button" data-use="${pAvg}">Average <b>${money2(pAvg)}</b> each · Use it</button>`:''}`
    :`<button type="button" data-use="${p}">On the quote: <b>${money2(p)}</b> · Use it</button>`;
  box.onmousedown=e=>e.preventDefault();
  box.onclick=e=>{const t=e.target.closest('[data-use]');if(!t)return;inp.value=t.dataset.use;inp.dispatchEvent(new Event('input',{bubbles:true}));box.remove();const nx=document.querySelector(`#modal [data-qdn="${i+1}"]`);if(nx){nx.focus();nx.select&&nx.select()}};inp.closest('td').appendChild(box)}
document.addEventListener('focusin',e=>{const t=e.target;if(!M||M.kind!=='qfpdf'||!t.dataset||t.dataset.qdn==null)return;qpdfFind(+t.dataset.qdn)});
