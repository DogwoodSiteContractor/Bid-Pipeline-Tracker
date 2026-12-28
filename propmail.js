/* Email a finalized proposal: one email per GC, from the sender's Outlook (Microsoft 365), with the proposal PDF
   made from the finalized page plus any other files. Afterwards the proposal is marked Sent to that GC and a copy
   (message + files) is saved in the bid's log. Team template: settings 'prop_email' ({subject, body, cc}). */
const PM_DEF={cc:'Estimating@dogwoodsite.com',subject:'{project} | Proposal from {company}',
  body:`{first},

Attached is our proposal for **{project}**, based on plans prepared by {engineer}, {plan_set} dated {plan_date}.

Base bid: **{total}**. The proposal is valid for {valid} days.

Please let us know if you have any questions or would like to walk through the numbers.

Thank you,`};
const PM_FIELDS=[['first','Contact first name'],['contact','Contact name'],['gc','GC'],['project','Project'],['location','Location'],['engineer','Engineer'],['plan_set','Plan set'],['plan_date','Plan date'],['addenda','Addenda'],['total','Base bid total'],['valid','Valid days'],['bid_date','Bid date'],['company','Company'],['sender','Your name']];
const pmTpl=()=>({...PM_DEF,...((S.settings&&S.settings.prop_email)||{})});
const pmEmailOk=a=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(a||'').trim());
function pmMap(b,P,d,R,gcId){const V=peVals(b,P,d);const c=byId(S.clients,gcId)||{};const who=(b.client_contacts||{})[gcId]||(pmContact(b,gcId)[0]||{}).name||'';
  return {first:(who.split(/\s+/)[0]||'Hello'),contact:who,gc:c.company||'',project:V.project,location:V.location,engineer:V.engineer||'the engineer',plan_set:V.planSet||'the current plan set',plan_date:V.planDate||'',addenda:V.addenda,
    total:money2(R.total),valid:V.valid||'30',bid_date:V.bidDate,company:V.company,sender:myName()}}
function pmFill(t,map,html){const e=s=>html?esc(s):s;let s=html?esc(t):t;s=s.replace(/\{(\w+)\}/g,(m,k)=>map[k]!=null?(html?`<span class="pm-f">${esc(map[k])}</span>`:map[k]):m);
  if(!html)return s.replace(/\*\*|__/g,'');s=s.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/__(.+?)__/g,'<u>$1</u>');return s.split(/\n{2,}/).map(p=>`<p>${p.replace(/\n/g,'<br>')}</p>`).join('')}
function pmContact(b,gcId){const c=byId(S.clients,gcId)||{};const who=(b.client_contacts||{})[gcId]||'';const k=(c.contacts||[]).find(x=>who&&normH(x.name)===normH(who))||(c.contacts||[]).find(x=>pmEmailOk(x.email));
  const email=(k&&k.email)||c.email||'';return pmEmailOk(email)?[{name:(k&&k.name)||who||c.company||'',email:email.trim()}]:[]}
/* open */
async function pmOpen(){const E=S.est;const b=byId(S.bids,E.bidId)||(typeof sbxBid==='function'&&sbxBid(E.bidId))||{};const P=propData();if(!P.final){toast('Finalize the proposal first.');return}
  // test estimates (and test bids) only ever email you, and don't mark anything sent
  const test=!!(E.sbx||b._sbx||(typeof isTestBid==='function'&&isTestBid(b)));const me=(S.ms&&S.ms.me&&S.ms.me.mail)||S.session.user.email;
  if(!P.to.length&&!test){toast('Pick who it goes to first (To, on the left).');return}
  const d=E.data,R=estCalc(d);const T=pmTpl();
  const tabs=!P.to.length?[{gc:null,name:'Test — only to you',to:[{name:myName(),email:me}],cc:[],subj:'[TEST] '+pmFill(T.subject,pmMap(b,P,d,R,null),false),html:pmFill(T.body,pmMap(b,P,d,R,null),true),status:''}]:P.to.map(id=>{const map=pmMap(b,P,d,R,id);return {gc:id,name:clientName(id),to:pmContact(b,id),cc:String(T.cc||'').split(/[;,\s]+/).filter(pmEmailOk).map(e=>({name:'',email:e})),subj:pmFill(T.subject,map,false),html:pmFill(T.body,map,true),status:''}});
  M={kind:'propmail',tabs,cur:0,atts:[],pdf:{state:'making'},bidId:b.id||E.bidId,test,sp:!test&&typeof folderOk==='function'&&folderOk(rfqOf(b).folder)};showModal();
  try{const f=await pmMakePdf(b,P);M.pdf={state:'ok',auto:true};M.atts.unshift(f)}catch(e){M.pdf={state:'err',msg:e.message||String(e)}}if(M&&M.kind==='propmail')renderModal()}
document.addEventListener('click',e=>{if(e.target.closest('[data-act=pr-email]'))pmOpen()});
/* the PDF: picture-perfect copy of the finalized page, one Letter page per page of the preview */
const PM_LIBS=['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js','https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'];
function pmLoad(src){return new Promise((res,rej)=>{if([...document.scripts].some(s=>s.src===src))return res();const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Couldn’t load the PDF maker. Check your connection.'));document.head.appendChild(s)})}
async function pmMakePdf(b,P){for(const s of PM_LIBS)await pmLoad(s);const paper=$('#prop-paper');if(!paper)throw new Error('Open the proposal preview first.');ppPaginate();
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-20000px;top:0;width:8.5in;background:#fff;z-index:-1';const c=paper.cloneNode(true);c.removeAttribute('id');
  c.querySelectorAll('.pp-band').forEach(x=>x.remove());c.querySelectorAll('.pp-gap').forEach(x=>{x.style.background='#fff';x.querySelectorAll('*').forEach(y=>y.style.background='#fff')});c.querySelectorAll('.pp-hot').forEach(x=>x.classList.remove('pp-hot'));
  c.querySelectorAll('[contenteditable]').forEach(x=>x.removeAttribute('contenteditable'));c.querySelectorAll('.pp-f').forEach(x=>{if(x.classList.contains('miss'))x.textContent='';x.className=''});c.style.boxShadow='none';c.style.margin='0';
  host.appendChild(c);document.body.appendChild(host);
  try{const pad=parseFloat(getComputedStyle(c).paddingTop)||0;const cyc=PP_PH+2*pad+22,pageH=PP_PH+2*pad;const total=c.scrollHeight;const n=Math.max(1,Math.round((total+22)/cyc));
    const cv=await html2canvas(c,{scale:2,backgroundColor:'#ffffff',useCORS:true,logging:false,windowWidth:c.scrollWidth});const k=cv.width/c.offsetWidth;
    const {jsPDF}=window.jspdf;const pdf=new jsPDF({unit:'in',format:'letter',compress:true});
    for(let i=0;i<n;i++){const sy=Math.round(i*cyc*k),sh=Math.min(Math.round(pageH*k),cv.height-sy);if(sh<=0)break;const pc=document.createElement('canvas');pc.width=cv.width;pc.height=Math.round(pageH*k);const g=pc.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,pc.width,pc.height);g.drawImage(cv,0,sy,cv.width,sh,0,0,cv.width,sh);
      if(i)pdf.addPage();pdf.addImage(pc.toDataURL('image/jpeg',0.88),'JPEG',0,0,8.5,8.5*pc.height/pc.width)}
    const blob=pdf.output('blob');const name=`${(peVals(b,P).project||'Proposal').replace(/[\\/:*?"<>|]+/g,'-')} - ${S.settings.general?.companyName||CFG.companyName||'Dogwood'} Proposal.pdf`;
    return {name,type:'application/pdf',size:blob.size,blob,auto:true,pages:n}}finally{host.remove()}}
/* modal */
function propMailModal(){const x=M;const t=x.tabs[x.cur];const sent=x.tabs.filter(z=>z.status==='sent').length;const busy=x.tabs.some(z=>z.status==='sending');
  const chips=(k)=>`<div class="pm-chips">${t[k].map((r,i)=>`<span class="pm-chip" title="${esc(r.email)}">${r.name&&r.name!==r.email?`<b>${esc(r.name)}</b> &lt;${esc(r.email)}&gt;`:esc(r.email)}<button data-pm="rm" data-k="${k}" data-v="${i}" aria-label="Remove">✕</button></span>`).join('')}<input class="pm-add" data-pm-add="${k}" placeholder="Add an email, then Enter…" list="pm-dir"></div>`;
  const dir=[...new Set(S.clients.flatMap(c=>[...(c.contacts||[]).filter(k=>pmEmailOk(k.email)).map(k=>`${k.name} <${k.email}>`),...(pmEmailOk(c.email)?[`${c.company} <${c.email}>`]:[])]))].slice(0,800);
  const att=a=>`<div class="pm-att"><span class="pm-ic${/pdf/i.test(a.type)?'':' x'}">${(a.name.split('.').pop()||'').slice(0,4).toUpperCase()}</span><div><b>${esc(a.name)}</b><small>${a.auto?`Made from the finalized proposal · ${a.pages} page${a.pages===1?'':'s'} · `:a.own?'Your saved PDF · ':''}${fmtBytes(a.size)}</small></div>${a.auto?`<button class="linkbtn" data-pm="view" data-v="${esc(a.name)}">View</button>`:`<button class="pm-rm" data-pm="att-rm" data-v="${esc(a.name)}" title="Remove">✕</button>`}</div>`;
  const pdfLine=x.pdf.state==='making'?'<div class="pm-att"><span class="pm-ic">PDF</span><div><b>Making the proposal PDF…</b><small>a few seconds</small></div></div>':x.pdf.state==='err'?`<div class="notice small">Couldn’t make the PDF: ${esc(x.pdf.msg)}. Attach your saved PDF instead.</div>`:'';
  const tot=x.atts.reduce((s,a)=>s+a.size,0);
  return mhead('Email proposal',`${esc(byId(S.bids,x.bidId)?.name||'')} · ${money2(estCalc(S.est.data).total)}`)+`<datalist id="pm-dir">${dir.map(v=>`<option value="${esc(v)}">`).join('')}</datalist>
   ${x.test?`<div class="notice small" style="margin:10px 20px 0">🧪 Test — this email goes <b>only to you</b>${S.ms&&S.ms.me&&S.ms.me.mail?` (${esc(S.ms.me.mail)})`:''}, whatever is in To. Nothing is marked sent.</div>`:''}<div class="pm-tabs">${x.tabs.map((z,i)=>`<button class="${i===x.cur?'on':''}" data-pm="tab" data-v="${i}">${esc(z.name)} <small class="pm-st ${z.status||(z.to.length?'ready':'need')}">${z.status==='sent'?'✓ sent':z.status==='sending'?'sending…':z.status==='err'?'failed':z.to.length?'ready':'needs an email'}</small></button>`).join('')}<span class="dim small" style="margin-left:auto;align-self:center">${x.tabs.length} email${x.tabs.length===1?'':'s'} · one per GC</span></div>
   <div class="pm-body"><div class="pm-form">
     ${t.status==='sent'?`<div class="notice small" style="background:var(--good-soft);border-color:var(--good)">✓ Sent to ${esc(t.name)} ${esc(t.sentAt||'')}.</div>`:''}${t.status==='err'?`<div class="err small">${esc(t.err||'')}</div>`:''}
     <div class="pm-row"><span>To</span>${chips('to')}</div><div class="pm-row"><span>Cc</span>${chips('cc')}</div>
     <div class="pm-row"><span>Subject</span><input class="field" data-pm-subj value="${esc(t.subj)}"></div>
     <div class="pm-tb"><button data-pmx="bold"><b>B</b></button><button data-pmx="italic"><i>I</i></button><button data-pmx="underline"><u>U</u></button><button data-pmx="insertUnorderedList">• List</button><button data-pm="sp" title="Link a SharePoint file in the message">🔗 SharePoint link</button><span style="flex:1"></span><button data-pm="reset" class="small">↺ Reset to the template</button></div>
     <div class="pm-msg" contenteditable="true" data-pm-msg>${t.html}</div>
     ${(()=>{const sg=typeof msSigFor==='function'?msSigFor():'';return sg?`<div class="pm-sig"><label class="small"><input type="checkbox" data-pm-sigon${x.noSig?'':' checked'}> Add my signature</label> <button class="linkbtn small" data-pm="sigedit">Edit</button>${x.noSig?'':`<div class="pm-sigprev">${sg}</div>`}</div>`:`<div class="notice small">No email signature set — this goes out unsigned. <button class="linkbtn" data-pm="sigedit">Set one up</button> (Outlook’s own signature isn’t added to emails sent from the app).</div>`})()}</div>
    <div class="pm-side"><div><h4>Attachments <span class="dim small">${x.atts.length?fmtBytes(tot):''}</span></h4>${pdfLine}${x.atts.map(att).join('')}
       <label class="linkbtn pm-own">↻ Use my own saved PDF instead<input type="file" accept="application/pdf,.pdf" data-pm-own hidden></label>
       <label class="pm-drop" data-pm-drop>Drop files here, or <u>browse your computer</u><input type="file" multiple data-pm-files hidden></label></div>
     <div><h4>After sending</h4><div class="small">✓ Marks the proposal <b>Sent</b> to that GC (date and amount)<br>✓ Saves a copy of the email and files in the bid’s log</div>
       ${x.test?'':(()=>{const b=byId(S.bids,x.bidId)||{};const ok=typeof folderOk==='function'&&folderOk(rfqOf(b).folder);return ok?`<label class="pm-spchk"><input type="checkbox" data-pm-sp${x.sp?' checked':''}><span>Save the proposal PDF to the project’s SharePoint folder, in <b>Proposals</b></span></label>${x.spDone?`<div class="small" style="color:var(--good)">✓ Saved to SharePoint${x.spUrl?` · <a href="${esc(x.spUrl)}" target="_blank" rel="noopener">open</a>`:''}</div>`:''}${x.spErr?`<div class="small" style="color:var(--bad)">${esc(x.spErr)}</div>`:''}`:'<div class="small dim" style="margin-top:6px">No project folder link on this bid, so the PDF can’t be saved to SharePoint. Add the folder on the bid form.</div>'})()}</div>
     <div class="small dim">Sends from your Outlook${S.ms&&S.ms.me&&S.ms.me.mail?` (${esc(S.ms.me.mail)})`:''} and shows in your Sent Items.${can('codebook','edit')?' <button class="linkbtn" data-pm="tpl">Edit the team template</button>':''}</div></div></div>
   <div class="mfoot"><div class="small dim">${sent?`${sent} of ${x.tabs.length} sent`:''}</div><div class="r"><button class="btn" data-act="close">${sent?'Done':'Cancel'}</button>
     ${x.tabs.length>1&&t.status!=='sent'?`<button class="btn" data-pm="send-one"${busy||x.pdf.state==='making'?' disabled':''}>Send to ${esc(t.name)} only</button>`:''}
     <button class="btn primary" data-pm="send-all"${busy||x.pdf.state==='making'||x.tabs.every(z=>z.status==='sent')?' disabled':''}>${x.tabs.length>1?`Send ${x.tabs.filter(z=>z.status!=='sent').length===x.tabs.length?'all':'the rest'} (${x.tabs.filter(z=>z.status!=='sent').length})`:'Send'}</button></div></div>`}
function pmSync(){if(!M||M.kind!=='propmail')return;const t=M.tabs[M.cur];const m=document.querySelector('[data-pm-msg]');if(m)t.html=m.innerHTML;const s=document.querySelector('[data-pm-subj]');if(s)t.subj=s.value}
function pmAddr(k,raw){const t=M.tabs[M.cur];String(raw||'').split(/[;,]+/).forEach(v=>{const m=v.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);const email=(m?m[2]:v).trim();if(!pmEmailOk(email))return;if(t[k].some(r=>r.email.toLowerCase()===email.toLowerCase()))return;t[k].push({name:m?m[1]:'',email})})}
async function pmFiles(list,own){for(const f of list){if(own){M.atts=M.atts.filter(a=>!a.auto&&!a.own);M.atts.unshift({name:f.name,type:f.type||'application/pdf',size:f.size,blob:f,own:true});M.pdf={state:'own'}}
  else if(!M.atts.some(a=>a.name===f.name))M.atts.push({name:f.name,type:f.type||'application/octet-stream',size:f.size,blob:f})}renderModal()}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-pm],[data-pmx]');if(!t||!M||M.kind!=='propmail')return;
  if(t.dataset.pmx){e.preventDefault();return}
  const a=t.dataset.pm;pmSync();const T=M.tabs[M.cur];
  if(a==='tab'){M.cur=+t.dataset.v;renderModal()}
  else if(a==='rm'){T[t.dataset.k].splice(+t.dataset.v,1);renderModal()}
  else if(a==='att-rm'){M.atts=M.atts.filter(x=>x.name!==t.dataset.v);renderModal()}
  else if(a==='view'){const f=M.atts.find(x=>x.name===t.dataset.v);if(f)window.open(URL.createObjectURL(f.blob),'_blank')}
  else if(a==='reset'){const E=S.est;const b=byId(S.bids,E.bidId);const map=pmMap(b,propData(),E.data,estCalc(E.data),T.gc);const tp=pmTpl();T.subj=pmFill(tp.subject,map,false);T.html=pmFill(tp.body,map,true);renderModal()}
  else if(a==='sp'){spPickOpen(({url,text})=>{if(!M||M.kind!=='propmail')return;const m=document.querySelector('[data-pm-msg]');if(m){m.focus();document.execCommand('insertHTML',false,`<a href="${esc(url)}">📄 ${esc(text)}</a>&nbsp;`);pmSync()}})}
  else if(a==='tpl'){pmTplOpen()}
  else if(a==='sigedit'){closeModal();S.view='ms365';render();window.scrollTo(0,0);toast('Set your signature here, then email the proposal again')}
  else if(a==='send-one')await pmSend([M.cur]);
  else if(a==='send-all')await pmSend(M.tabs.map((z,i)=>i).filter(i=>M.tabs[i].status!=='sent'))});
document.addEventListener('mousedown',e=>{const t=e.target.closest('[data-pmx]');if(!t)return;e.preventDefault();document.execCommand(t.dataset.pmx,false,null);pmSync()});
document.addEventListener('keydown',e=>{const t=e.target;if(!t.dataset||!t.dataset.pmAdd||!M||M.kind!=='propmail')return;if(e.key==='Enter'||e.key===','||e.key===';'){e.preventDefault();pmSync();pmAddr(t.dataset.pmAdd,t.value);t.value='';renderModal();setTimeout(()=>document.querySelector(`[data-pm-add="${t.dataset.pmAdd}"]`)?.focus(),0)}});
document.addEventListener('change',e=>{const t=e.target;if(!M||M.kind!=='propmail')return;if(t.dataset.pmAdd&&t.value){pmSync();pmAddr(t.dataset.pmAdd,t.value);t.value='';renderModal()}
  else if(t.matches('[data-pm-files]')){pmSync();pmFiles([...t.files])}else if(t.matches('[data-pm-own]')&&t.files[0]){pmSync();pmFiles([t.files[0]],true)}});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('[data-pm-msg],[data-pm-subj]'))pmSync()});
document.addEventListener('dragover',e=>{if(e.target.closest&&e.target.closest('[data-pm-drop]')){e.preventDefault();e.target.closest('[data-pm-drop]').classList.add('on')}});
document.addEventListener('dragleave',e=>{const z=e.target.closest&&e.target.closest('[data-pm-drop]');if(z)z.classList.remove('on')});
document.addEventListener('drop',e=>{const z=e.target.closest&&e.target.closest('[data-pm-drop]');if(!z)return;e.preventDefault();pmSync();pmFiles([...e.dataTransfer.files])});
/* send through Microsoft 365: draft → attachments (large ones in chunks) → send */
const pmB64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(blob)});
async function pmGraphSend(t,atts){await sigLoad();const R=l=>l.map(r=>({emailAddress:{address:r.email,...(r.name?{name:r.name}:{})}}));let to=t.to,cc=t.cc,subj=t.subj;
  const b=byId(S.bids,M.bidId);if(M.test||(b&&typeof isTestBid==='function'&&isTestBid(b))){const me=(S.ms&&S.ms.me&&S.ms.me.mail)||S.session.user.email;to=[{email:me}];cc=[];if(!/^\[TEST\]/.test(subj))subj='[TEST] '+subj}
  const msg=await msJ('/me/messages',{method:'POST',body:JSON.stringify({subject:subj,body:{contentType:'HTML',content:emWrap(t.html.replace(/<span class="pm-f">(.*?)<\/span>/g,'$1')+(M.noSig?'':sigHtml()))},toRecipients:R(to),ccRecipients:R(cc)})});
  for(const a of atts){if(a.size<=3*1048576){await msJ(`/me/messages/${msg.id}/attachments`,{method:'POST',body:JSON.stringify({'@odata.type':'#microsoft.graph.fileAttachment',name:a.name,contentType:a.type,contentBytes:await pmB64(a.blob)})})}
    else{const up=await msJ(`/me/messages/${msg.id}/attachments/createUploadSession`,{method:'POST',body:JSON.stringify({AttachmentItem:{attachmentType:'file',name:a.name,size:a.size,contentType:a.type}})});const CH=4*327680;
      for(let o=0;o<a.size;o+=CH){const part=a.blob.slice(o,Math.min(a.size,o+CH));const r=await fetch(up.uploadUrl,{method:'PUT',headers:{'Content-Range':`bytes ${o}-${o+part.size-1}/${a.size}`,'Content-Type':'application/octet-stream'},body:part});if(!r.ok&&r.status!==200&&r.status!==201&&r.status!==202)throw new Error(`Uploading ${a.name} failed (${r.status})`)}}}
  const r=await msRaw(`/me/messages/${msg.id}/send`,{method:'POST'});if(!r.ok){let m='';try{m=(await r.json()).error.message}catch(_){}throw new Error(m||`Outlook said ${r.status}`)}}
async function pmSend(idx){const x=M;for(const i of idx){const t=x.tabs[i];if(!t.to.length){t.status='err';t.err='Add at least one email address in To.';continue}}
  const go=idx.filter(i=>x.tabs[i].to.length);if(!go.length){renderModal();return}if(!x.atts.length&&!confirm('Send without the proposal PDF attached?'))return;
  for(const i of go){const t=x.tabs[i];t.status='sending';t.err='';renderModal();
    try{await pmGraphSend(t,x.atts);t.status='sent';t.sentAt=new Date().toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});renderModal();await pmAfter(t,x)}
    catch(e){t.status='err';t.err=`Didn’t send: ${/not connected|Connect/i.test(e.message||'')?'connect Microsoft 365 first (Outlook tab → Connect).':errMsg(e)}`}
    renderModal()}
  const n=go.filter(i=>x.tabs[i].status==='sent').length;if(n)toast(`Proposal emailed to ${n} GC${n===1?'':'s'} and marked Sent`);
  if(n&&x.sp&&!x.spDone)await pmSpSave(x)}
// a copy of the proposal PDF in the bid's SharePoint project folder, in a Proposals subfolder (made if missing); same name is never overwritten
async function pmSpSave(x){const pdf=x.atts.find(a=>a.auto||a.own)||x.atts.find(a=>/pdf/i.test(a.type));if(!pdf)return;
  try{const t=await emSpTarget({bid:x.bidId,sub:'Proposals'});const nm=pdf.name.replace(/\.pdf$/i,'')+` ${todayStr()}.pdf`;const r=await emUpload(t,nm,pdf.blob);x.spDone=true;x.spUrl=r&&r.webUrl||'';x.spErr='';toast('Proposal PDF saved to SharePoint › Proposals')}
  catch(e){x.spErr='Couldn’t save it to SharePoint: '+errMsg(e)}if(M===x)renderModal()}
// mark Sent to that GC + copy in the bid log
async function pmAfter(t,x){if(x.test||!t.gc)return;const P=propData();const keep=P.to.slice();try{P.to=[t.gc];await propMarkSent()}catch(e){}finally{P.to=keep}estTouch();
  try{const files=[];for(const a of x.atts){try{const f=a.blob instanceof File?a.blob:new File([a.blob],a.name,{type:a.type});files.push({path:await uploadTo(x.bidId,'log',f),name:a.name,size:a.size,type:a.type})}catch(_){}}
    const txt=document.createElement('div');txt.innerHTML=t.html;
    await run(sb.from('bid_log').insert({bid_id:x.bidId,scope:'',category:'General',entry_date:todayStr(),body:`Proposal emailed to ${t.name}\nTo: ${t.to.map(r=>r.email).join(', ')}${t.cc.length?`\nCc: ${t.cc.map(r=>r.email).join(', ')}`:''}\nSubject: ${t.subj}\n\n${txt.innerText.trim()}`,attachments:files,created_by:S.session.user.id,created_by_name:myName()}));
    if(typeof loadTable==='function')loadTable('bid_log')}catch(e){toast('Sent — but saving the copy in the bid log didn’t work: '+errMsg(e))}}
/* team template */
function pmTplOpen(){pmSync();const T=pmTpl();M.prevMail={...M};M={kind:'propmailtpl',d:{cc:T.cc||'',subject:T.subject,body:T.body},back:M.prevMail};renderModal()}
function propMailTplModal(){const x=M.d;return mhead('Proposal email template','Shared by the team. **bold**  __underline__  {fields}')+`<div class="mbody"><div class="fg">
  <label class="f s4">Cc (always)<input class="field" data-pmt="cc" value="${esc(x.cc)}" placeholder="Estimating@dogwoodsite.com"></label>
  <label class="f s4">Subject<input class="field" data-pmt="subject" value="${esc(x.subject)}"></label>
  <label class="f s4">Message<textarea class="field" rows="12" data-pmt="body">${esc(x.body)}</textarea></label></div>
  <p class="hint">Fields: ${PM_FIELDS.map(([k,l])=>`<code title="${esc(l)}">{${k}}</code>`).join(' ')}. Your Outlook signature is added after the message.</p></div>
  <div class="mfoot"><div><button class="btn" data-pmt-act="default">Start over</button></div><div class="r"><button class="btn" data-pmt-act="back">Back</button><button class="btn primary" data-pmt-act="save">Save template</button></div></div>`}
document.addEventListener('input',e=>{const t=e.target;if(t.dataset&&t.dataset.pmt&&M&&M.kind==='propmailtpl')M.d[t.dataset.pmt]=t.value});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-pmt-act]');if(!t||!M||M.kind!=='propmailtpl')return;const a=t.dataset.pmtAct;
  if(a==='default'){M.d={...PM_DEF};renderModal()}
  else if(a==='back'){M=M.back;renderModal()}
  else if(a==='save'){try{await run(sb.from('settings').upsert({key:'prop_email',value:M.d}));await loadTable('settings');const back=M.back;M=back;
      const E=S.est;const b=byId(S.bids,E.bidId);const tp=pmTpl();M.tabs.forEach(z=>{if(z.status==='sent')return;const map=pmMap(b,propData(),E.data,estCalc(E.data),z.gc);z.subj=pmFill(tp.subject,map,false);z.html=pmFill(tp.body,map,true)});
      renderModal();toast('Email template saved')}catch(err){toast(/row-level|policy|permission/i.test(errMsg(err))?'Saving the template needs update 81 in Supabase.':errMsg(err))}}});

document.addEventListener('change',e=>{const t=e.target;if(t.matches&&t.matches('[data-pm-sp]')&&M&&M.kind==='propmail'){pmSync();M.sp=t.checked;renderModal()}});

document.addEventListener('change',e=>{const t=e.target;if(t.matches&&t.matches('[data-pm-sigon]')&&M&&M.kind==='propmail'){pmSync();M.noSig=!t.checked;renderModal()}});
