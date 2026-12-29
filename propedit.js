/* Proposal page editor.
   The proposal page is the editor: the opening, basis, Notes and Clarifications and terms are editable regions (P.ed),
   saved as they're typed. The bid item table and totals stay locked and follow the estimate. Fields (engineer, plan
   date…) are chips that fill in from the bid every time. "Finalize as document" freezes the whole page into one
   editable region (P.final); "Rebuild from estimate" goes back. The company master template (settings
   'prop_template') is where new proposals start. */
const PE_FIELDS=[['engineer','Engineer'],['planSet','Plan set'],['planDate','Plan date'],['addenda','Addenda'],['project','Project'],['location','Location'],['gc','GC'],['date','Proposal date'],['bidDate','Bid date'],['company','Company'],['signer','Signed by'],['title','Signer’s title'],['valid','Valid days']];
const PE_LBL=Object.fromEntries(PE_FIELDS);
const PE_KEYS=['intro','basis','notes','terms'];
const peChip=k=>`<span class="pp-f" data-f="${k}" contenteditable="false">[${PE_LBL[k]||k}]</span>`;
const PE_AUTO_LINE=`Proposal based on plans prepared by ${peChip('engineer')}, ${peChip('planSet')} dated ${peChip('planDate')}.`;
const peHas=re=>(x=>re.test(String(x||'')));
function peTpl(){const t=S.settings&&S.settings.prop_template;return t&&typeof t==='object'&&t.notes?t:null}
// values for the field chips, from the bid, the estimate's project info and the proposal settings
function peVals(b,P,d){b=b||{};const r=typeof rfqOf==='function'?rfqOf(b):{};const I=d&&d.info||{};const co=S.settings.general?.companyName||CFG.companyName||'';
  const eng=(I.engineer&&I.engineer.name)||r.engineer||'';const ad=addenda(b).map(a=>a.number).filter(x=>x!=null&&x!=='');
  return {engineer:eng,planSet:I.planRevNote||r.planSet||'',planDate:(I.planRev||r.planDate)?(([y,m,dd])=>`${+m}/${+dd}/${y}`)(String(I.planRev||r.planDate).split('-')):'',addenda:ad.length?`Addend${ad.length===1?'um':'a'} ${ad.join(', ')}`:'',
    project:b.name||'',location:b.location||'',gc:(P.to||[]).map(clientName).join(', '),date:P.date?fmtDate(P.date):'',bidDate:b.due_date?fmtDate(b.due_date):'',company:co,signer:P.sign||'',title:P.title||'',valid:P.valid!=null?String(P.valid):''}}
// default regions: from this proposal's older settings (so existing proposals carry over), or from the library for a template
function peFromP(P,L,tpl){const esc2=s=>esc(String(s));const lines=(a,x)=>[...(a||[]),...propLines(x||'')];
  let incl=lines(P.incl,P.inclX);const auto=incl.findIndex(peHas(/^\s*proposal (is )?based on (the )?plans/i));if(auto>=0)incl.splice(auto,1);
  const li=a=>a.map(x=>`<li>${esc2(x)}</li>`).join('');const excl=lines(P.excl,P.exclX),clar=lines(P.clar,P.clarX);
  return {intro:P.intro?`<p>${esc2(P.intro)}</p>`:'',basis:P.basis?`<p class="pp-basis"><b>Basis:</b> ${esc2(P.basis)}</p>`:'',
    notes:`<h2>Notes and Clarifications:</h2><h3 class="pp-sub">General Inclusions</h3><ul><li>${PE_AUTO_LINE}</li>${li(incl)}</ul>`+(excl.length||tpl?`<h3 class="pp-sub">General Exclusions</h3><ul>${li(excl)||'<li><br></li>'}</ul>`:'')+`<h3 class="pp-sub">Site Specific Notes</h3><ul>${li(clar)||'<li><br></li>'}</ul>`,
    terms:(P.terms?`<h2>Terms</h2><p>${esc2(P.terms)}</p>`:'')+`<p class="pp-valid">This proposal is valid for ${peChip('valid')} days from the date above.</p>`}}
function peDefaultTpl(){const L=propLib();return peFromP({intro:`${'{company}'} is pleased to provide pricing for the site work on the above project.`,basis:'',incl:L.incl,excl:L.excl,clar:[],terms:L.terms||''},L,true)}
function peFixTplIntro(h){return String(h).replace('{company}',peChip('company'))}
// the regions a proposal uses right now
function peRegions(P){if(P.ed&&typeof P.ed==='object')return P.ed;return peFromP(P,propLib())}
// a brand-new proposal starts from the master template
function peNew(P){const t=peTpl();if(t)P.ed=PE_KEYS.reduce((o,k)=>(o[k]=t[k]||'',o),{})}
// fill the chips with current values (screen shows a highlight; a missing value shows its label to be filled in)
function peFill(html,V,mode){if(!html||html.indexOf('data-f=')<0)return html||'';const t=document.createElement('template');t.innerHTML=html;
  t.content.querySelectorAll('[data-f]').forEach(s=>{const k=s.dataset.f;const v=V?V[k]:'';s.setAttribute('contenteditable','false');s.className='pp-f'+(mode==='tpl'?' tpl':v?'':' miss');s.textContent=mode==='tpl'?`[${PE_LBL[k]||k}]`:(v||`[${PE_LBL[k]||k}]`)});return t.innerHTML}
const peEditable=()=>!!(S.est&&S.est.data&&!EC().ro&&S.est.tab==='prop');
function peRegion(k,P,b,d){if(P.final)return '';const R=peRegions(P);let h=R[k]||'';if(k==='notes'&&peEditable()&&!/site specific notes/i.test(h.replace(/<[^>]+>/g,' ')))h+='<h3 class="pp-sub">Site Specific Notes</h3><ul><li><br></li></ul>';const ed=peEditable();if(!h&&!ed)return '';
  return `<div class="pp-r" data-r="${k}"${ed?` contenteditable="true" spellcheck="true" data-ph="${{intro:'Opening sentence (optional)',basis:'Basis of the proposal (optional)',notes:'Notes and clarifications',terms:'Terms (optional)'}[k]}"`:''}>${peFill(h,peVals(b,P,d))}</div>`}
function peFinalPaper(P){const ed=peEditable();return `<div class="pp" id="prop-paper"><div class="pp-r pp-final" data-r="final"${ed?' contenteditable="true" spellcheck="true"':''}>${P.final.html}</div></div>`}
// clean an edited region back to storable HTML (no page-layout helpers, no chip values)
function peClean(el,keepVals){const c=el.cloneNode(true);c.querySelectorAll('.pp-x,.pp-band,#pp-tool').forEach(x=>x.remove());
  c.querySelectorAll('[data-pk]').forEach(x=>x.removeAttribute('data-pk'));c.querySelectorAll('.pp-has,.pp-pb,.pp-hot,.pe-new').forEach(x=>x.classList.remove('pp-has','pp-pb','pp-hot','pe-new'));
  c.querySelectorAll('[class=""]').forEach(x=>x.removeAttribute('class'));
  c.querySelectorAll('[data-f]').forEach(s=>{if(keepVals){s.replaceWith(document.createTextNode(s.classList.contains('miss')?'':s.textContent))}else{s.textContent='';s.className='pp-f'}});
  c.querySelectorAll('[contenteditable]').forEach(x=>{if(!x.dataset.f)x.removeAttribute('contenteditable')});
  return c.innerHTML.replace(/<span class="pp-f" data-f="(\w+)"><\/span>/g,(m,k)=>`<span class="pp-f" data-f="${k}" contenteditable="false"></span>`)}
function peSave(el){const r=el.dataset.r;if(!r)return;if(M&&M.kind==='proptpl'){M.tpl[r]=peClean(el);M.dirty=true;return}
  if(!S.est||!S.est.data)return;const P=propData();if(r==='final'){P.final.html=peClean(el);P.final.edited=new Date().toISOString()}else{if(!P.ed)P.ed={...peRegions(P)};P.ed[r]=peClean(el)}estTouch()}
const PE_T={};
document.addEventListener('input',e=>{const el=e.target.closest&&e.target.closest('.pp-r');if(!el)return;clearTimeout(PE_T[el.dataset.r]);PE_T[el.dataset.r]=setTimeout(()=>peSave(el),350)});
document.addEventListener('focusout',e=>{const el=e.target.closest&&e.target.closest('.pp-r');if(!el)return;clearTimeout(PE_T[el.dataset.r]);peSave(el);if(!el.closest('#modal'))setTimeout(()=>{if(!document.activeElement||!document.activeElement.closest('.pp-r'))ppPaginate()},0)});
// paste as plain text (keeps the page's look)
document.addEventListener('paste',e=>{const el=e.target.closest&&e.target.closest('.pp-r');if(!el)return;e.preventDefault();const t=(e.clipboardData||window.clipboardData).getData('text/plain');
  const lines=t.replace(/\r/g,'').split('\n');if(lines.length>1&&e.target.closest('li'))document.execCommand('insertHTML',false,lines.filter(x=>x.trim()).map((x,i)=>i?`<li>${esc(x.replace(/^\s*[•\-\*]\s*/,''))}</li>`:esc(x.replace(/^\s*[•\-\*]\s*/,''))).join(''));else document.execCommand('insertText',false,t)});
/* toolbar */
function peToolbar(P,ro,tpl){if(ro&&!tpl)return '';const b=(c,l,t)=>`<button type="button" data-pe="${c}" title="${t}">${l}</button>`;
  return `<div class="pe-tb"${tpl?' data-tpl="1"':''}><select class="pe-blk" data-pe-blk title="Text style"><option value="">Style</option><option value="p">Normal text</option><option value="h2">Heading</option><option value="h3">Subheading</option></select><span class="pe-sep"></span>
    ${b('bold','<b>B</b>','Bold (Ctrl+B)')}${b('italic','<i>I</i>','Italic (Ctrl+I)')}${b('underline','<u>U</u>','Underline (Ctrl+U)')}<span class="pe-sep"></span>
    ${b('insertUnorderedList','• List','Bulleted list')}${b('insertOrderedList','1. List','Numbered list')}${b('outdent','⇤','Outdent')}${b('indent','⇥','Indent')}<span class="pe-sep"></span>
    ${b('undo','↶','Undo (Ctrl+Z)')}${b('redo','↷','Redo (Ctrl+Y)')}<span class="pe-sep"></span>
    <select class="pe-blk" data-pe-fld title="Insert a field that fills in from the bid"><option value="">+ Field</option>${PE_FIELDS.map(([k,l])=>`<option value="${k}">${l}</option>`).join('')}</select>
    <span class="pe-sp"></span>${tpl?'<span class="pe-state tpl">Master template</span>':P.final?`<span class="pe-state fin" title="Finalized by ${esc(P.final.by||'')}">● Finalized — edited by hand</span>${ro?'':'<button type="button" class="btn sm" data-pex="rebuild">Rebuild from estimate…</button>'}`:`<span class="pe-state live">● Live — numbers follow the estimate</span>${ro?'':'<button type="button" class="btn sm" data-pex="final">Finalize as document…</button>'}`}</div>`}
document.addEventListener('mousedown',e=>{const t=e.target.closest('[data-pe]');if(!t)return;e.preventDefault();const c=t.dataset.pe;const a=document.activeElement;if(!a||!a.closest||!a.closest('.pp-r')){toast('Click into the text on the page first');return}document.execCommand(c,false,null)});
document.addEventListener('change',e=>{const t=e.target;if(t.matches&&t.matches('[data-pe-blk]')&&t.value){const v=t.value;t.value='';peRestore();document.execCommand('formatBlock',false,v)}
  else if(t.matches&&t.matches('[data-pe-fld]')&&t.value){const k=t.value;t.value='';peRestore();const a=document.activeElement;if(!a||!a.closest||!a.closest('.pp-r')){toast('Click into the text where the field should go first');return}
    const V=S.est&&S.est.data&&!(M&&M.kind==='proptpl')?peVals(byId(S.bids,S.est.bidId),propData(),S.est.data):null;document.execCommand('insertHTML',false,peFill(peChip(k),V,M&&M.kind==='proptpl'?'tpl':'')+'&nbsp;')}});
// selects take the focus away from the page: remember where the cursor was
let PE_SEL=null;document.addEventListener('selectionchange',()=>{const s=getSelection();if(s.rangeCount&&s.anchorNode&&s.anchorNode.parentElement&&s.anchorNode.parentElement.closest('.pp-r'))PE_SEL=s.getRangeAt(0).cloneRange()});
document.addEventListener('mousedown',e=>{if(e.target.closest&&e.target.closest('[data-pe-blk]'))e.stopPropagation()},true);
function peRestore(){if(!PE_SEL)return;const r=PE_SEL;const host=r.startContainer.parentElement&&r.startContainer.parentElement.closest('.pp-r');if(!host||!host.isConnected)return;host.focus();const s=getSelection();s.removeAllRanges();s.addRange(r)}
/* finalize / rebuild */
document.addEventListener('click',e=>{const t=e.target.closest('[data-pex]');if(!t)return;const a=t.dataset.pex;
  if(a==='final'){if(!t.dataset.armed){t.dataset.armed='1';t.textContent='Click again — numbers stop following the estimate';setTimeout(()=>{if(t.isConnected){delete t.dataset.armed;t.textContent='Finalize as document…'}},4000);return}
    const paper=$('#prop-paper');if(!paper)return;const P=propData();P.final={html:peClean(paper,true),by:flWho(),at:new Date().toISOString()};estTouch();render();toast('Finalized — everything on the page is editable now')}
  else if(a==='rebuild'){if(!t.dataset.armed){t.dataset.armed='1';t.textContent='Click again — hand edits to numbers are lost';setTimeout(()=>{if(t.isConnected){delete t.dataset.armed;t.textContent='Rebuild from estimate…'}},4000);return}
    const P=propData();delete P.final;estTouch();render();toast('Rebuilt from the estimate')}
  else if(a==='lib'){const P=propData();const k=t.dataset.k;const txt=t.dataset.v;peInsertLine(k,txt)}});
/* library lines: click to add to the right list on the page */
const PE_HEAD={incl:/inclusion/i,excl:/exclusion/i,clar:/site|clarif|note/i};
function peInsertLine(kind,txt){const host=document.querySelector('#prop-paper .pp-r[data-r="notes"]')||document.querySelector('#prop-paper .pp-final');if(!host){toast('Rebuild or click into the notes first');return}
  const s=getSelection();const curLi=s.rangeCount&&s.anchorNode&&s.anchorNode.parentElement&&s.anchorNode.parentElement.closest('li');
  const li=document.createElement('li');li.textContent=txt;
  if(curLi&&host.contains(curLi)){curLi.after(li)}else{const hs=[...host.querySelectorAll('h3,h2')].filter(h=>PE_HEAD[kind].test(h.textContent));let h=hs[hs.length-1];
    if(!h){h=document.createElement('h3');h.className='pp-sub';h.textContent={incl:'General Inclusions',excl:'General Exclusions',clar:'Site Specific Notes'}[kind];host.appendChild(h)}
    let ul=h.nextElementSibling;while(ul&&ul.classList.contains('pp-x'))ul=ul.nextElementSibling;if(!ul||ul.tagName!=='UL'){ul=document.createElement('ul');h.after(ul)}
    const empties=[...ul.children].filter(x=>!x.classList.contains('pp-x')&&!x.textContent.trim());if(empties[0])empties[0].replaceWith(li);else ul.appendChild(li)}
  li.classList.add('pe-new');setTimeout(()=>li.classList.remove('pe-new'),1600);peSave(host);ppPaginate();li.scrollIntoView({block:'center',behavior:'smooth'})}
function peLibPanel(ro){if(ro)return '';const L=propLib();const P=propData();const onPage=new Set();try{const R=P.final?{n:P.final.html}:peRegions(P);const t=document.createElement('div');t.innerHTML=R.notes||R.n||'';t.querySelectorAll('li').forEach(li=>onPage.add(normH(li.textContent)))}catch(e){}
  const grp=(k,l)=>`<details class="pe-lib"${k==='clar'?' open':''}><summary>${l} <span class="dim small">${L[k].length}</span></summary>${L[k].map(x=>{const on=onPage.has(normH(x));return `<button type="button" class="pe-libi${on?' on':''}" data-pex="lib" data-k="${k}" data-v="${esc(x)}" title="${on?'Already on the page — click to add it again':'Add to the page'}">${on?'✓':'+'} ${esc(x)}</button>`}).join('')||'<div class="dim small">Nothing in the library yet.</div>'}</details>`;
  return `<div class="panel pad"><h3 class="pr-h">Library <span class="pr-all">${can('codebook','edit')?'<button class="linkbtn" data-act="pr-lib">Edit library</button> · <button class="linkbtn" data-pex2="tpl">Edit master template</button>':''}</span></h3>
    ${(()=>{const sets=propLibSets();const cur=L.setId||'std';return sets.length>1||true?`<div class="pe-setrow"><label class="small">Set <select class="field" data-prset>${sets.map(z=>`<option value="${z.id}"${z.id===cur?' selected':''}>${esc(z.name)}</option>`).join('')}</select></label>${P.final?'<span class="small dim">Finalized — rebuild to change sets</span>':''}</div>`:''})()}
    <p class="hint" style="margin-top:0">Wording is edited right on the page. Click a line to add it — after the line your cursor is on, or at the end of its list.</p>${grp('incl','General Inclusions')}${grp('excl','General Exclusions')}${grp('clar','Site Specific Notes')}</div>`}
/* plain text of the regions, for Word/Excel template fills */
function peText(P,kind){const R=P.final?null:peRegions(P);if(!R)return null;const V=S.est?peVals(byId(S.bids,S.est.bidId),P,S.est.data):null;const t=document.createElement('div');
  if(kind==='intro'||kind==='basis'||kind==='terms'){t.innerHTML=peFill(R[kind]||'',V);return t.textContent.replace(/^Basis:\s*/,'').trim()}
  t.innerHTML=peFill(R.notes||'',V);const out=[];let cur=null;t.querySelectorAll('h2,h3,li').forEach(n=>{if(n.tagName!=='LI'){cur=Object.keys(PE_HEAD).find(k=>PE_HEAD[k].test(n.textContent))||null;return}if(cur===kind&&n.textContent.trim())out.push(n.textContent.trim())});return out.join('\n')}
/* master template editor */
document.addEventListener('click',e=>{const t=e.target.closest('[data-pex2]');if(!t)return;const a=t.dataset.pex2;
  if(a==='tpl'){const T=peTpl()||peDefaultTpl();M={kind:'proptpl',tpl:{...T,intro:peFixTplIntro(T.intro||'')},dirty:false};showModal()}
  else if(a==='tpl-save')peTplSave();else if(a==='tpl-reset'){if(!t.dataset.armed){t.dataset.armed='1';t.textContent='Click again to start over';return}const T=peDefaultTpl();M.tpl={...T,intro:peFixTplIntro(T.intro)};M.dirty=true;renderModal()}});
function propTplModal(){const T=M.tpl;const L=propLib();const ed=can('codebook','edit');const reg=k=>`<div class="pp-r" data-r="${k}"${ed?' contenteditable="true" spellcheck="true"':''} data-ph="${{intro:'Opening sentence',basis:'Basis of the proposal (optional)',notes:'Notes and clarifications',terms:'Terms'}[k]}">${peFill(T[k]||'',null,'tpl')}</div>`;
  const logo=BRAND.loginLogo||'';const co=S.settings.general?.companyName||CFG.companyName||'';
  return mhead('Master proposal template','Every new proposal starts from this page. Blue chips fill in from each bid.')+`<div class="mbody pe-tplbody">${ed?peToolbar({},false,true):''}
    <div class="pe-tplscroll"><div class="pp pe-tplpage"><div class="pp-head">${logo?`<img src="${esc(logo)}" alt="" class="pp-logo">`:`<div class="pp-co">${esc(co)}</div>`}<div class="pp-lh">${propLines(L.letterhead).map(esc).join('<br>')}</div></div>
      <h1 class="pp-title">Proposal</h1><div class="pe-lock">Project, date, GC and bid date — filled in from each bid</div>
      ${reg('intro')}${reg('basis')}<h2>Pricing</h2><div class="pe-lock tall">Bid item table and totals — built from each estimate (pricing style is picked on the proposal)</div>
      ${reg('notes')}${reg('terms')}<div class="pe-lock">Signature block</div></div></div>
    <p class="hint">Changes apply to new proposals. Proposals already started keep their own wording. The letterhead and library lists are edited under <b>Edit library</b>.</p></div>
    <div class="mfoot"><div>${ed?'<button class="btn" data-pex2="tpl-reset">Start over from the library</button>':''}</div><div class="r"><button class="btn" data-act="close">${M.dirty?'Cancel':'Close'}</button>${ed?'<button class="btn primary" data-pex2="tpl-save">Save template</button>':''}</div></div>`}
async function peTplSave(){document.querySelectorAll('#modal .pp-r').forEach(el=>{M.tpl[el.dataset.r]=peClean(el)});const v=PE_KEYS.reduce((o,k)=>(o[k]=M.tpl[k]||'',o),{});v.saved_by=flWho();v.saved_at=new Date().toISOString();
  try{await run(sb.from('settings').upsert({key:'prop_template',value:v}));await loadTable('settings');M.dirty=false;closeModal();toast('Master proposal template saved — new proposals start from it')}catch(e){toast(/row-level|policy|permission/i.test(errMsg(e))?'Saving the template needs update 80 in Supabase.':errMsg(e))}}

// printing / PDF: leave out empty lines, and headings with nothing under them
function peTidyPrint(root){root.querySelectorAll('li').forEach(li=>{if(!li.textContent.trim())li.remove()});root.querySelectorAll('ul,ol').forEach(u=>{if(!u.querySelector('li'))u.remove()});
  root.querySelectorAll('h3.pp-sub').forEach(h=>{let n=h.nextElementSibling;while(n&&n.classList.contains('pp-x'))n=n.nextElementSibling;if(!n||!/^(UL|OL|P)$/.test(n.tagName))h.remove()})}

/* switch a proposal to another library set: its General Inclusions & Exclusions are replaced with the new set's lines; Site Specific Notes you typed stay */
function peSwapSet(sid){const P=propData();if(P.final){toast('This proposal is finalized — Rebuild from estimate first, then change the set.');render();return}
  const L=propLib(sid);P.libSet=sid;P.incl=L.incl.slice();P.excl=L.excl.slice();P.inclX='';P.exclX='';P.libSeen={incl:L.incl.slice(),excl:L.excl.slice()};
  const fresh=peFromP({...P,clar:[],clarX:''},L).notes;const cut=h=>{const m=String(h||'').search(/<h3[^>]*>\s*site specific notes/i);return m};
  if(P.ed&&P.ed.notes){const old=P.ed.notes;const io=cut(old);const keep=io>=0?old.slice(io):'';const inew=cut(fresh);P.ed.notes=(inew>=0?fresh.slice(0,inew):fresh)+keep}
  estTouch();render();toast(`Proposal now uses the “${L.setName}” set`)}
document.addEventListener('change',e=>{const t=e.target;if(t.matches&&t.matches('[data-prset]')&&S.est)peSwapSet(t.value)});
