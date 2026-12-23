/* Keyboard quality of life: Enter moves to the next box (Shift+Enter goes back), like Tab, everywhere boxes don't already use Enter.
   The box you leave saves the same way it does when you click away. Developer preview first. */
const QOL_SEL='input:not([type=hidden]):not([type=file]):not([type=button]):not([type=submit]):not([type=range]):not([type=color]),select,textarea';
const qolOn=()=>typeof isDev==='function'&&isDev();
function qolRoot(t){return (t&&t.isConnected&&t.closest('#modal .modal'))||($('#modal .modal')&&t&&!t.isConnected?$('#modal .modal'):null)||$('#main')||document.body}
function qolList(root){return [...root.querySelectorAll(QOL_SEL)].filter(x=>!x.disabled&&!x.readOnly&&x.tabIndex!==-1&&x.type!=='radio'&&x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden')}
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
  const root=qolRoot(t);const list=qolList(root);let i=list.indexOf(t);if(i<0)return;e.preventDefault();
  const dir=e.shiftKey?-1:1;const inModal=!!t.closest('#modal');
  if(document.activeElement===t)t.blur();            // commits the box the way clicking away does (may redraw the screen)
  const again=()=>{const r=inModal?$('#modal .modal'):$('#main');if(!r)return;const L=qolList(r);const n=L[i+dir];if(n)qolFocus(n)};
  const L2=qolList(qolRoot(t));const j=t.isConnected?L2.indexOf(t):-1;const n=j>=0?L2[j+dir]:null;
  if(n)qolFocus(n);else again();
  // if the screen redraws a moment later, put the cursor back where it was going
  setTimeout(()=>{const a=document.activeElement;if(!a||a===document.body||!a.isConnected)again()},60)});
