/* Keyboard quality of life: Enter moves to the next box (Shift+Enter goes back), like Tab, everywhere boxes don't already use Enter.
   The box you leave saves the same way it does when you click away. Developer preview first. */
const QOL_SEL='input:not([type=hidden]):not([type=file]):not([type=button]):not([type=submit]):not([type=range]):not([type=color]),select,textarea';
const qolOn=()=>true;
const qolNew=()=>true;
function qolRoot(t){return (t&&t.isConnected&&t.closest('#modal .modal'))||($('#modal .modal')&&t&&!t.isConnected?$('#modal .modal'):null)||$('#main')||document.body}
function qolList(root){return [...root.querySelectorAll(QOL_SEL)].filter(x=>!x.disabled&&!x.readOnly&&x.tabIndex!==-1&&x.type!=='radio'&&x.type!=='checkbox'&&x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden')}
function qolFocus(x){if(!x)return false;x.focus({preventScroll:false});if(x.tagName==='INPUT'&&/^(text|number|search|email|tel|url|)$/.test(x.type)&&x.select)try{x.select()}catch(e){}
  x.scrollIntoView({block:'nearest'});return true}
// boxes that already do something on Enter (or shouldn't move): leave them alone
function qolSkip(t){return t.tagName==='TEXTAREA'||t.isContentEditable||t.closest('form')||t.closest('[data-noenter]')||t.type==='search'||
  t.classList.contains('wb-in')||t.closest('#sh-wrap')||t.closest('[data-rte-ed]')||(t.dataset&&(t.dataset.emq!=null||t.dataset.apkq!=null||t.dataset.wbnew!=null||t.dataset.ptadd!=null||t.dataset.newct!=null))||
  /^(pick-q|sign-init|custom-scope|mx-tune)$/.test(t.id||'')||/^(search|find|filter|type to)/i.test(t.placeholder||'')}
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||!qolOn())return;const t=e.target;
  if(!t||!t.matches||!t.matches(QOL_SEL)||qolSkip(t))return;
  // a box that saved itself on Enter (dollar amounts on the bid) still moves on; anything else that used Enter keeps it
  if(e.defaultPrevented&&!(t.dataset&&t.dataset.commit!=null))return;
  // in a table, Enter goes down to the same box in the next row (like Excel); Shift+Enter goes up
  {const nb=qolTableNext(t,e.shiftKey?-1:1);if(nb){e.preventDefault();qolGo(t,nb);return}}
  const root=qolRoot(t);const list=qolList(root);let i=list.indexOf(t);if(i<0)return;e.preventDefault();
  const dir=e.shiftKey?-1:1;const inModal=!!t.closest('#modal');
  if(document.activeElement===t)t.blur();            // commits the box the way clicking away does (may redraw the screen)
  const again=()=>{const r=inModal?$('#modal .modal'):$('#main');if(!r)return;const L=qolList(r);const n=L[i+dir];if(n)qolFocus(n)};
  const L2=qolList(qolRoot(t));const j=t.isConnected?L2.indexOf(t):-1;const n=j>=0?L2[j+dir]:null;
  if(n)qolFocus(n);else again();
  // if the screen redraws a moment later, put the cursor back where it was going
  setTimeout(()=>{const a=document.activeElement;if(!a||a===document.body||!a.isConnected)again()},60)});

/* ---- math in number boxes: 1250+300, 40*12, (3+4)/2, 12x8, or start any box with = ---- */
const qolMathy=v=>{v=String(v||'').trim();if(!v)return false;if(v[0]==='=')return true;return /^[\s$\d.,()+\-*\/x×]+$/i.test(v)&&/\d\s*[+*\/x×]\s*[$\d(.]|\d\s*-\s*[$\d(.]/i.test(v)};
function qolCalc(src){let s=String(src).trim().replace(/^=/,'').replace(/[$,\s]/g,'').replace(/[x×]/gi,'*');let i=0;
  const peek=()=>s[i];const numb=()=>{const m=/^\d*\.?\d+(?:[eE][-+]?\d+)?/.exec(s.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0])};
  const fac=()=>{if(peek()==='-'){i++;return -fac()}if(peek()==='+'){i++;return fac()}if(peek()==='('){i++;const v=add();if(peek()!==')')throw 0;i++;return v}return numb()};
  const mul=()=>{let v=fac();while(peek()==='*'||peek()==='/'){const o=s[i++];const r=fac();v=o==='*'?v*r:v/r}return v};
  const add=()=>{let v=mul();while(peek()==='+'||peek()==='-'){const o=s[i++];const r=mul();v=o==='+'?v+r:v-r}return v};
  const v=add();if(i!==s.length||!isFinite(v))throw 0;return Math.round(v*10000)/10000}
const qolNumBox=t=>t.tagName==='INPUT'&&(t.dataset.qolnum!=null||t.dataset.mz!=null||t.classList.contains('num')||t.classList.contains('mx-n')||/numeric|decimal/.test(t.inputMode||'')||(typeof isMoneyBox==='function'&&isMoneyBox(t)));
// a number box (type=number) can't hold "+" — switch it to a text box the moment you type an operator
document.addEventListener('keydown',e=>{if(!qolNew())return;const t=e.target;if(!t||t.tagName!=='INPUT'||t.type!=='number'||!/^[+*\/=xX(]$/.test(e.key))return;
  const v=t.value;t.type='text';t.dataset.qolnum='1';t.value=v;try{t.setSelectionRange(v.length,v.length)}catch(_){}},true);
window.addEventListener('change',e=>{if(!qolNew())return;const t=e.target;if(!t||t.tagName!=='INPUT'||(t.type!=='text'&&t.type!==''))return;const v=t.value;
  if(!qolMathy(v)||(v.trim()[0]!=='='&&!qolNumBox(t)))return;let r;try{r=qolCalc(v)}catch(_){toast(`Couldn’t figure “${v}”`);return}
  t.value=t.dataset.mz!=null&&typeof commas==='function'?commas(String(r)):String(r);t.dispatchEvent(new Event('input',{bubbles:true}))},true);
// while a sum is half typed ("1250+"), don't let the screen react to it: reacting redraws the box, which knocked the cursor out
// of it (and the next "/" then opened search). The answer goes in when you press Enter or leave the box.
window.addEventListener('input',e=>{if(!qolNew()||!e.isTrusted)return;const t=e.target;if(!t||t.tagName!=='INPUT')return;const v=t.value;
  if(!qolMathTyping(v)||(String(v).trim()[0]!=='='&&!qolNumBox(t)))return;t.dataset.qolmid='1';e.stopImmediatePropagation()},true);
/* ---- arrow keys in tables: Up/Down goes to the same box in the row above/below ---- */
document.addEventListener('keydown',e=>{if(!qolNew()||(e.key!=='ArrowUp'&&e.key!=='ArrowDown')||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;const t=e.target;
  if(!t||t.tagName!=='INPUT'||!/^(text|)$/.test(t.type)||t.classList.contains('wb-in')||t.closest('#sh-wrap')||t.closest('[data-noenter]'))return;
  const td=t.closest('td');if(!td)return;const tr=td.parentElement;const col=td.cellIndex;const pos=[...td.querySelectorAll(QOL_SEL)].indexOf(t);
  let r=tr;for(let k=0;k<60;k++){r=e.key==='ArrowDown'?r.nextElementSibling:r.previousElementSibling;if(!r)return;const c=r.cells&&r.cells[col];if(!c)continue;
    const L=[...c.querySelectorAll(QOL_SEL)].filter(x=>!x.disabled&&x.getClientRects().length);const n=L[Math.min(pos,L.length-1)];if(n){e.preventDefault();qolGo(t,n);return}}});
// leave t (saving it) and land on n, even if saving redraws the screen
function qolGo(t,n){const inModal=!!t.closest('#modal');const root=qolRoot(t);const idx=qolList(root).indexOf(n);if(document.activeElement===t)t.blur();
  const again=()=>{const r=inModal?$('#modal .modal'):$('#main');if(!r||idx<0)return;const x=qolList(r)[idx];if(x)qolFocus(x)};
  if(n.isConnected)qolFocus(n);else again();setTimeout(()=>{const a=document.activeElement;if(!a||a===document.body||!a.isConnected)again()},60)}
/* ---- shortcuts: / search · Ctrl+S save · ? list ---- */
const qolTyping=t=>t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable);
document.addEventListener('keydown',e=>{if(!qolNew())return;const t=e.target;
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&(e.key==='s'||e.key==='S')){e.preventDefault();qolSave();return}
  if(qolTyping(t)||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return;
  if(e.key==='?'){e.preventDefault();if(M&&M.kind==='qolkeys')closeModal();else if(!M){M={kind:'qolkeys'};showModal()}}});
async function qolSave(){const a=document.activeElement;if(a&&a!==document.body&&a.blur)a.blur();await new Promise(r=>setTimeout(r,50));
  try{if(M&&typeof bpCanAuto==='function'&&bpCanAuto()){await saveBid({auto:true},M);toast('Saved');return}
    if(M){const b=[...document.querySelectorAll('#modal .mfoot .btn.primary')].find(x=>!x.disabled&&/save|create|apply/i.test(x.textContent));if(b){b.click();return}toast('Nothing to save in this window — its changes save as you go');return}
    if(S.view==='estimate'&&S.est&&S.est.row){if(S.est.dirty){await estSave();toast('Estimate saved')}else toast('Estimate is already saved');return}
    toast('Changes on this screen save on their own')}catch(err){toast(typeof errMsg==='function'?errMsg(err):String(err))}}
function qolKeysModal(){const k=(a,b)=>`<tr><td><kbd>${a}</kbd></td><td>${b}</td></tr>`;
  return mhead('Keyboard shortcuts','')+`<div class="mbody"><table class="qol-keys"><tbody>
  ${k('Enter','Next box')}${k('Shift + Enter','Previous box')}${k('↑ / ↓','Same box in the row above / below (in tables)')}
  ${k('1250+300','Math in any number box: + − × ÷ ( ), or start any box with =')}${k('Ctrl + S','Save what you’re working on')}${k('/','Search')}${k('Esc','Close the pop-up')}${k('?','This list')}</tbody></table></div>
  <div class="mfoot"><div></div><div class="r"><button class="btn" data-act="close">Close</button></div></div>`}
// while typing in a money box: keep the operators instead of stripping them to digits
const qolMathTyping=v=>qolNew()&&/^[\s$\d.,()+\-*\/x×=]+$/i.test(String(v||'').trim())&&/[+*\/×=(]|\d\s*-|\dx/i.test(String(v||''));

function qolTableNext(t,dir){const td=t.closest&&t.closest('td');if(!td||t.type==='checkbox')return null;const tr=td.parentElement;const col=td.cellIndex;const pos=[...td.querySelectorAll(QOL_SEL)].filter(x=>x.type!=='checkbox').indexOf(t);
  let r=tr;for(let k=0;k<80;k++){r=dir>0?r.nextElementSibling:r.previousElementSibling;if(!r)return null;const c=r.cells&&r.cells[col];if(!c)continue;
    const L=[...c.querySelectorAll(QOL_SEL)].filter(x=>!x.disabled&&!x.readOnly&&x.type!=='checkbox'&&x.getClientRects().length);if(L.length)return L[Math.min(Math.max(pos,0),L.length-1)]}return null}
