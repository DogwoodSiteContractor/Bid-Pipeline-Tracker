/* Activity log. The developer picks who is tracked and who can read the log (Developer → Activity log).
   Tracked people's actions are queued here and saved every few seconds; the database only accepts entries
   from tracked people, and only chosen viewers (and the developer) can read them (update-79). */
const ACT={me:null,asked:false,q:[],sid:Math.random().toString(36).slice(2,10),place:'',modal:'',timer:null,typing:{}};
const actOn=()=>!!(ACT.me&&ACT.me.track);
function actLog(action,detail='',place){if(!actOn())return;ACT.q.push({session:ACT.sid,action:String(action).slice(0,120),detail:String(detail||'').slice(0,400),place:String(place??ACT.place).slice(0,160),at:new Date().toISOString()});
  if(ACT.q.length>=25)actFlush();else if(!ACT.timer)ACT.timer=setTimeout(actFlush,4000)}
async function actFlush(beacon){clearTimeout(ACT.timer);ACT.timer=null;if(!ACT.q.length||!S.session)return;const rows=ACT.q.splice(0);
  if(beacon){try{const C=window.BID_PIPELINE_CONFIG||{};fetch(`${C.supabaseUrl}/rest/v1/activity_log`,{method:'POST',keepalive:true,headers:{apikey:C.supabaseAnonKey,Authorization:'Bearer '+S.session.access_token,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(rows)})}catch(e){}return}
  try{const {error}=await sb.from('activity_log').insert(rows);if(error&&!/row-level|permission|policy/i.test(error.message||''))ACT.q.unshift(...rows.slice(-200))}catch(e){ACT.q.unshift(...rows.slice(-200))}}
// who am I (tracked? viewer?) — asked once per sign-in
async function actWho(){if(ACT.asked||!S.session||!S.profile||S.profile.role==='pending')return;ACT.asked=true;
  try{const {data,error}=await sb.rpc('activity_me');ACT.me=error?{track:false,viewer:false}:(data||{})}catch(e){ACT.me={track:false,viewer:false}}
  if(actOn()){const signed=sessionStorage.getItem('act-login');sessionStorage.removeItem('act-login');actLog(signed?'Signed in':'Opened the app',navigator.userAgent.match(/iPhone|iPad|Android|Mac|Windows/)?.[0]||'',' ')}
  render()}
// ---- where they are: tab, sub-tab, open window
const actClean=h=>String(h||'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
function actPlace(){try{const g=navGroups().find(x=>x[2].includes(S.view));let p=g?actClean(g[1]).replace(/\s*\(\d+\)$/,'').replace(' 🔧',''):S.view;
  if(S.view==='dashboard'&&S.dash)p+=' › '+({board:'Board',precon:'Preconstruction',reports:'Reports',month:'Monthly'}[S.dash]||S.dash);
  const sub=[...document.querySelectorAll('#main .seg button.on, #main .subnav .on, #main [role=tab][aria-selected=true]')].map(b=>actClean((b.firstChild&&b.firstChild.nodeType===3?b.firstChild.textContent:b.textContent))).filter(Boolean).slice(0,2);
  sub.forEach(x=>{if(!p.split(' › ').includes(x))p+=' › '+x});return p.slice(0,160)}catch(e){return S.view||''}}
setInterval(()=>{if(!S.session||!S.profile){ACT.asked=false;ACT.me=null;return}if(!ACT.asked){actWho();return}if(!actOn())return;
  const p=actPlace();if(p!==ACT.place){ACT.place=p;actLog('Viewed',p)}
  const h=document.querySelector('#modal .mhead h2')||document.querySelector('#modal h2');const mt=M&&h?actClean(h.textContent):'';
  if(mt!==ACT.modal){if(mt)actLog('Opened',mt);ACT.modal=mt}},800);
// ---- what they click
const actLabel=el=>actClean(el.getAttribute('aria-label')||el.title||el.textContent||el.value||'').slice(0,80);
document.addEventListener('click',e=>{if(!actOn())return;const el=e.target.closest('button,a,[data-act],[role=button],tr[data-act],.card[data-act]');if(!el||!el.closest('#main,#modal,#topwrap'))return;
  if(el.matches('[data-act=signout]'))return;let t=actLabel(el);if(!t&&el.dataset.act)t=el.dataset.act;if(!t)return;actLog('Clicked',t)},true);
// filters, searches and choices
document.addEventListener('change',e=>{if(!actOn())return;const t=e.target;if(!t||!t.closest||!t.closest('#main,#modal,#topwrap'))return;
  const lab=actClean((t.labels&&t.labels[0]&&t.labels[0].textContent)||t.getAttribute('aria-label')||t.placeholder||t.title||t.name||'');
  if(t.type==='checkbox'||t.type==='radio'){actLog(t.checked?'Turned on':'Turned off',lab||actClean(t.parentElement?.textContent).slice(0,80));return}
  if(t.tagName==='SELECT'){actLog('Chose',`${lab?lab+': ':''}${actClean(t.options[t.selectedIndex]?.text)}`);return}
  if(t.type==='password')return;const v=String(t.value||'').trim();if(v)actLog(/search|find|filter/i.test(lab)?'Searched':'Typed',`${lab?lab+': ':''}${v.slice(0,120)}`)},true);
// searches that run as you type: log once they stop typing
document.addEventListener('input',e=>{if(!actOn())return;const t=e.target;if(!t||t.tagName!=='INPUT'||t.type==='password')return;const lab=(t.placeholder||t.getAttribute('aria-label')||'');if(!/search|find|filter/i.test(lab)&&t.type!=='search')return;
  clearTimeout(ACT.typing[lab]);ACT.typing[lab]=setTimeout(()=>{const v=t.value.trim();if(v)actLog('Searched',v.slice(0,120))},1500)},true);
// downloads, prints, files opened
{const ac=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){try{if(actOn()&&this.download)actLog('Downloaded',this.download)}catch(e){}return ac.apply(this,arguments)}}
{const pr=window.print;window.print=function(){try{actLog('Printed',ACT.modal||ACT.place)}catch(e){}return pr.apply(window,arguments)}}
{const wo=window.open;window.open=function(u){try{if(actOn()&&u)actLog('Opened a file or link',String(u).replace(/[?#].*$/,'').split('/').pop().slice(0,120)||String(u).slice(0,120))}catch(e){}return wo.apply(window,arguments)}}
// changes saved to the database
const ACT_TBL={bids:'bid',quotes:'quote',estimates:'estimate',estimate_versions:'estimate version',clients:'contact',vendors:'vendor',jobs:'job',codebook:'codebook',settings:'settings',chores:'task',feedback:'feedback',profiles:'profile'};
{const f0=window.fetch;window.fetch=function(u,o){try{const url=typeof u==='string'?u:u&&u.url;const m=String((o&&o.method)||(u&&u.method)||'GET').toUpperCase();
  if(actOn()&&url&&/\/rest\/v1\//.test(url)&&m!=='GET'&&m!=='HEAD'&&!/activity_log|\/rpc\//.test(url)){const tb=(url.match(/\/rest\/v1\/([a-z_]+)/)||[])[1]||'';actLog(m==='DELETE'?'Deleted':m==='PATCH'?'Changed':'Saved',ACT_TBL[tb]||tb.replace(/_/g,' '))}
  else if(actOn()&&url&&/\/storage\/v1\/object\//.test(url)&&m==='POST')actLog('Uploaded a file',decodeURIComponent(url.split('/').pop()).slice(0,120))}catch(e){}return f0.apply(this,arguments)}}
// signing in / out / leaving
document.addEventListener('submit',e=>{if(!S.session)sessionStorage.setItem('act-login','1')},true);
document.addEventListener('click',e=>{if(!S.session&&e.target.closest('button[type=submit],.auth button'))sessionStorage.setItem('act-login','1');
  if(actOn()&&e.target.closest('[data-act=signout]')){actLog('Signed out');actFlush(true)}},true);
addEventListener('pagehide',()=>{if(actOn()){actLog('Left the app');actFlush(true)}});
document.addEventListener('visibilitychange',()=>{if(!actOn())return;if(document.visibilityState==='hidden'){actLog('Switched away');actFlush(true)}else actLog('Came back')});

/* ---------- Activity tab (viewers) ---------- */
const actCanView=()=>!!(ACT.me&&ACT.me.viewer)||(typeof isDev==='function'&&isDev());
function actDayStr(d){return d.toISOString().slice(0,10)}
function actState(){if(!S.actv){const t=new Date();const f=new Date(t);f.setDate(f.getDate()-6);S.actv={from:actDayStr(f),to:actDayStr(t),who:'',rows:null,people:null,loading:false,err:'',open:{}}}return S.actv}
async function actLoad(){const A=actState();A.loading=true;A.err='';render();
  try{const from=new Date(A.from+'T00:00:00');const to=new Date(A.to+'T00:00:00');to.setDate(to.getDate()+1);
    const [f,p]=await Promise.all([sb.rpc('activity_feed',{p_from:from.toISOString(),p_to:to.toISOString(),p_user:A.who||null}),A.people?{data:A.people}:sb.rpc('activity_people')]);
    if(f.error)throw f.error;A.rows=f.data||[];A.people=p.data||A.people||[]}catch(e){A.err=/function|does not exist/i.test(e.message||'')?'The activity log needs update 79 in Supabase.':(e.message||String(e))}
  A.loading=false;render()}
const actT=s=>new Date(s).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
const actD=s=>new Date(s).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
const ACT_ICON={'Signed in':'🔓','Opened the app':'🔓','Signed out':'🔒','Left the app':'🚪','Viewed':'👁','Opened':'📂','Clicked':'👆','Searched':'🔎','Chose':'⚙','Turned on':'☑','Turned off':'☐','Typed':'⌨','Downloaded':'⬇','Printed':'🖨','Opened a file or link':'🔗','Saved':'💾','Changed':'✏','Deleted':'🗑','Uploaded a file':'⬆','Switched away':'💤','Came back':'↩'};
function actSessions(rows){// rows newest first → sessions per person (same session id, or a gap over 30 min)
  const by=new Map();[...rows].reverse().forEach(r=>{const k=r.user_id;const L=by.get(k)||[];const last=L[L.length-1];
    if(last&&last.session===r.session&&new Date(r.at)-new Date(last.end)<30*60e3){last.items.push(r);last.end=r.at}else L.push({user_id:r.user_id,name:r.name,session:r.session,start:r.at,end:r.at,items:[r]});by.set(k,L)});
  return [...by.values()].flat().sort((a,b)=>new Date(b.start)-new Date(a.start))}
function vActivity(){if(!actCanView())return '<div class="empty">This page isn’t available.</div>';const A=actState();if(!A.rows&&!A.loading&&!A.err)setTimeout(actLoad,0);
  const ses=A.rows?actSessions(A.rows):[];let day='';
  const body=A.err?`<div class="notice">${esc(A.err)}</div>`:A.loading&&!A.rows?`<div class="empty">Loading…</div>`:!ses.length?`<div class="empty">No activity for these dates.</div>`:ses.map(s=>{const d=actD(s.start);const hd=d!==day?(day=d,`<h3 class="act-day">${esc(d)}</h3>`):'';const key=s.user_id+s.session+s.start;const open=A.open[key]!==false;
    const mins=Math.max(1,Math.round((new Date(s.end)-new Date(s.start))/60e3));
    return hd+`<div class="panel act-ses"><button class="act-sh" data-actx="toggle" data-v="${esc(key)}"><span class="act-av">${esc((s.name||'?').split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase())}</span><b>${esc(s.name)}</b><span class="dim">${actT(s.start)} – ${actT(s.end)} · ${mins} min · ${s.items.length} action${s.items.length===1?'':'s'}</span><span class="act-car">${open?'▾':'▸'}</span></button>
      ${open?`<table class="act-t"><tbody>${s.items.map(r=>`<tr><td class="act-tm num">${actT(r.at)}</td><td class="act-ic">${ACT_ICON[r.action]||'•'}</td><td><b>${esc(r.action)}</b> ${esc(r.detail)}</td><td class="dim small act-pl">${r.action==='Viewed'?'':esc(r.place)}</td></tr>`).join('')}</tbody></table>`:''}</div>`}).join('');
  return `<div class="head"><div><h1>Activity</h1><p>What tracked accounts do in the app, with date and time. Entries are kept for one year.</p></div><div class="tools"><button class="btn" data-actx="export"${A.rows&&A.rows.length?'':' disabled'}>Export to Excel</button><button class="btn" data-actx="reload">Refresh</button></div></div>
   <div class="panel pad act-flt"><label class="f">Person<select class="field" data-actf="who"><option value="">Everyone tracked</option>${(A.people||[]).map(p=>`<option value="${p.user_id}"${A.who===p.user_id?' selected':''}>${esc(p.name)}</option>`).join('')}</select></label>
     <label class="f">From<input class="field" type="date" data-actf="from" value="${A.from}"></label><label class="f">To<input class="field" type="date" data-actf="to" value="${A.to}"></label>
     <div class="act-q">${[['Today',0],['Last 7 days',6],['Last 30 days',29]].map(([l,n])=>`<button class="btn sm" data-actx="range" data-v="${n}">${l}</button>`).join('')}</div>
     <span class="dim small" style="margin-left:auto">${A.rows?`${A.rows.length} entr${A.rows.length===1?'y':'ies'} · ${ses.length} session${ses.length===1?'':'s'}${A.rows.length>=5000?' (showing the latest 5,000 — narrow the dates)':''}`:''}</span></div>
   ${body}`}
document.addEventListener('click',async e=>{const t=e.target.closest('[data-actx]');if(!t)return;const A=actState();const a=t.dataset.actx;
  if(a==='reload'){A.people=null;actLoad()}
  else if(a==='toggle'){A.open[t.dataset.v]=A.open[t.dataset.v]===false;render()}
  else if(a==='range'){const n=+t.dataset.v;const to=new Date();const f=new Date();f.setDate(f.getDate()-n);A.from=actDayStr(f);A.to=actDayStr(to);actLoad()}
  else if(a==='export'){try{const X=await loadXLSX();const rows=[...A.rows].reverse().map(r=>({Date:actD(r.at),Time:new Date(r.at).toLocaleTimeString('en-US'),Person:r.name,Action:r.action,Detail:r.detail,Where:r.place}));
    const ws=X.utils.json_to_sheet(rows);ws['!cols']=[{wch:18},{wch:12},{wch:22},{wch:18},{wch:60},{wch:40}];const wb=X.utils.book_new();X.utils.book_append_sheet(wb,ws,'Activity');X.writeFile(wb,`Activity log ${A.from} to ${A.to}.xlsx`)}catch(err){toast(err.message||String(err))}}
  else if(a==='dev-set'){const [uid,f]=t.dataset.v.split('|');const cur=(S.actWho||[]).find(x=>x.user_id===uid)||{user_id:uid,track:false,viewer:false};const nv={...cur,[f]:!cur[f],updated_at:new Date().toISOString()};
    try{const {error}=await sb.from('activity_who').upsert(nv);if(error)throw error;await actDevLoad();toast(`${f==='track'?(nv.track?'Now tracking':'Stopped tracking'):(nv.viewer?'Activity tab on for':'Activity tab off for')} ${byId(S.profiles,uid)?.full_name||''}`)}catch(err){toast(/does not exist|relation/i.test(err.message||'')?'Needs update 79 in Supabase.':err.message||String(err))}}});
document.addEventListener('change',e=>{const t=e.target;if(!t.dataset||!t.dataset.actf)return;const A=actState();A[t.dataset.actf]=t.value;if(A.from>A.to){if(t.dataset.actf==='from')A.to=A.from;else A.from=A.to}actLoad()});

/* ---------- Developer tab panel: who is tracked, who can see the log ---------- */
async function actDevLoad(){const {data,error}=await sb.from('activity_who').select('*');S.actWho=error?[]:data||[];S.actWhoErr=error?error.message:'';
  if(ACT.me){const mine=S.actWho.find(x=>x.user_id===S.session.user.id);ACT.me={track:!!(mine&&mine.track),viewer:true}}render()}
function devActivityPanel(){if(!S.actWho&&!devActivityPanel.asked){devActivityPanel.asked=true;actDevLoad()}
  const W=new Map((S.actWho||[]).map(x=>[x.user_id,x]));const P=(S.profiles||[]).filter(p=>p.role!=='pending');
  const sw=(p,f)=>{const on=!!(W.get(p.id)||{})[f];return `<button class="act-sw${on?' on':''}" data-actx="dev-set" data-v="${p.id}|${f}" aria-pressed="${on}"><span></span>${on?'On':'Off'}</button>`};
  return `<div class="panel pad"><b>Activity log</b><p class="small dim" style="margin:2px 0 12px">Only you can change these. <b>Track</b> records everything that person does in the app, with date and time, from their next click. <b>Activity tab</b> lets that person read the log. Tracked people aren’t told and can’t see or change their own log. Entries delete themselves after one year.</p>
   ${S.actWhoErr?`<div class="notice">${esc(S.actWhoErr)}</div>`:''}
   <table class="act-dev"><thead><tr><th>Person</th><th>Role</th><th class="c">Track</th><th class="c">Activity tab</th></tr></thead><tbody>
   ${P.map(p=>`<tr><td><b>${esc(p.full_name||p.email)}</b><div class="small dim">${esc(p.email||'')}</div></td><td class="small">${esc(p.role||'')}${p.is_dev?' · developer':''}</td><td class="c">${sw(p,'track')}</td><td class="c">${p.is_dev?'<span class="small dim">always</span>':sw(p,'viewer')}</td></tr>`).join('')}</tbody></table></div>`}
