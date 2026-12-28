/* "Show the math" for one bid item: every activity's hours, crew, each resource line, then indirects, markup,
   bond and how the unit price and price come out. Read-only; uses the same numbers the estimate does (estCalc). */
const EMC={labor:'Labor',equipment:'Equipment',material:'Material',sub:'Sub',trucking:'Trucking',other:'Other'};
function emModal(){const E=S.est;const d=E.data;const R=estCalc(d);const i=d.items.findIndex(x=>x.id===M.itemId);if(i<0)return mhead('Show the math','')+'<div class="mbody"><div class="empty">That bid item is gone.</div></div>';
  const it=d.items[i],x=R.items[i];const hpd=num(R.ctx.hpd)||10;const wk=R.ctx.sc&&R.ctx.sc.H?R.ctx.sc.H:hpd*(R.ctx.days||5);const u=it.unit||'unit';
  const n=(v,dp=2)=>fmtN(v,dp),m=v=>money2(v);const row=(what,math,res,cls)=>`<tr${cls?` class="${cls}"`:''}><td>${what}</td><td class="em-m">${math}</td><td class="r num">${res}</td></tr>`;
  const acts=(it.acts||[]).map((a,j)=>{const A=x.acts[j]||{};const q=A.q||0;const au=a.unit||u;const pv=num(a.prod)||0;const sh=A.sh||hpd;const rows=[];
    rows.push(row('Quantity',a.qty==null||a.qty===''?`the bid item’s quantity`:`typed on the activity`,`${n(q)} ${esc(au)}`));
    const hm={uph:`${n(q)} ${esc(au)} ÷ ${n(pv)} ${esc(au)}/hr`,hpu:`${n(pv)} hrs/${esc(au)} × ${n(q)} ${esc(au)}`,ups:`${n(q)} ÷ ${n(pv)} ${esc(au)}/shift × ${n(sh,1)} hrs/shift`,upd:`${n(q)} ÷ ${n(pv)} ${esc(au)}/day × ${n(hpd,1)} hrs/day`,upw:`${n(q)} ÷ ${n(pv)} ${esc(au)}/week × ${n(wk,1)} hrs/week`,
      hrs:`${n(pv)} crew hours, typed`,shifts:`${n(pv)} shifts × ${n(sh,1)} hrs/shift`,days:`${n(pv)} days × ${n(hpd,1)} hrs/day`,weeks:`${n(pv)} weeks × ${n(wk,1)} hrs/week`}[a.mode]||`${n(q)} ÷ ${n(pv)} per hr`;
    rows.push(row('Crew hours',pv||['hrs','shifts','days','weeks'].includes(a.mode)?hm:'no production rate → 0 hours',`${n(A.hrs||0)} hrs`));
    if(A.hrs)rows.push(row('Days',`${n(A.hrs)} hrs ÷ ${n(hpd,1)} hrs/day`,`${n(A.days||0,2)} days`));
    if(a.crew){const cr=a.crew;rows.push(row(`<b>Crew</b> · ${esc(cr.name||cr.desc||'')}`,'',''));
      if(num(cr.labor))rows.push(row('&nbsp;&nbsp;Crew labor',`${m(cr.labor)}/hr × ${n(A.hrs||0)} hrs`,m((num(cr.labor)||0)*(A.hrs||0))));
      if(num(cr.equip)||(cr.fuel||[]).length){const fa=(A.c.equipment||0)-(num(cr.equip)||0)*(A.hrs||0)-(A.res||[]).reduce((s,o,k)=>s+((a.res[k]||{}).kind==='equipment'?o.cost:0),0);
        rows.push(row('&nbsp;&nbsp;Crew equipment',`${m(cr.equip)}/hr × ${n(A.hrs||0)} hrs${Math.abs(fa)>0.005?` + fuel price change ${m(fa)}`:''}`,m((num(cr.equip)||0)*(A.hrs||0)+fa)))}
      if(num(cr.men))rows.push(row('&nbsp;&nbsp;Man-hours',`${n(cr.men,1)} men × ${n(A.hrs||0)} hrs`,`${n((num(cr.men)||0)*(A.hrs||0),1)} MH`))}
    (a.res||[]).forEach((r,k)=>{const o=(A.res||[])[k]||{qty:0,cost:0,tax:0};const f=num(r.factor)||0;const w=num(r.waste)||0;const tp=lineTp(r);const pr=num(r.price)||0;const adj=o.qty?o.cost/o.qty-pr:0;
      const base=r.basis==='unit'?`${n(f,4)} × ${n(q)} ${esc(au)}`:r.basis==='hour'?`${n(f,4)} × ${n(A.hrs||0)} hrs${tp!==1?` × ${n(tp,2)}`:''}`:`${n(f,4)} (lump)`;
      rows.push(row(`<span class="em-k ${r.kind}">${EMC[r.kind]||r.kind}</span> ${esc(r.desc||r.code||'')}`,`(${base})${w?` × (1 + ${n(w,1)}% waste)`:''} = ${n(o.qty,2)} ${esc(r.unit||'')} × ${m(pr)}${Math.abs(adj)>0.00005?` ${adj>0?'+':'−'} ${m(Math.abs(adj))} fuel`:''}`,m(o.cost)));
      if(o.tax)rows.push(row('&nbsp;&nbsp;Sales tax',`${m(o.cost)} × ${n(num(R.ctx.tax)||0,2)}%`,m(o.tax)))});
    if(A.ot)rows.push(row('Overtime premium','from the work schedule (Schedule & indirects)',m(A.ot)));
    return `<div class="em-act"><h3>${esc(a.code||'')} ${esc(a.desc||'Activity')}<span class="num">${m(A.total||0)}</span></h3><table class="em-t"><tbody>${rows.join('')}</tbody><tfoot>${row('Activity cost','',m(A.total||0),'em-tot')}</tfoot></table></div>`}).join('');
  const C=x.c||{};const kinds=Object.keys(EMC).filter(k=>C[k]);const pre=x.total+x.ind+x.mk;const calc=pre+x.bond+x.adj;
  const roll=[row('Direct cost',kinds.map(k=>`${EMC[k]} ${m(C[k])}`).join(' + ')+(C.tax?` + tax ${m(C.tax)}`:''),m(x.total)),
    row('Indirects (its share)',it.alt?'alternates don’t carry indirects':`spread by ${esc({cost:'cost',lump:'one lump sum line',select:'selected items',sub:'subs only',split:'self-perform / sub split'}[d.markup&&d.markup.spreadInd]||(IND_WHO[d.markup&&d.markup.spreadInd]?IND_WHO[d.markup.spreadInd]:'cost'))}`,m(x.ind)),
    row('Markup',`${n(x.total+x.ind?x.mk/(x.total+x.ind)*100:0,1)}% on cost + indirects (overhead & profit rates on Markup & totals)`,m(x.mk)),
    x.bond?row('Bond',`${m(pre)} × bond rate`,m(x.bond)):'',x.adj?row('Manual adjustment','Markup & totals',m(x.adj)):'',
    row('Calculated price','',m(calc),'em-sub'),
    x.q?row('Unit price',x.ov?`typed override (calculated would be ${m(x.calcUnit)})`:`${m(calc)} ÷ ${n(x.q)} ${esc(u)}, rounded to the cent`,`${m(x.unitPrice)} / ${esc(u)}`):'',
    row('<b>Bid price</b>',x.q?`${m(x.unitPrice)} × ${n(x.q)} ${esc(u)}, rounded to the cent`:'no quantity — price is the calculated amount',`<b>${m(x.price)}</b>`,'em-tot')].join('');
  return mhead(`Show the math — ${it.code?it.code+' ':''}${it.desc||'Bid item'}`,`${n(x.q)} ${esc(u)} · ${hpd} hr days${it.alt?' · alternate':''}`)+`<div class="mbody emx">
    <div class="em-sum"><div><span>Cost</span><b>${m(x.total)}</b></div><div><span>Unit cost</span><b>${x.q?m(x.total/x.q):'—'}</b></div><div><span>Unit price</span><b>${x.q?m(x.unitPrice):'—'}</b></div><div class="hi"><span>Bid price</span><b>${m(x.price)}</b></div><div><span>Man-hours</span><b>${n(x.mh||0,1)}</b></div></div>
    ${acts||'<div class="empty">No activities on this bid item.</div>'}
    <div class="em-act em-roll"><h3>From cost to price</h3><table class="em-t"><tbody>${roll}</tbody></table></div></div>
    <div class="mfoot"><div class="small dim">Same numbers the estimate uses. Change them on the Build tab.</div><div class="r"><button class="btn" data-act="close">Close</button></div></div>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-act=eo-math]');if(!t||!S.est)return;e.stopPropagation();const d=S.est.data;let id=t.dataset.id;
  if(t.dataset.t==='act'){const f=estFind(d,'act',id);if(f)id=f.it.id}S.est.ctx=null;M={kind:'estmath',itemId:id};showModal()},true);
