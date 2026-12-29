/* Crews come in as lines: picking a crew adds each person and machine as its own resource line (qty, rate, days all editable).
   Edits stay on that activity in this estimate; the crew in the codebook isn't touched. Developers first. */
function crewBringOn(){return isDev()}
function crewBring(a,x){const prev=a.crewFrom;a.crew=null;
  if(prev){const n0=a.res.length;a.res=a.res.filter(r=>!(r.crewOf&&r.crewOf===prev.name&&!r.crewEdited));const gone=n0-a.res.length;if(gone&&(!x||x.id!==prev.id))toast(`Took out ${gone} line${gone===1?'':'s'} from ${prev.name}`)}
  if(!x){a.crewFrom=null;return}
  const C=cbCrew(x);const add=C.lines.map(l=>{const r=resFromCb(l.it);r.factor=l.q;r.price=+(+l.c||0).toFixed(4);r.crewOf=x.description;return r});
  a.res=[...add,...a.res];a.crewFrom={id:x.id,code:x.code||'',name:x.description};
  const m=crewProdTo(a,x);toast(`Brought in ${add.length} line${add.length===1?'':'s'} from ${x.description}${C.missing?` (${C.missing} missing from the codebook)`:''}${m?'. '+m:''}`)}
// older activities that still carry a crew row
document.addEventListener('click',e=>{const t=e.target.closest('[data-crewbring]');if(!t)return;const ec=EC();const a=epGet(ec.root,t.dataset.crewbring);if(!a||!a.crew)return;const x=cbById(a.crew.id);
  if(!x){toast('That crew isn’t in the codebook any more, so its lines can’t be brought in.');return}const keep=num(a.prod);crewBring(a,x);if(keep)a.prod=keep;ec.redraw()});
// once you change a crew line it's yours: switching crews later won't remove it
document.addEventListener('input',e=>{const t=e.target;const p=t.dataset&&(t.dataset.ep||t.dataset.resdays||t.dataset.restq);if(!p||!/\.res\.\d+/.test(p)||!S.est)return;try{const rp=p.match(/^(.*\.res\.\d+)/)[1];const r=epGet(EC().root,rp);if(r&&r.crewOf)r.crewEdited=1}catch(er){}},true);
