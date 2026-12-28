/* Settings → Microsoft 365: connection, your email signature (paste it straight from Outlook), and the company
   signature everyone else falls back to. Emails sent from the app go through Microsoft Graph, which does NOT add
   Outlook's own signature — so the app adds the one saved here. */
const MS_SIG_FIELDS=[['name','Your name'],['title','Your title'],['phone','Your phone'],['email','Your email'],['company','Company']];
function msSigTpl(){const t=S.settings&&S.settings.email_sig_tpl;return t&&typeof t==='object'&&t.html?t:null}
function msSigFill(h){const p=S.profile||{};const me=(typeof myEst==='function'&&myEst())||{};const em=(S.ms&&S.ms.me&&S.ms.me.mail)||(S.session&&S.session.user.email)||'';
  const V={name:p.full_name||myName(),title:p.title||me.title||'',phone:p.phone||me.phone||'',email:em,company:S.settings.general?.companyName||CFG.companyName||''};return String(h||'').replace(/\{(\w+)\}/g,(m,k)=>V[k]!=null?esc(V[k]):m)}
// the signature an email gets: yours, or the company one if you haven't made one (and it's turned on)
function msSigFor(){if(S.sig&&S.sig.html)return S.sig.on===false?'':S.sig.html;const t=msSigTpl();return t&&t.on!==false?msSigFill(t.html):''}
// keep the look of a signature pasted from Outlook / Word, minus the Office clutter
function msSigClean(html){const d=document.createElement('div');d.innerHTML=String(html).replace(/<!--[\s\S]*?-->/g,'').replace(/<\/?o:[^>]*>/gi,'').replace(/<\/?(w|v|m):[^>]*>/gi,'');
  d.querySelectorAll('script,style,meta,link,title,xml').forEach(x=>x.remove());
  d.querySelectorAll('*').forEach(el=>{[...el.attributes].forEach(a=>{const n=a.name.toLowerCase();if(n==='style'){const keep=String(a.value).split(';').map(s=>s.trim()).filter(s=>/^(color|font-size|font-weight|font-style|font-family|text-decoration|background(-color)?|width|height|border[a-z-]*|padding[a-z-]*|margin[a-z-]*|vertical-align|text-align|line-height):/i.test(s)&&!/mso-/i.test(s));if(keep.length)el.setAttribute('style',keep.join(';'));else el.removeAttribute('style')}
      else if(!['href','src','alt','width','height','colspan','rowspan','cellpadding','cellspacing','border','align','valign','target'].includes(n))el.removeAttribute(a.name)});
    if(el.tagName==='IMG'&&!/^(https?:|data:image\/)/i.test(el.getAttribute('src')||''))el.replaceWith(document.createTextNode(''))});
  return d.innerHTML.replace(/(<p>(\s|&nbsp;)*<\/p>\s*){2,}/g,'<p>&nbsp;</p>').trim()}
document.addEventListener('paste',e=>{const t=e.target.closest&&e.target.closest('[data-msig],[data-rte-ed="sig"]');if(!t)return;const html=e.clipboardData.getData('text/html');e.preventDefault();e.stopImmediatePropagation();
  if(html){document.execCommand('insertHTML',false,msSigClean(html));const lost=/<img[^>]+src=["']?(cid:|file:)/i.test(html);if(lost)toast('Pasted. Pictures that live only on your computer (like a logo) can’t come along — add the logo from a web link instead.')}
  else document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))},true);
/* page */
function vMs365(){const X=S.msx||(S.msx={});if(S.sig===undefined){sigLoad().then(()=>render());return '<div class="empty">Loading…</div>'}
  if(X.html==null){X.html=S.sig&&S.sig.html||'';X.on=!(S.sig&&S.sig.on===false)}const T=msSigTpl()||{html:'',on:false};if(X.tpl==null){X.tpl=T.html||'';X.tplOn=T.on!==false&&!!T.html}
  const tb=k=>`<div class="ms-tb">${[['bold','<b>B</b>'],['italic','<i>I</i>'],['underline','<u>U</u>']].map(([c,l])=>`<button type="button" data-msx="${c}" data-k="${k}">${l}</button>`).join('')}<button type="button" data-msa="link" data-k="${k}">🔗 Link</button><button type="button" data-msa="img" data-k="${k}">🖼 Logo from a web link</button>${k==='tpl'?`<select data-msfld><option value="">+ Field</option>${MS_SIG_FIELDS.map(([f,l])=>`<option value="${f}">${l}</option>`).join('')}</select>`:''}<span style="flex:1"></span><button type="button" data-msa="clear" data-k="${k}" class="small">Clear</button></div>`;
  const mine=!!(S.sig&&S.sig.html);const fb=!mine&&msSigTpl()&&msSigTpl().on!==false;
  return `<div class="head"><div><h1>Microsoft 365</h1><p>Your Outlook connection and the signature on emails you send from the app.</p></div></div>
   ${msPanel()}
   <div class="panel pad ms-sig"><div class="sec-h" style="margin-top:0"><h2>Your email signature</h2><span>${mine?(X.on?'On — added to every email you send from the app':'Saved, but turned off'):fb?'Not set — the company signature is used':'Not set — emails go out with no signature'}</span></div>
     <p class="small">Emails sent from the app (proposals, RFQs, follow-ups, replies) don’t pick up Outlook’s signature, so the app adds this one. <b>Easiest:</b> open a new email in Outlook, select your signature, copy it (Ctrl+C), click in the box below and paste (Ctrl+V).</p>
     ${tb('mine')}<div class="ms-ed" contenteditable="true" data-msig="mine" spellcheck="true">${X.html}</div>
     <label class="check small" style="margin-top:8px"><input type="checkbox" data-mson="mine"${X.on?' checked':''}> Add my signature to every email I send from the app</label>
     <div class="ms-acts"><button class="btn primary" data-msa="save"${X.busy?' disabled':''}>${X.busy?'Saving…':'Save my signature'}</button><button class="btn" data-msa="test"${X.testing?' disabled':''}>${X.testing?'Sending…':'Send me a test email'}</button>${msSigTpl()?'<button class="btn ghost" data-msa="fromtpl">Start from the company signature</button>':''}<span class="small dim">${X.saved?'✓ Saved':''}</span></div>
     <p class="hint">Saved to your login, so it follows you to any computer. Logos have to come from a web link (your website or SharePoint) — pictures pasted from Outlook desktop live only on your computer.</p></div>
   ${isAdmin()?`<div class="panel pad ms-sig"><div class="sec-h" style="margin-top:0"><h2>Company signature</h2><span>Used by anyone who hasn’t saved their own</span></div>
     <p class="small">Fields fill in for each person: ${MS_SIG_FIELDS.map(([f,l])=>`<code title="${l}">{${f}}</code>`).join(' ')}. Name, title and phone come from each person’s My profile.</p>
     ${tb('tpl')}<div class="ms-ed" contenteditable="true" data-msig="tpl" spellcheck="true">${X.tpl}</div>
     <label class="check small" style="margin-top:8px"><input type="checkbox" data-mson="tpl"${X.tplOn?' checked':''}> Use this for anyone without their own signature</label>
     <div class="ms-acts"><button class="btn primary" data-msa="savetpl"${X.tbusy?' disabled':''}>${X.tbusy?'Saving…':'Save company signature'}</button><button class="btn" data-msa="tplstart">Start from the built-in layout</button></div>
     ${X.tpl?`<p class="small dim" style="margin:10px 0 4px">How it looks for you:</p><div class="ms-prev">${msSigFill(X.tpl)}</div>`:''}</div>`:''}`}
function msSync(){const X=S.msx;if(!X)return;const a=document.querySelector('[data-msig=mine]');if(a)X.html=a.innerHTML;const b=document.querySelector('[data-msig=tpl]');if(b)X.tpl=b.innerHTML}
document.addEventListener('mousedown',e=>{const t=e.target.closest('[data-msx]');if(!t)return;e.preventDefault();const ed=document.querySelector(`[data-msig="${t.dataset.k}"]`);if(ed&&!ed.contains(document.activeElement)&&document.activeElement!==ed)ed.focus();document.execCommand(t.dataset.msx,false,null)});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset&&t.dataset.mson&&S.msx){msSync();if(t.dataset.mson==='mine')S.msx.on=t.checked;else S.msx.tplOn=t.checked}
  if(t.matches&&t.matches('[data-msfld]')&&t.value){const f=t.value;t.value='';const ed=document.querySelector('[data-msig=tpl]');if(ed){ed.focus();document.execCommand('insertText',false,`{${f}}`)}}});
document.addEventListener('input',e=>{if(e.target.closest&&e.target.closest('[data-msig]')&&S.msx)S.msx.saved=false});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-msa]');if(!t||!S.msx)return;const X=S.msx;msSync();const a=t.dataset.msa;const k=t.dataset.k;const ed=k&&document.querySelector(`[data-msig="${k}"]`);
  if(a==='link'){const u=prompt('Link address (https://…)');if(u&&ed){ed.focus();document.execCommand('createLink',false,u.trim())}}
  else if(a==='img'){const u=prompt('Web link to the logo picture (https://…)');if(u&&/^https?:\/\//i.test(u.trim())&&ed){ed.focus();document.execCommand('insertHTML',false,`<img src="${esc(u.trim())}" alt="" style="height:48px">`)}}
  else if(a==='clear'){if(k==='mine')X.html='';else X.tpl='';render()}
  else if(a==='fromtpl'){X.html=msSigFill(msSigTpl().html);render()}
  else if(a==='tplstart'){X.tpl=sigTemplate().replace(esc((S.profile||{}).full_name||myName()),'{name}');render()}
  else if(a==='save'){X.busy=true;render();try{await sigSave({html:X.html.trim(),on:X.on});X.saved=true;toast('Signature saved')}catch(er){toast(errMsg(er))}X.busy=false;render()}
  else if(a==='savetpl'){X.tbusy=true;render();try{await run(sb.from('settings').upsert({key:'email_sig_tpl',value:{html:X.tpl.trim(),on:X.tplOn}}));await loadTable('settings');toast('Company signature saved')}catch(er){toast(errMsg(er))}X.tbusy=false;render()}
  else if(a==='test'){X.testing=true;render();try{await sigSave({html:X.html.trim(),on:X.on});X.saved=true;await msSendNow({to:[(S.ms&&S.ms.me&&S.ms.me.mail)||S.session.user.email],subject:'Signature test from the Bid Pipeline',html:'<p>This is how your signature looks on emails sent from the app.</p>'});toast('Test email sent to you — check your inbox')}catch(er){toast(/connect/i.test(er.message||'')?'Connect Microsoft 365 first (above).':errMsg(er))}X.testing=false;render()}});
