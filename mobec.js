/* Mobilization calculator & erosion control maintenance days (Resources tab → tiles → pop-up).
   Company defaults live in settings key "mob_rates"; each estimate keeps its own changes in d.mob / d.ecm. */
const MOB_CLASSES=[{id:'self',name:'No haul (drives itself)',rate:0,mile:0},{id:'small',name:'Small',rate:500,mile:1},{id:'medium',name:'Medium',rate:1250,mile:1},{id:'large',name:'Large',rate:1500,mile:1}];
// starting maintenance rates by codebook bid item code: [service every N months, crew hours per service, per N units]
const ECM_DEF={'200':[2,2,1],'200.02':[3,0.5,100],'200.03':[3,0.5,100],'200.05':[2,0.25,1],'200.06':[2,0.25,1],'200.07':[3,0.5,1000],'200.08':[3,0.5,1000],'200.09':[3,0.5,1000],'200.1':[3,0.5,1000],
  '200.11':[1,0.15,1],'200.13':[1,1,1000],'200.2':[1,1,1000],'200.21':[1,1,1000],'200.22':[1,1,1000],'200.23':[1,1,1000],'200.24':[1,1,1000],
  '200.25':[1,0.15,1],'200.26':[1,0.15,1],'200.27':[1,0.15,1],'200.28':[1,0.15,1],'200.29':[1,0.15,1],'200.3':[1,0.15,1],'200.31':[1,0.15,1],'200.32':[1,0.15,1],
  '200.33':[3,4,1],'200.34':[2,1,1],'200.35':[2,1,1],'200.36':[2,0.5,1],'200.39':[3,0.25,1000],'200.N01':[3,0.5,1000],'200.N02':[1,1.5,1000],'200.N03':[1,1.5,1000],'200.N06':[2,1,1],'200.N07':[2,0.25,100]};
const mobOn=()=>true;
function mobCo(){const v=(S.settings&&S.settings.mob_rates)||{};const cls=Array.isArray(v.classes)&&v.classes.length?v.classes:MOB_CLASSES;
  return {classes:cls.map(c=>({...c})),radius:num(v.radius)??20,mode:v.mode==='all'?'all':'past',count:v.count==='max'?'max':'crew',storm:num(v.storm)??20,haul:v.haul||{},ec:v.ec||{}}}
// best guess at a machine's haul class from its name
function mobGuess(x){const s=String(x.description||'').toLowerCase();
  if(/off road|screening|hammer|d-(6|7|8|9|10)\b|excavat\w* (2[3-9]|3\d|4\d)/.test(s))return 'large';
  if(/excavat\w* (1[3-9]|2[0-2])|d-(3|5)\b|loader|roller compactor|grader|tractor/.test(s))return 'medium';
  if(/truck|car |wagon|van\b|sweeper|misc tools/.test(s))return 'self';
  return 'small'}
const mobClassOf=(x,co)=>co.haul[x.id]||mobGuess(x);
const mobGuessed=(x,co)=>!co.haul[x.id];
// ---- the estimate's machines: from crews (expanded) and equipment lines on base bid items
function mobMachines(d,co){const crews=new Map(),loose=new Map(),perAct=new Map(),used=new Map();
  const use=(id,where)=>{const u=used.get(id)||new Set();u.add(where);used.set(id,u)};
  d.items.forEach(it=>{if(it.alt)return;(it.acts||[]).forEach(a=>{if(a.mobCalc)return;const here=new Map();const where=it.desc||a.desc||'';
    if(a.crew){const x=cbById(a.crew.id);if(x){const C=cbCrew(x);const m=crews.get(x.id)||new Map();C.lines.forEach(l=>{if(l.it.book!=='equipment')return;m.set(l.it.id,Math.max(m.get(l.it.id)||0,l.q));here.set(l.it.id,(here.get(l.it.id)||0)+l.q);use(l.it.id,where)});crews.set(x.id,m)}}
    (a.res||[]).forEach(r=>{if(r.kind!=='equipment'||!r.cb||!cbById(r.cb))return;const f=Math.max(1,Math.round(num(r.factor)||1));loose.set(r.cb,Math.max(loose.get(r.cb)||0,f));here.set(r.cb,(here.get(r.cb)||0)+f);use(r.cb,where)});
    here.forEach((q,id)=>perAct.set(id,Math.max(perAct.get(id)||0,q)))})});
  const ids=new Set([...used.keys()]);const out=[];
  ids.forEach(id=>{const x=cbById(id);if(!x)return;let q;if(co.count==='max')q=perAct.get(id)||0;else{q=loose.get(id)||0;crews.forEach(m=>{q+=m.get(id)||0})}
    out.push({id,x,auto:Math.max(1,Math.round(q)),used:[...(used.get(id)||[])]})});
  return out.sort((a,b)=>String(a.x.code).localeCompare(String(b.x.code),undefined,{numeric:true}))}
function mobState(d){const m=d.mob=d.mob&&typeof d.mob==='object'?d.mob:{};m.rows=m.rows||{};m.add=m.add||[];m.rates=m.rates||{};return m}
function mobCalc(d){const co=mobCo();const m=mobState(d);const radius=num(m.radius)??co.radius;const mode=m.mode||co.mode;
  const cls=co.classes.map(c=>{const o=m.rates[c.id]||{};return {...c,rate:num(o.rate)??num(c.rate)??0,mile:num(o.mile)??num(c.mile)??0,ovR:num(o.rate)!=null,ovM:num(o.mile)!=null}});
  const mi=num(m.mi)??(m.autoMi!=null?m.autoMi:null);const extra=mi==null?0:mode==='past'?Math.max(0,mi-radius):(mi>radius?mi:0);
  const trip=c=>!c||c.id==='self'?0:c.rate+c.mile*extra;
  const list=[...mobMachines(d,co).map(o=>({...o,manual:false})),...m.add.filter(a=>cbById(a.cb)).map(a=>({id:a.cb,x:cbById(a.cb),auto:1,used:['Added by hand'],manual:true,aid:a.id}))];
  const rows=list.map(o=>{const key=o.manual?'a:'+o.aid:o.id;const r=m.rows[key]||{};const rented=String(cbD(o.x).own||'')==='Rented';const cid=r.cls||mobClassOf(o.x,co);const c=cls.find(k=>k.id===cid)||cls[0];
    const qty=num(r.qty)??o.auto;const inn=r.in!=null?!!r.in:!rented,outt=r.out!=null?!!r.out:!rented;const ex=num(r.extra)||0;const each=num(r.rate)??trip(c);
    const trips=c.id==='self'?0:qty*((inn?1:0)+(outt?1:0))+ex;return {...o,key,r,rented,c,qty,in:inn,out:outt,extra:ex,each,ovRate:num(r.rate)!=null,ovCls:!!r.cls,trips,total:r2(trips*each),guess:mobGuessed(o.x,co)&&!r.cls}});
  const total=r2(rows.reduce((s,r)=>s+r.total,0));return {co,m,cls,radius,mode,mi,extra,rows,total,trips:rows.reduce((s,r)=>s+r.trips,0),machines:rows.reduce((s,r)=>s+(r.c.id==='self'?0:r.qty),0)}}
// ---- erosion control measures from the bid items
function ecmState(d){const e=d.ecm=d.ecm&&typeof d.ecm==='object'?d.ecm:{};e.rates=e.rates||{};return e}
const ecmIsMaint=(it,src)=>(src&&String(src.code)==='200.43')||/erosion control maint/i.test(it.desc||'');
function ecmItems(d){return d.items.map((it,i)=>({it,i,src:estTplSource(it)})).filter(o=>{if(o.it.alt||ecmIsMaint(o.it,o.src))return false;const sec=secOf(d,o.it.sec);
  return (o.src&&(/^200(\.|$)/.test(String(o.src.code))||/erosion/i.test(o.src.category||'')))||/erosion/i.test(sec?.name||'')})}
function ecmCalc(d,R){const co=mobCo();const e=ecmState(d);const auto=R.dur.months||0;const months=num(e.months)??auto;const storm=num(e.storm)??co.storm;const hpd=num(R.ctx.hpd)||10;
  const rows=ecmItems(d).map(o=>{const key=o.src?o.src.id:'i:'+o.it.id;const def=o.src&&ECM_DEF[String(o.src.code)];const c=co.ec[key]||(def?{every:def[0],hrs:def[1],per:def[2]}:{});const own=e.rates[key]||{};
    const every=num(own.every)??num(c.every)??null,hrs=num(own.hrs)??num(c.hrs)??null,per=num(own.per)??num(c.per)??1;const q=R.items[o.i].q||0;
    // a row is maintained by crew hours (→ days) or at a $ rate per unit (→ dollars), for the whole job or each service visit
    const mode=(own.mode||c.mode)==='rate'?'rate':'hrs';const rate=num(own.rate)??num(c.rate)??null;const rper=(own.rper||c.rper)==='svc'?'svc':'job';
    const off=!!(e.off||{})[key];const has=!off&&mode==='hrs'&&every>0&&hrs>0;const svc=(has||mode==='rate')&&every>0?months/every:0;const ch=has?q/(per||1)*hrs*svc:0;
    const rcost=!off&&mode==='rate'&&rate>0?q*rate*(rper==='svc'?svc:1):0;
    // replacement allowance: a % of what the sub charges for this item (its whole direct cost if it has no sub cost), to call a sub back to replace worn-out measures
    const pct=num(own.pct)??num(c.pct)??0;const IR=R.items[o.i];const subc=IR.c.sub||0;const basis=subc>0?subc:IR.total;const allow=!off&&pct>0?basis*pct/100:0;
    return {...o,key,q,unit:o.it.unit||'',every,hrs,per,has,svc,ch,off,pct,basis,bSub:subc>0,allow,mode,rate,rper,rcost,ov:own.every!=null||own.hrs!=null||own.per!=null||own.pct!=null||own.mode!=null||own.rate!=null||own.rper!=null}});
  const base=rows.reduce((s,r)=>s+r.ch,0);const tot=base*(1+storm/100);const days=Math.round(tot/hpd*10)/10;const allow=r2(rows.reduce((s,r)=>s+r.allow,0));const rcost=r2(rows.reduce((s,r)=>s+r.rcost,0));
  return {co,e,rows,auto,months,storm,hpd,base,tot,days,allow,rcost}}
// ---- the bid items the buttons write to
function mobTarget(d){return d.items.find(it=>!it.alt&&((it.acts||[]).some(a=>a.mobCalc)))||d.items.find(it=>!it.alt&&String(estTplSource(it)?.code||'')==='100')||d.items.find(it=>!it.alt&&/^\s*mobilization\s*$/i.test(it.desc||''))}
function ecmTarget(d){return d.items.find(it=>!it.alt&&ecmIsMaint(it,estTplSource(it)))}
function ecmAct(it){return (it.acts||[]).find(a=>a.mode==='days')||(it.acts||[])[0]}
function mobApplied(d){const it=mobTarget(d);const a=it&&(it.acts||[]).find(x=>x.mobCalc);return a?num((a.res||[])[0]?.price):null}
function ecmApplied(d){const it=ecmTarget(d);const a=it&&ecmAct(it);return a&&a.mode==='days'?num(a.prod):null}
function ecmAllowOn(d,tag='ecmAllow'){const it=ecmTarget(d);let v=0;(it&&it.acts||[]).forEach(a=>(a.res||[]).forEach(r=>{if(r[tag])v+=num(r.price)||0}));return r2(v)}
function secFor(d,re){return d.sections.find(s=>re.test(s.name||''))}
function mobApply(){const E=S.est;const d=E.data;const C=mobCalc(d);let it=mobTarget(d);let added=false;
  if(!it){const tp=cbList('biditem').find(x=>String(x.code)==='100');let sec=secFor(d,/general|mobil/i)||d.sections[0];if(!sec)sec=estAddSection(d,{name:'General Conditions'},[]);
    it=estAddItem(d,sec.id,{tpl:tp?tp.id:undefined,desc:tp?(cbD(tp).item?.desc||tp.description):'Mobilization',unit:'LS',qty:1,notes:''});it.acts=[];added=true}
  let a=(it.acts||[]).find(x=>x.mobCalc);if(!a){a=estNewAct({desc:'Mobilization (calculator)',unit:'LS',mode:'hrs',prod:0,mobCalc:true});a.code=estNextActCode(it);it.acts.push(a)}
  const n=C.rows.filter(r=>r.trips>0);a.res=[{id:(a.res&&a.res[0]&&a.res[0].id)||newId(),kind:'trucking',code:'',desc:`Equipment haul — ${C.machines} machine${C.machines===1?'':'s'}, ${C.trips} trip${C.trips===1?'':'s'}${C.mi!=null?`, ${C.mi} mi`:''}`,unit:'LS',basis:'lump',factor:1,waste:0,price:C.total,tax:false}];
  a.notes=n.map(r=>`${r.qty}× ${r.x.description}: ${r.trips} trip${r.trips===1?'':'s'} × ${money2(r.each)}`).join('\n');
  mobState(d).applied={total:C.total,at:new Date().toISOString()};estTouch();mxRedraw();render();
  toast(`${money2(C.total)} put on ${it.code} ${it.desc}${added?' (bid item added)':''} — markup is added on top like any cost`)}
function ecmApply(){const E=S.est;const d=E.data;const R=estCalc(d);const C=ecmCalc(d,R);let it=ecmTarget(d);let added=false;
  if(!it){const tp=cbList('biditem').find(x=>String(x.code)==='200.43');const ref=ecmItems(d)[0];let sec=(ref&&secOf(d,ref.it.sec))||secFor(d,/erosion/i)||d.sections[0];if(!sec)sec=estAddSection(d,{name:'Erosion Control'},[]);
    const src=tp?cbD(tp).item||{acts:[]}:{acts:[]};it=estAddItem(d,sec.id,{tpl:tp?tp.id:undefined,desc:src.desc||'Erosion Control Maintenance (Allowance)',unit:'LS',qty:1,notes:src.notes||''});
    it.acts=(src.acts||[]).map((a0,j)=>{const a=actFromTpl(a0);a.code=`${it.code}.${(j+1)*10}`;return a});added=true}
  let a=ecmAct(it);if(!a){a=estNewAct({desc:'Erosion control maintenance',unit:'LS'});a.code=estNextActCode(it);it.acts.push(a)}
  a.mode='days';a.prod=C.days;
  // the replacement allowance rides on the same activity as a lump-sum sub line (re-applying updates it; $0 removes it)
  const old=(a.res||[]).find(r=>r.ecmAllow);a.res=(a.res||[]).filter(r=>!r.ecmAllow);const n=C.rows.filter(r=>r.allow>0);
  if(C.allow>0)a.res.push({id:old?old.id:newId(),kind:'sub',code:'',desc:`Replacement allowance — ${n.length} erosion control item${n.length===1?'':'s'} (${n.map(r=>fmtN(r.pct,1)+'% '+(r.it.desc||'')).join(', ').slice(0,180)})`,unit:'LS',basis:'lump',factor:1,waste:0,price:C.allow,tax:false,ecmAllow:true});
  const oldR=(a.res||[]).find(r=>r.ecmRate);a.res=a.res.filter(r=>!r.ecmRate);const nr=C.rows.filter(r=>r.rcost>0);
  if(C.rcost>0)a.res.push({id:oldR?oldR.id:newId(),kind:'other',code:'',desc:`Maintenance at set rates — ${nr.map(r=>`${r.it.desc||''} ${money2(r.rate)}/${r.unit||'unit'}${r.rper==='svc'?' per service':''}`).join(', ').slice(0,200)}`,unit:'LS',basis:'lump',factor:1,waste:0,price:C.rcost,tax:false,ecmRate:true});
  ecmState(d).applied={days:C.days,allow:C.allow,rcost:C.rcost,at:new Date().toISOString()};estTouch();mxRedraw();render();
  toast(`${fmtN(C.days,1)} days${C.rcost>0?` + ${money2(C.rcost)} at set rates`:''}${C.allow>0?` + ${money2(C.allow)} replacement allowance`:''} put on ${it.code} ${it.desc}${added?' (bid item added)':''}${a.crew||(a.res||[]).length?'':' — it has no crew or resources yet, so it prices at $0'}`)}
// ---- road miles from the bid's location
async function mobMiles(force){const E=S.est;const d=E&&E.data;if(!d)return;const m=mobState(d);const b=byId(S.bids,E.bidId);if(!b){m.miNote='No bid to measure from.';return}
  const g=bmGeo(b);if(g&&g.drive&&!force){m.autoMi=g.drive.mi;m.miNote='from the bid’s location';renderModal();return}
  if(!String(b.location||'').trim()){m.miNote='The bid has no location — type the miles.';renderModal();return}
  m.miNote='Measuring…';renderModal();
  try{let geo=g;if(!bmYard()){const y=await bmLookup(bmYardAddr());if(y)localStorage.setItem('geo:yard',JSON.stringify({...y,addr:bmYardAddr()}))}
    if(!geo){const r=await bmLookup(b.location);if(r){await bmSaveGeo(b,{lat:r.lat,lng:r.lng,addr:b.location,src:'lookup',...(r.rough?{rough:true}:{}),at:new Date().toISOString()});geo=bmGeo(b)}}
    const dr=geo?await bmDrive(b):null;if(dr){m.autoMi=dr.mi;m.miNote='from the bid’s location'}else m.miNote='Couldn’t measure the drive — type the miles.'}catch(e){m.miNote='Couldn’t measure the drive — type the miles.'}
  if(M&&M.kind==='mobec')renderModal()}
/* ---- Resources tab tiles */
function mobTiles(d,R){if(!mobOn()||(S.est&&S.est.tpl))return '';const C=mobCalc(d),Ec=ecmCalc(d,R);const ma=mobApplied(d),ea=ecmApplied(d);const ti=ecmTarget(d);
  const ms=ma==null?`<span class="mx-st warn">● Not on a Mobilization bid item yet</span>`:Math.abs(ma-C.total)<0.5?`<span class="mx-st ok">✓ On the Mobilization bid item</span>`:`<span class="mx-st warn">● Bid item has ${money(ma)} — machines changed since</span>`;
  const es=ea==null?`<span class="mx-st warn">● ${ti?`${esc(ti.code)} isn’t set in days`:'No maintenance bid item yet'}</span>`:Math.abs(ea-Ec.days)<0.05&&Math.abs(ecmAllowOn(d)-Ec.allow)<0.5&&Math.abs(ecmAllowOn(d,'ecmRate')-Ec.rcost)<0.5?`<span class="mx-st ok">✓ On ${esc(ti.code)} Erosion Control Maintenance</span>`:`<span class="mx-st warn">● ${esc(ti.code)} has ${fmtN(ea,1)} days${ecmAllowOn(d)?' + '+money(ecmAllowOn(d)):''} — not applied</span>`;
  return `<div class="grid2 mx-tiles"><button class="panel mx-tile" data-mxa="open" data-v="mob"><span class="mx-ic">🚚</span><span class="mx-tt"><b>Mobilization</b><span class="small dim">${C.machines} machine${C.machines===1?'':'s'} · ${C.mi!=null?C.mi+' mi':'miles not set'} · ${C.trips} trips</span>${ms}</span><span class="mx-big num">${money(C.total)}<small>Open calculator →</small></span></button>
    <button class="panel mx-tile" data-mxa="open" data-v="ec"><span class="mx-ic">🌱</span><span class="mx-tt"><b>Erosion control maintenance</b><span class="small dim">${Ec.rows.filter(r=>r.has||r.allow||r.rcost).length} measure${Ec.rows.filter(r=>r.has||r.allow||r.rcost).length===1?'':'s'} · ${fmtN(Ec.months,1)} months</span>${es}</span><span class="mx-big num">${fmtN(Ec.days,1)} days${Ec.rcost?`<small class="mx-plus">+ ${money(Ec.rcost)} at rates</small>`:''}${Ec.allow?`<small class="mx-plus">+ ${money(Ec.allow)} replacement</small>`:''}<small>Open calculator →</small></span></button></div>`}
/* ---- the pop-up */
function mobecModal(){const x=M;if(x.tab==='co'||!S.est||!S.est.data)return mxCoModal();const d=S.est.data;const R=estCalc(d);const ro=EC().ro;
  const tabs=`<div class="mx-tabs">${[['mob','🚚 Mobilization'],['ec','🌱 EC maintenance']].map(([k,l])=>`<button class="${x.tab===k?'on':''}" data-mxa="tab" data-v="${k}">${l}</button>`).join('')}${cbEditable()?`<button class="mx-co" data-mxa="tab" data-v="co">Company rates…</button>`:''}</div>`;
  const body=x.tab==='ec'?mxEcBody(d,R,ro):mxMobBody(d,ro);
  const foot=x.tab==='ec'?`<button class="btn primary" data-mxa="apply-ec"${ro?' disabled':''}>Apply to Erosion Control Maintenance</button>`:`<button class="btn primary" data-mxa="apply-mob"${ro?' disabled':''}>Apply to Mobilization</button>`;
  return mhead('Mobilization & EC maintenance','Changes here only affect this estimate')+tabs+`<div class="mbody mx">${body}</div><div class="mfoot"><div class="small dim">${ro?'Read only.':'Orange = changed for this estimate · ↺ puts the company rate back'}</div><div class="r"><button class="btn" data-act="close">Close</button>${foot}</div></div>`}
const mxIn=(id,v,o={})=>`<input class="field mx-n${o.ov?' ov':''}" id="mx-${id}" data-mx="${id}" value="${v==null?'':esc(String(v))}"${o.ph?` placeholder="${esc(o.ph)}"`:''}${o.ro?' disabled':''}${o.w?` style="width:${o.w}px"`:''}>`;
function mxMobBody(d,ro){const C=mobCalc(d);const m=C.m;if(m.autoMi==null&&!m.miNote)setTimeout(()=>mobMiles(),0);
  const clsSel=r=>`<select class="field mx-sel${r.ovCls?' ov':''}" id="mx-cls-${r.key}" data-mx="row.${r.key}.cls"${ro?' disabled':''}>${C.cls.map(c=>`<option value="${c.id}"${c.id===r.c.id?' selected':''}>${esc(c.name)}</option>`).join('')}</select>`;
  const ck=(r,k)=>r.c.id==='self'?'<span class="dim">—</span>':`<input type="checkbox" data-mx="row.${r.key}.${k}"${r[k]?' checked':''}${ro?' disabled':''}>`;
  const rows=C.rows.map(r=>`<tr${r.c.id==='self'?' class="dim"':''}><td>${esc(r.x.description)}${r.rented?' <span class="pill">Rented</span>':''}${r.guess?' <span class="pill mx-chk" title="Haul class is a guess — set it under Company rates">check class</span>':''}${r.manual?` <button class="linkbtn" data-mxa="rm" data-v="${r.aid}">remove</button>`:''}</td>
    <td>${clsSel(r)}</td><td class="c">${mxIn(`row.${r.key}.qty`,r.qty,{w:46,ov:num(r.r.qty)!=null,ro})}</td><td class="c">${ck(r,'in')}</td><td class="c">${ck(r,'out')}</td><td class="c">${r.c.id==='self'?'':mxIn(`row.${r.key}.extra`,r.extra||'',{w:46,ph:'0',ro})}</td>
    <td class="r">${r.c.id==='self'?'<span class="dim">$0</span>':`${mxIn(`row.${r.key}.rate`,r.ovRate?r.each:'',{w:84,ph:money2(r.each).replace('$',''),ov:r.ovRate,ro})}${r.ovRate&&!ro?`<button class="linkbtn" data-mxa="reset" data-v="row.${r.key}.rate" title="Back to the class rate">↺</button>`:''}`}</td>
    <td class="r num"><b>${r.rented&&!r.trips?'<span class="dim small">rental delivers</span>':money2(r.total)}</b></td><td class="small dim">${esc(r.used.slice(0,2).join(', '))}${r.used.length>2?'…':''}</td></tr>`).join('');
  const eq=cbList('equipment').filter(x=>x.active!==false).sort((a,b)=>String(a.description).localeCompare(String(b.description)));
  const rates=C.cls.filter(c=>c.id!=='self').map(c=>`<div class="mx-rate"><b>${esc(c.name)}</b>$${mxIn(`rate.${c.id}.rate`,c.ovR?c.rate:'',{w:70,ph:String(c.rate),ov:c.ovR,ro})} + $${mxIn(`rate.${c.id}.mile`,c.ovM?c.mile:'',{w:52,ph:String(c.mile),ov:c.ovM,ro})}/mi${(c.ovR||c.ovM)&&!ro?`<button class="linkbtn" data-mxa="reset" data-v="rate.${c.id}">↺</button>`:''}</div>`).join('');
  return `<div class="mx-sum"><div><span>Road miles from the yard</span><b>${mxIn('mi',num(m.mi)??'',{w:64,ph:C.mi!=null&&num(m.mi)==null?String(C.mi):'?',ov:num(m.mi)!=null,ro})}</b><small>${num(m.mi)!=null?'typed for this estimate':esc(m.miNote||'')} ${!ro?`<button class="linkbtn" data-mxa="remeasure">re-measure</button>`:''}</small></div>
    <div><span>Standard within</span><b>${mxIn('radius',num(m.radius)??'',{w:52,ph:String(C.co.radius),ov:num(m.radius)!=null,ro})} mi</b><small>${C.mi==null?'':C.extra?`${fmtN(C.extra,0)} mi charged at $/mi`:'no mileage charge'}</small></div>
    <div><span>Machines</span><b>${C.machines}</b></div><div><span>One-way trips</span><b>${C.trips}</b></div><div class="hi"><span>Mobilization</span><b>${money2(C.total)}</b></div></div>
    <div class="mx-rates"><span class="small dim">Rate per trip (one way) + per mile past ${fmtN(C.radius,0)}:</span>${rates}</div>
    <div class="panel scroll"><table class="mx-t"><thead><tr><th>Machine</th><th>Class</th><th class="c">Qty</th><th class="c">Mob in</th><th class="c">Mob out</th><th class="c" title="Extra one-way trips, e.g. a machine leaves and comes back">Extra trips</th><th class="r">$ / trip</th><th class="r">Total</th><th>Used in</th></tr></thead><tbody>${rows||'<tr><td colspan="9"><div class="empty">No equipment on the base bid yet — add crews or equipment lines, or add a machine below.</div></td></tr>'}</tbody>
    <tfoot><tr><td colspan="7">Mobilization total</td><td class="r num">${money2(C.total)}</td><td></td></tr></tfoot></table></div>
    ${ro?'':`<div class="mx-add"><select class="field" id="mx-addsel"><option value="">+ Add a machine that isn’t in a crew…</option>${eq.map(x=>`<option value="${x.id}">${esc(x.description)}</option>`).join('')}</select></div>`}
    <p class="hint">Machines come from the crews and equipment lines on base bid items. ${C.co.count==='max'?'Qty is the most of that machine in any one activity.':'Each crew that has a machine counts it, so two crews with a D-6 = 2 dozers.'} Rented machines start unchecked (the rental yard delivers). Apply puts the total on the Mobilization bid item as a trucking cost line, adding the bid item if it isn’t there.</p>`}
function mxEcBody(d,R,ro){const C=ecmCalc(d,R);const t=ecmTarget(d);const ovf=(r,f)=>num(C.e.rates[r.key]?.[f])!=null;const open=M.ecOpen;
  const live=C.rows.filter(r=>!r.off);const crew=live.filter(r=>r.has),rated=live.filter(r=>r.mode==='rate'),none=live.filter(r=>r.mode==='hrs'&&!r.has),out=C.rows.filter(r=>r.off);
  const maxH=Math.max(1,...crew.map(r=>r.ch)),maxR=Math.max(1,...rated.map(r=>r.rcost));
  const per=r=>r.per>1?`${fmtN(r.per,0)} ${esc(r.unit)}`:'each';
  const chip=(txt,ov)=>`<span class="ec-chip${ov?' ov':''}">${txt}</span>`;
  const sched=r=>r.mode==='rate'?chip(`${money2(r.rate||0)} / ${esc(r.unit||'unit')}`,ovf(r,'rate'))+' '+chip(r.rper==='svc'?`each service · every ${fmtN(r.every,1)} mo`:'for the job',ovf(r,'rper')||(r.rper==='svc'&&ovf(r,'every')))
    :r.has?chip(`every ${fmtN(r.every,1)} mo`,ovf(r,'every'))+' '+chip(`${fmtN(r.hrs,3)} hr / ${per(r)}`,ovf(r,'hrs')||ovf(r,'per')):`<span class="dim small">no rate yet</span>`;
  const rep=r=>r.pct>0?`<b class="num">${fmtN(r.pct,1)}%</b><div class="small dim">${money(r.allow)}</div>`:'<span class="dim">—</span>';
  const res=r=>r.mode==='rate'?`<span class="ec-res num">${money(r.rcost)}</span><div class="ec-bar"><i style="width:${r.rcost/maxR*100}%"></i></div>`
    :r.has?`<span class="ec-res num">${fmtN(r.ch,1)} hrs</span><div class="ec-bar"><i style="width:${r.ch/maxH*100}%"></i></div>`:'<span class="dim">—</span>';
  const editRow=r=>`<tr class="ec-edit"><td colspan="6"><div class="ec-ed">
    <label>Maintained by<div><span class="mx-sw">${[['hrs','Crew hours'],['rate','$ rate']].map(([m,l])=>`<button class="${r.mode===m?'on':''}" data-mxa="ec-mode" data-v="${esc(r.key)}|${m}"${ro?' disabled':''}>${l}</button>`).join('')}</span></div></label>
    ${r.mode==='rate'?`<label>Rate<div>$${mxIn(`ec.${r.key}.rate`,r.rate,{w:70,ov:ovf(r,'rate'),ro,ph:'0.00'})} per ${esc(r.unit||'unit')}</div></label>
      <label>Charged<div><select class="field mx-sel" data-mx="ec.${r.key}.rper"${ro?' disabled':''}><option value="job"${r.rper==='job'?' selected':''}>for the job</option><option value="svc"${r.rper==='svc'?' selected':''}>each service</option></select></div></label>
      ${r.rper==='svc'?`<label>Service every<div>${mxIn(`ec.${r.key}.every`,r.every,{w:52,ov:ovf(r,'every'),ro,ph:'—'})} months</div></label>`:''}`
    :`<label>Service every<div>${mxIn(`ec.${r.key}.every`,r.every,{w:52,ov:ovf(r,'every'),ro,ph:'—'})} months</div></label>
      <label>Crew hours<div>${mxIn(`ec.${r.key}.hrs`,r.hrs,{w:58,ov:ovf(r,'hrs'),ro,ph:'—'})} per ${mxIn(`ec.${r.key}.per`,r.per,{w:70,ov:ovf(r,'per'),ro,ph:'1'})} ${esc(r.unit)}</div></label>`}
    <label>Replacement allowance<div>${mxIn(`ec.${r.key}.pct`,r.pct||'',{w:50,ov:ovf(r,'pct'),ro,ph:'0'})} % of ${money(r.basis)} ${r.bSub?'sub':'cost'}</div></label>
    <label>&nbsp;<div>${r.ov&&!ro?`<button class="btn sm" data-mxa="reset" data-v="ec.${r.key}">↺ Company rate</button>`:''}<button class="btn sm" data-mxa="ec-edit" data-v="">Done</button></div></label></div></td></tr>`;
  const row=r=>`<tr class="ec-row${open===r.key?' open':''}" data-mxa="ec-edit" data-v="${esc(r.key)}"><td class="ec-meas"><span class="ec-code num">${esc(r.it.code)}</span><b>${esc(r.it.desc)}</b></td>
    <td class="num ec-q">${fmtN(r.q,0)} <span class="dim">${esc(r.unit)}</span></td><td>${sched(r)}</td><td class="r ec-rc">${res(r)}</td><td class="r">${rep(r)}</td>
    <td class="ec-acts">${ro?'':`<button class="ec-ib" data-mxa="ec-edit" data-v="${esc(r.key)}" title="Edit">✎</button><button class="ec-ib x" data-mxa="ec-off" data-v="${esc(r.key)}" title="Leave out of this estimate">×</button>`}</td></tr>${open===r.key&&!ro?editRow(r):''}`;
  const table=(rows,hd)=>`<table class="ec-t"><thead><tr><th style="width:34%">Measure</th><th>Qty</th><th>${hd}</th><th class="r">Result</th><th class="r">Replace</th><th></th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`;
  const grp=(h,sub,tot)=>`<div class="ec-grp"><h3>${h}</h3><span class="dim">${sub}</span><span class="ec-tot num">${tot}</span></div>`;
  const ea=ecmApplied(d);
  return `<div class="ec-hero"><div><span>Months in place</span><div class="in">${mxIn('months',num(C.e.months)??'',{w:58,ph:fmtN(C.auto,1),ov:num(C.e.months)!=null,ro})}<small class="dim">${num(C.e.months)!=null?`typed · job is ${fmtN(C.auto,1)}`:C.auto?'= job length':'no job length yet — type it'}</small></div></div>
    <div><span>Storm allowance</span><div class="in">${mxIn('storm',num(C.e.storm)??'',{w:50,ph:String(C.co.storm),ov:num(C.e.storm)!=null,ro})}<b>%</b></div></div>
    <div><span>Hours per day</span><b class="num">${fmtN(C.hpd,1)}</b></div>
    <div class="res"><div><span>Maintenance</span><b class="num">${fmtN(C.days,1)} day${C.days===1?'':'s'}</b><small>${t?`${esc(t.code)} has ${ea!=null?fmtN(ea,1)+' days':'no days'}`:'no maintenance item yet'}</small></div>
      ${C.rcost||rated.length?`<div><span>At set rates</span><b class="num">${money(C.rcost)}</b><small>${t?`${esc(t.code)} has ${money(ecmAllowOn(d,'ecmRate'))}`:''}</small></div>`:''}
      <div><span>Replacement</span><b class="num">${money(C.allow)}</b><small>${t?`${esc(t.code)} has ${money(ecmAllowOn(d))}`:'% of sub cost'}</small></div></div></div>
    ${grp('Our crew maintains','hours turn into days',`${fmtN(C.base,1)} hrs`)}
    ${crew.length?table(crew,'Schedule'):'<div class="dim small ec-none">Nothing on crew hours.</div>'}
    <div class="dim small ec-math">${fmtN(C.base,1)} hrs + ${fmtN(C.storm,0)}% storms = ${fmtN(C.tot,1)} hrs ÷ ${fmtN(C.hpd,1)} hrs/day = <b>${fmtN(C.days,1)} days</b></div>
    ${grp('At set rates','no days — adds $ to the bid item',money(C.rcost))}
    ${rated.length?table(rated,'Rate'):'<div class="dim small ec-none">None yet. Open ✎ on any measure and switch it to <b>$ rate</b>.</div>'}
    ${none.length?(M.ecMore?grp('No rate yet','not counted until you give it hours or a rate','')+table(none,'Schedule')+`<button class="ec-more" data-mxa="ec-more">▾ Hide the items with no rate</button>`
      :`<button class="ec-more" data-mxa="ec-more">▸ ${none.length} erosion control item${none.length===1?'':'s'} with no maintenance rate (${esc(none.slice(0,4).map(r=>r.it.desc).join(', '))}${none.length>4?'…':''}) — click to add a rate</button>`):''}
    ${out.length?`<p class="hint">Left out on this estimate: ${out.map(r=>`${esc(r.it.desc)}${ro?'':` <button class="linkbtn" data-mxa="ec-on" data-v="${esc(r.key)}">put back</button>`}`).join(' · ')}</p>`:''}
    ${ro?'':`<div class="ec-foot"><b>Tune</b><span class="dim small">Know the right days for this job? Every crew-hour rate scales to match.</span><span class="sp"></span><input class="field mx-n" id="mx-tune" placeholder="days" style="width:64px"><button class="btn sm" data-mxa="tune">Scale rates</button>${cbEditable()?`<button class="btn sm ghost" data-mxa="ec-save">Save as company defaults</button>`:''}</div>`}
    <p class="hint">Apply puts the days on the Erosion Control Maintenance bid item (its crew prices them), plus a line for the set-rate measures and a sub line for the replacement allowance; markup goes on all of it. × leaves a measure out of this estimate. Orange = changed for this estimate.</p>`}
/* company rates (Settings) */
function mxCoDraft(){if(!M.co)M.co=clone(mobCo());return M.co}
function mxCoModal(){const c=mxCoDraft();const ed=cbEditable();const eq=cbList('equipment').filter(x=>x.active!==false).sort((a,b)=>String(a.code).localeCompare(String(b.code),undefined,{numeric:true}));
  const ec=cbList('biditem').filter(x=>x.active!==false&&(/^200(\.|$)/.test(String(x.code))||/erosion/i.test(x.category||''))&&String(x.code)!=='200.43').sort((a,b)=>String(a.code).localeCompare(String(b.code),undefined,{numeric:true}));
  const ci=(id,v,w,ph)=>`<input class="field mx-n" id="mxc-${id}" data-mxc="${id}" value="${v==null?'':esc(String(v))}"${w?` style="width:${w}px"`:''}${ph?` placeholder="${esc(ph)}"`:''}${ed?'':' disabled'}>`;
  const ecv=x=>{const v=c.ec[x.id];const df=ECM_DEF[String(x.code)];return v||(df?{every:df[0],hrs:df[1],per:df[2]}:{})};
  const back=S.est&&S.est.data&&!M.coOnly?`<button class="btn" data-mxa="tab" data-v="${M.prev||'mob'}">← Back to the estimate</button>`:'';
  return mhead('Company mobilization & maintenance rates','Defaults for every estimate — each estimate can change its own')+`<div class="mbody mx">
   <div class="grid2"><div><h3 class="mx-h">Haul classes</h3><div class="panel"><table class="mx-t"><thead><tr><th>Class</th><th class="r">$ per trip (one way)</th><th class="r">$ per mile past the radius</th><th></th></tr></thead><tbody>
    ${c.classes.map((k,i)=>`<tr><td>${k.id==='self'?esc(k.name):ci(`cls.${i}.name`,k.name,150).replace('mx-n','mx-n mx-l')}</td><td class="r">${k.id==='self'?'$0':ci(`cls.${i}.rate`,k.rate,80)}</td><td class="r">${k.id==='self'?'$0':ci(`cls.${i}.mile`,k.mile,60)}</td><td>${k.id==='self'||['small','medium','large'].includes(k.id)||!ed?'':`<button class="linkbtn" data-mxa="cls-rm" data-v="${i}">remove</button>`}</td></tr>`).join('')}</tbody></table></div>${ed?'<button class="btn sm" data-mxa="cls-add" style="margin-top:8px">+ Class</button>':''}</div>
   <div><h3 class="mx-h">Distance rule</h3><div class="panel pad"><p>Standard rates within ${ci('radius',c.radius,56)} road miles of the yard.</p>
    <p>Past that: <select class="field mx-sel" data-mxc="mode"${ed?'':' disabled'}><option value="past"${c.mode==='past'?' selected':''}>add $/mile for each mile past the radius</option><option value="all"${c.mode==='all'?' selected':''}>add $/mile for every mile</option></select></p>
    <p class="small dim">Example: Small machine, 25 mi away, $${fmtN(num(c.classes.find(k=>k.id==='small')?.rate)||0,2)} + ${c.mode==='past'?Math.max(0,25-(num(c.radius)||0)):25>num(c.radius)?25:0} mi × $${fmtN(num(c.classes.find(k=>k.id==='small')?.mile)||0,2)} = <b>${money2((num(c.classes.find(k=>k.id==='small')?.rate)||0)+(c.mode==='past'?Math.max(0,25-(num(c.radius)||0)):25>num(c.radius)?25:0)*(num(c.classes.find(k=>k.id==='small')?.mile)||0))}</b> one way. Yard: ${esc(bmYardAddr())}</p>
    <p>Two crews with the same machine: <select class="field mx-sel" data-mxc="count"${ed?'':' disabled'}><option value="crew"${c.count==='crew'?' selected':''}>count it twice (each crew brings one)</option><option value="max"${c.count==='max'?' selected':''}>count the most used at once</option></select></p>
    <p>Erosion control storm allowance ${ci('storm',c.storm,50)} %</p></div></div></div>
   <h3 class="mx-h">Equipment — haul class</h3><div class="panel scroll mx-scroll"><table class="mx-t"><thead><tr><th>Code</th><th>Machine</th><th>Own / rent</th><th>Haul class</th></tr></thead><tbody>
    ${eq.map(x=>{const cur=c.haul[x.id]||mobGuess(x);return `<tr><td class="num small">${esc(x.code||'')}</td><td>${esc(x.description)}${c.haul[x.id]?'':' <span class="pill mx-chk">guess — check me</span>'}</td><td class="small">${esc(cbD(x).own||'')}</td><td><select class="field mx-sel" data-mxc="haul.${x.id}"${ed?'':' disabled'}>${c.classes.map(k=>`<option value="${k.id}"${k.id===cur?' selected':''}>${esc(k.name)}</option>`).join('')}</select></td></tr>`}).join('')}</tbody></table></div>
   ${ed?'<button class="btn sm" data-mxa="haul-ok" style="margin-top:8px">Mark all guesses as checked</button>':''}
   <h3 class="mx-h">Erosion control — maintenance rate</h3><div class="panel scroll mx-scroll"><table class="mx-t"><thead><tr><th>Code</th><th>Bid item</th><th>Unit</th><th class="r">Service every (months)</th><th class="r">Crew hours per service</th><th class="r">Per how many units</th><th class="r">Replacement allowance (% of sub)</th></tr></thead><tbody>
    ${ec.map(x=>{const v=ecv(x);return `<tr><td class="num small">${esc(x.code)}</td><td>${esc(x.description)}</td><td class="small">${esc(cbD(x).unit||x.unit||'')}</td><td class="r">${ci(`ec.${x.id}.every`,v.every,54)}</td><td class="r">${ci(`ec.${x.id}.hrs`,v.hrs,60)}</td><td class="r">${ci(`ec.${x.id}.per`,v.per,64,'1')}</td><td class="r">${ci(`ec.${x.id}.pct`,v.pct,54,'0')} %</td></tr>`}).join('')}</tbody></table></div>
   <p class="hint">Leave a measure’s rate blank to leave it out of the maintenance days (seeding, rip rap…). Estimates already open keep any rate they changed themselves.</p></div>
   <div class="mfoot"><div>${back}</div><div class="r"><button class="btn" data-act="close">Close</button>${ed?`<button class="btn primary" data-mxa="co-save"${M.coDirty?'':' disabled'}>Save company rates</button>`:''}</div></div>`}
async function mxCoSave(extra){const c=extra||mxCoDraft();const v={classes:c.classes.map(k=>({id:k.id,name:String(k.name||'').trim()||'Class',rate:num(k.rate)||0,mile:num(k.mile)||0})),radius:num(c.radius)??20,mode:c.mode,count:c.count,storm:num(c.storm)??20,haul:c.haul,ec:c.ec};
  try{await run(sb.from('settings').upsert({key:'mob_rates',value:v}));await loadTable('settings');if(M&&M.kind==='mobec'){M.co=null;M.coDirty=false}toast('Company rates saved');renderModal();render()}
  catch(e){toast(/row-level|policy|permission/i.test(errMsg(e))?'Saving company rates needs update 78 in Supabase first.':errMsg(e))}}
function mxSet(obj,path,v){const p=path.split('.');let o=obj;for(let i=0;i<p.length-1;i++){o[p[i]]=o[p[i]]&&typeof o[p[i]]==='object'?o[p[i]]:{};o=o[p[i]]}o[p[p.length-1]]=v}
function mxDel(obj,path){const p=path.split('.');let o=obj;for(let i=0;i<p.length-1;i++){if(!o[p[i]])return;o=o[p[i]]}delete o[p[p.length-1]]}
const mxRedraw=()=>{renderModal();if(S.view==='estimate')render()};
/* events */
document.addEventListener('click',e=>{const t=e.target.closest('[data-mxa]');if(!t)return;const a=t.dataset.mxa,v=t.dataset.v;const d=S.est&&S.est.data;
  switch(a){
    case 'open':M={kind:'mobec',tab:v};showModal();break;
    case 'tab':if(v==='co'&&M.tab!=='co')M.prev=M.tab;M.tab=v;renderModal();break;
    case 'apply-mob':mobApply();break;
    case 'apply-ec':ecmApply();break;
    case 'remeasure':mobState(d).mi=null;mobMiles(true);break;
    case 'reset':{if(v.startsWith('ec.')){const k=v.slice(3);delete ecmState(d).rates[k]}else if(v.startsWith('rate.'))delete mobState(d).rates[v.slice(5)];else mxDel(mobState(d),v.replace(/^row\./,'rows.'));estTouch();mxRedraw();break}
    case 'rm':{const m=mobState(d);m.add=m.add.filter(x=>x.id!==v);delete m.rows['a:'+v];estTouch();mxRedraw();break}
    case 'tune':{const want=num($('#mx-tune')?.value);const R=estCalc(d);const C=ecmCalc(d,R);if(!(want>0)||!(C.days>0)){toast('Type the days you’d expect for this job first.');break}
      const f=want/(C.tot/C.hpd);const E=ecmState(d);C.rows.filter(r=>r.has).forEach(r=>{E.rates[r.key]={...(E.rates[r.key]||{}),hrs:Math.round(r.hrs*f*1000)/1000}});estTouch();mxRedraw();toast(`Rates scaled ×${fmtN(f,2)} — this job is now ${fmtN(ecmCalc(d,estCalc(d)).days,1)} days`);break}
    case 'ec-mode':{const [k,m]=v.split('|');const E=ecmState(d);E.rates[k]={...(E.rates[k]||{}),mode:m};M.ecOpen=k;estTouch();mxRedraw();
      // the row moves to the other group (Our crew ↔ At set rates): follow it, flash it, and put the cursor in its first box
      setTimeout(()=>{const ed=document.querySelector('#modal .ec-edit');const row=ed&&ed.previousElementSibling;if(ed)ed.scrollIntoView({block:'center',behavior:'smooth'});
        if(row){row.classList.add('ec-flash');setTimeout(()=>row.classList.remove('ec-flash'),1400)}
        const x=document.querySelector(m==='rate'?`#modal [data-mx="ec.${k}.rate"]`:`#modal [data-mx="ec.${k}.every"]`);if(x){x.focus({preventScroll:true});x.select&&x.select()}},30);break}
    case 'ec-edit':M.ecOpen=M.ecOpen===v||!v?null:v;renderModal();if(M.ecOpen)setTimeout(()=>{const x=document.querySelector('.ec-edit input,.ec-edit select');if(x){x.focus();x.select&&x.select()}},0);break;
    case 'ec-more':M.ecMore=!M.ecMore;renderModal();break;
    case 'ec-off':{const E=ecmState(d);E.off={...(E.off||{}),[v]:true};estTouch();mxRedraw();break}
    case 'ec-on':{const E=ecmState(d);E.off={...(E.off||{})};delete E.off[v];estTouch();mxRedraw();break}
    case 'ec-give':M.prev='ec';M.tab='co';renderModal();break;
    case 'ec-save':{const R=estCalc(d);const C=ecmCalc(d,R);const co=clone(mobCo());C.rows.filter(r=>!r.off&&(r.has||r.pct>0||r.mode==='rate')&&!String(r.key).startsWith('i:')).forEach(r=>{co.ec[r.key]={every:r.every,hrs:r.hrs,per:r.per,pct:r.pct||null,...(r.mode==='rate'?{mode:'rate',rate:r.rate,rper:r.rper}:{})}});
      if(!confirmArm(t))break;mxCoSave(co).then(()=>{const E=ecmState(d);C.rows.forEach(r=>{if(!String(r.key).startsWith('i:'))delete E.rates[r.key]});estTouch();mxRedraw()});break}
    case 'cls-add':{const c=mxCoDraft();c.classes.push({id:'c'+Date.now().toString(36),name:'New class',rate:0,mile:0});M.coDirty=true;renderModal();break}
    case 'cls-rm':{const c=mxCoDraft();const k=c.classes[+v];c.classes.splice(+v,1);Object.keys(c.haul).forEach(id=>{if(c.haul[id]===k.id)delete c.haul[id]});M.coDirty=true;renderModal();break}
    case 'haul-ok':{const c=mxCoDraft();cbList('equipment').forEach(x=>{if(!c.haul[x.id])c.haul[x.id]=mobGuess(x)});M.coDirty=true;renderModal();break}
    case 'co-save':mxCoSave();break}});
// two clicks to confirm (button text changes)
function confirmArm(t){if(t.dataset.armed){delete t.dataset.armed;return true}t.dataset.armed='1';const o=t.textContent;t.textContent='Click again — changes the defaults for everyone';setTimeout(()=>{if(t.isConnected){delete t.dataset.armed;t.textContent=o}},4000);return false}
document.addEventListener('change',e=>{const t=e.target;if(!M||M.kind!=='mobec')return;const d=S.est&&S.est.data;
  if(t.id==='mx-addsel'&&t.value){const m=mobState(d);m.add.push({id:newId(),cb:t.value});estTouch();mxRedraw();return}
  if(t.dataset.mxc){const c=mxCoDraft();const k=t.dataset.mxc;let v=t.value;if(/\.(rate|mile|every|hrs|per|pct)$|^(radius|storm)$/.test(k))v=String(v).trim()===''?null:num(String(v).replace(/[$,]/g,''));
    if(k.startsWith('cls.')){const [,i,f]=k.split('.');c.classes[+i][f]=v}else mxSet(c,k,v);M.coDirty=true;renderModal();return}
  if(!t.dataset.mx||!d)return;const k=t.dataset.mx;
  let v=t.type==='checkbox'?t.checked:t.value;if(t.type!=='checkbox'&&!/\.(cls|rper)$/.test(k))v=String(v).trim()===''?null:num(String(v).replace(/[$,]/g,''));
  if(k==='months'||k==='storm'){ecmState(d)[k]=v}else if(k.startsWith('ec.')){const [,key,f]=k.split('.');const E=ecmState(d);E.rates[key]={...(E.rates[key]||{}),[f]:v};if(v==null)delete E.rates[key][f]}
  else if(k==='mi'||k==='radius'){mobState(d)[k]=v}else if(k.startsWith('rate.')){const [,id,f]=k.split('.');const m=mobState(d);m.rates[id]={...(m.rates[id]||{}),[f]:v};if(v==null)delete m.rates[id][f]}
  else if(k.startsWith('row.')){const p=k.split('.');const f=p.pop();const key=p.slice(1).join('.');const m=mobState(d);m.rows[key]={...(m.rows[key]||{}),[f]:v};if(v==null)delete m.rows[key][f]}
  estTouch();mxRedraw()});
// Enter in a number box applies it
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||!M||M.kind!=='mobec')return;const t=e.target;if(t.id==='mx-tune'){e.preventDefault();document.querySelector('[data-mxa=tune]')?.click()}});
/* Settings → Bid settings section */
function mobSettingsHtml(){if(!mobOn())return '';const c=mobCo();const n=cbList('equipment').filter(x=>x.active!==false&&!c.haul[x.id]).length;
  return `<div class="sec set-wide"><div class="sec-h"><h2>Mobilization & erosion control maintenance</h2><span>Haul classes, the distance rule, and maintenance rates — every estimate starts from these</span></div>
    <div class="panel pad mx-setrow"><div>${c.classes.filter(k=>k.id!=='self').map(k=>`<span class="pill">${esc(k.name)} ${money(k.rate)} + $${fmtN(k.mile,2)}/mi</span>`).join(' ')} <span class="small dim">· standard within ${fmtN(c.radius,0)} mi${n?` · ${n} machine${n===1?'':'s'} still on a guessed class`:''}</span></div><button class="btn" data-mxa="open-co">Open company rates</button></div></div>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-mxa=open-co]');if(!t)return;M={kind:'mobec',tab:'co',coOnly:true};showModal()});
