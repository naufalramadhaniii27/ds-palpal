import {lateGet,mgNotice,mgSet,syBaseGet,syBaseSet,syMerge,rEnsure,rGet,rSave} from "./00a-reg-late-ports.js";import {CKEY,FROZEN,KEY,lsGet,saveNow} from "./04-logic-storage.js";
import {ask,esc,toast} from "./05-logic-helpers.js";

import {fixCid,hashS,newId} from "./15c-logic-file-state-compress.js";import {homeCards,rLoad,rSnap} from "./15-logic-roster-backup-files-snapshots.js";
import {env} from "./00-env.js";
/* T8 stage 3: cloud backup and sync of characters (Cloudflare Pages Functions /api + D1).
   Off unless /api answers (local files, tests and other hosts keep working as before). Data stays on the device first, the server holds a copy.
   No popups for routine events: one small cloud button shows the state, its text appears when tapped.
   Unit of sync = one roster entry (name, sub, B, C, S and the rest), the open character taken live. Hash of that text decides what changed.
   Conflict (both sides changed): this device wins, the server keeps the other copy as a version ("other-device"). Nothing is lost.
   Deleted here: the server moves it to a 30-day recycle bin. Deleted elsewhere and unchanged here: removed here too (not the open one).
   Stage 4: an uploaded portrait travels on its own (PUT pic/:id). The character text carries "cloud:<hash>" in its place, so a small edit does not send the picture again.
   Settings in PF_KEYS follow the person to every device, newest wins. */
export var SYKEY="cs-sync-v1", SY={on:false, st:"off", busy:false, mode:"normal", last:0, pull:0, push:0, first:true, me:null, err:""};
function syLog(m){ let a=SY.log; if(!a){ try{ a=JSON.parse(sessionStorage.getItem("cs-sync-log")||"[]"); }catch(e){ a=[]; } SY.log=a; } a.push(new Date().toISOString().slice(14,23)+" "+m); if(a.length>40) a.shift(); try{ sessionStorage.setItem("cs-sync-log",JSON.stringify(a)); }catch(e){} }
function syGet(){ try{ const o=JSON.parse(__store.getItem(SYKEY)||"null"); return o&&typeof o==="object"&&o.c?o:{c:{}}; }catch(e){ return {c:{}}; } }
function sySet(o){ try{ __store.setItem(SYKEY,JSON.stringify(o)); }catch(e){} }
export function syText(e){ const k=Object.keys(e).filter((x) =>{ return x!=="t"; }).sort(), o={}; k.forEach((x) =>{ o[x]=e[x]; }); return JSON.stringify(o); }
/* every real character on this device as {id:{text,h,name,sub}}. The open one is read live, without saving */
function syLocal(){
 const {r, out}=syLocalStep1(); if(!r||!r.chars) return out;
  Object.keys(r.chars).forEach((id) => syLocalFn1(r, out, id));
  return out; }
function syLocalFn1(r, out, id){ let e=r.chars[id]; if(!e||e.ph) return;
 const _syLocalFn1Step1=syLocalFn1Step1(e, id, r);
 const {sum}=_syLocalFn1Step1;
 let {pic, ph}=_syLocalFn1Step1;
 e=_syLocalFn1Step1.e;
    syLocalFn1Step2(e, out, id, pic, ph, sum); }
function syLocalFn1Step1(e, id, r){
e=Object.assign({},e);
    /* the open character is read from its stored slots, not from memory: right after a switch the memory still holds the previous one */
    if(id===r.active&&!FROZEN){ try{ const c2=lsGet(CKEY), s2=lsGet(KEY), cc=JSON.parse(c2||"null"); if(cc){ e.name=cc.name||e.name; e.sub=(cc.species||"")+" "+(cc.clsLabel||((cc.cls||"")+" "+(cc.level||1))); } e.B=lsGet(lateGet("BKEY")); e.C=c2; e.S=s2; }catch(x){} }
    let pic="", ph="", sum={};
    try{ const so=JSON.parse(e.S||"null"); if(so&&typeof so.portrait==="string"){ if(/^data:image\//.test(so.portrait)){ pic=so.portrait; ph=hashS(pic); so.portrait="cloud:"+ph; e.S=JSON.stringify(so); sum.ph=ph; } else if(so.portrait) sum.por=so.portrait.slice(0,120); } }catch(x){}
  return /** @type {any} */ ({pic, ph, sum, e});
}
function syLocalFn1Step2(e, out, id, pic, ph, sum){
    try{ const c3=JSON.parse(e.C||"null")||{}; sum.lv=+c3.level||1; sum.cls=String(c3.clsLabel||((c3.cls||"")+" "+(c3.level||1))).slice(0,80); sum.sp=String(c3.species||"").split(" (")[0].slice(0,40); }catch(x){}
    const t=syText(e); out[id]={text:t,h:hashS(t),name:e.name||"",sub:e.sub||"",pic:pic,ph:ph,sum:JSON.stringify(sum)};
}
function syLocalStep1(){
const r=rGet(), out={};
  return /** @type {any} */ ({r, out});
}
export function syApi(path,opt){ opt=opt||{}; opt.credentials="same-origin"; opt.cache="no-store"; opt.redirect="manual";
  return fetch("/api/"+path,opt).then((res) =>{ if(res.type==="opaqueredirect"||res.status===0) throw {signin:1};
    const ct=res.headers.get("content-type")||""; if(ct.indexOf("application/json")<0) throw {noapi:1};
    return res.json().then((j) =>{ if(!res.ok){ j=j||{}; j._st=res.status; throw j; } return j; }); }); }
function syState(st){ if(SY.st===st) return; SY.st=st; syIcon(); }
function syPut(id,L,base,force){ syLog("put "+id+" base "+base+(force?" force":"")); return syApi("chars/"+encodeURIComponent(id)+"?base="+(base||0)+"&t="+Date.now()+(force?"&force=1":""),
  {method:"PUT",headers:{"content-type":"text/plain;charset=UTF-8","x-name":encodeURIComponent(L.name.slice(0,80)),"x-sub":encodeURIComponent(L.sub.slice(0,120)),"x-sum":encodeURIComponent(L.sum||"")},body:L.text}); }
/* a portrait is sent after its character, only when it changed */
function syPic(id,L,sy){ sy.p=sy.p||{}; if(!L.ph||sy.p[id]===L.ph||L.pic.length>600000) return Promise.resolve();
  return syApi("pic/"+encodeURIComponent(id)+"?h="+L.ph,{method:"PUT",headers:{"content-type":"text/plain;charset=UTF-8"},body:L.pic}).then(() =>{ sy.p[id]=L.ph; }); }
/* puts the picture back in place of "cloud:<hash>". Without an answer the reference stays, so nothing is sent back without it */
export function syPicIn(owner,id,text){ const m=/"portrait\\?":\\?"cloud:([a-z0-9]+)/.exec(text); if(!m) return Promise.resolve(text);
  return syApi("pic/"+owner+"/"+encodeURIComponent(id)).then((p) =>{ try{ const e=JSON.parse(text), so=JSON.parse(e.S); if(so.portrait==="cloud:"+p.h||/^cloud:/.test(so.portrait)){ so.portrait=p.data; e.S=JSON.stringify(so); } return JSON.stringify(e); }catch(x){ return text; } },() =>{ return text; }); }
/* writes a server copy into the roster. Returns "reload" when the open character changed */
function syTake(id,text,r){ let e; try{ e=JSON.parse(text); }catch(x){ return ""; } if(!e||typeof e!=="object") return ""; e.t=Date.now();
  if(e.B!=null) e.B=fixCid(e.B,id); r.chars[id]=e; return id===r.active?"reload":"ok"; }
function syRun(why){
  if(SY.on&&SY.busy&&why!=="tick"){ SY.again=why; return; }
  if(!SY.on||SY.busy||FROZEN) return; if(!navigator.onLine){ syState("offline"); return; }
  const {sy, L, now, dirty, gap, needPull}=syRunStep1(why);
  if(SY.mode==="pause"||(!needPull&&(!dirty||now-SY.push<gap))){ SY.busy=false; if(!dirty&&SY.st!=="wait") syState("ok"); return; }
  syRunStep2();
  syApi("chars").then((list) => syRunFn1(L, sy, why, list)).then((x) =>{ if(x==="stop") return "stop"; return needPull?pfRun():null; }).then((x) =>{ if(x==="stop") return; SY.first=false; SY.busy=false; SY.err=""; SY.last=Date.now(); const q=syGet(); q.ok=SY.last; sySet(q); syState(SY.mode==="pause"?"wait":"ok"); syBanners(); mgNotice(); syAgain(); },
  (e) => syRunFn2(e));
}
function syRunFn1(L, sy, why, list){
 const {srv}=syRunFn1Step1(list);
    const {r}=syRunFn1Step2(); const cx={hadNone:!Object.keys(L).length, jobs:[], changedR:false, reload:false};
    Object.keys(srv).forEach((id) => syRunFn1One(id, srv, sy, L, r, why, cx));
    return Promise.all(cx.jobs).then(() => syRunFn1Done(cx, r, sy, srv));
  }
function syRunFn1One(id, srv, sy, L, r, why, cx){ const s=srv[id], k=sy.c[id], l=L[id];
      if(s.deleted){ if(syRunFn1Part1(k, s, l, id, r)){ delete r.chars[id]; cx.changedR=true; delete sy.c[id]; } else if(k&&!l) delete sy.c[id]; return; }
      if(k&&s.rev===k.rev) return; syRunFn1Part2(id, k, s, l);
      if(syRunFn1Part3(l, k)){ /* both changed. T11 N12: with the last synced copy at hand, combine part by part (git-style three-way). Without it, or for the
           open character while it is in use, the push below with force keeps this device and the server keeps the other copy as a version */
        const bt=syBaseGet(id); if(syRunFn1Part4(bt, k, id, r, why)) return;
        cx.jobs.push(syApi("chars/"+encodeURIComponent(id)).then((full) => syRunFn1OneFn1(bt, l, id, r, cx, sy, full)));
        return; }
      if(syRunFn1Part6(id, r, l, why)) return; /* the open character is replaced only when the app starts or comes back to the screen */
      cx.jobs.push(syApi("chars/"+encodeURIComponent(id)).then((full) => syRunFn1OneFn2(l, sy, k, id, r, cx, full)));
}
function syRunFn1OneFn1(bt, l, id, r, cx, sy, full){ const m=syMerge(bt,l.text,full.data); if(!m){ syLog("merge skip "+id); return; }
          syLog("merge "+id+" parts "+m.parts.length); const mt=m.text;
          /* the picture: this device's own data when its reference won, the cloud picture otherwise */
          let own=null; try{ const me=JSON.parse(mt), mso=JSON.parse(me.S||"null"); if(syRunFn1Part5(l, mso)){ mso.portrait=l.pic; me.S=JSON.stringify(mso); own=JSON.stringify(me); } }catch(x){}
          const pin=own?Promise.resolve(own):syPicIn(SY.me.id,id,mt);
          return pin.then((text) =>{ const res=syTake(id,text,r); if(!res) return; cx.changedR=true; if(res==="reload") cx.reload=true; syBaseSet(id,full.data);
            /* parts that differ: push with force afterwards, so the server keeps the cloud copy as a version too */
            sy.c[id]=m.parts.length?{rev:full.rev,h:hashS(full.data),force:1}:{rev:full.rev,h:hashS(full.data)};
            if(m.parts.length){ let nm=""; try{ nm=JSON.parse(text).name||""; }catch(x){} mgSet(id,{t:Date.now(),name:nm,parts:m.parts.map((q) =>{ return {p:q.p,r:q.r}; })}); } }); }
function syRunFn1OneFn2(l, sy, k, id, r, cx, full){ const h=hashS(full.data);
        if(l&&l.h===h){ sy.c[id]={rev:full.rev,h:h}; syBaseSet(id,full.data); return; }
        if(l&&!k){ sy.c[id]={rev:full.rev,h:"remote:"+h}; return; } /* same id, different content, never synced here: push wins below with force */
        return syPicIn(SY.me.id,id,full.data).then((text) =>{ const ph=/"portrait\\?":\\?"cloud:([a-z0-9]+)/.exec(full.data);
          const res=syTake(id,text,r); if(!res) return; cx.changedR=true; if(res==="reload") cx.reload=true; sy.c[id]={rev:full.rev,h:h,fresh:1}; syBaseSet(id,full.data); if(ph&&text!==full.data){ sy.p=sy.p||{}; sy.p[id]=ph[1]; } }); }
function syRunFn1Done(cx, r, sy, srv){
      if(cx.changedR){ env.__publicFresh=0; /* the builder must not blank the sheet of a character that just came from the cloud */ if(syRunFn1Part7(r)){ const ids=Object.keys(r.chars).filter((x) =>{ return !r.chars[x].ph; }); r.active=ids[0]||r.active; cx.reload=!!ids.length; }
        if(!rSave(r)) throw {local:1}; }
      sySet(sy);
      /* the open character changes: stop here. The live sheet in memory is the old one, so nothing may be sent until the page has reloaded */
      if(cx.reload&&r.active){ SY.on=false; SY.busy=false; rLoad(rGet(),r.active,false); return "stop"; }
      if(cx.changedR&&typeof homeCards==="function"){ const g=document.getElementById("hgrid"); if(g) g.innerHTML=homeCards(true); }
      /* push: changed here, new here, deleted here */
      const L2=syLocal(), pushes=[];
      syRunFn1Part8(L2, sy, srv, pushes);
      syRunFn1Part9(L2, sy, pushes);
      syRunFn1Part10(sy, L2, srv, pushes);
      SY.push=Date.now();
      return pushes.reduce((p,f) =>{ return p.then(f); },Promise.resolve()).then(() =>{ sySet(sy); });
}
function syRunFn1Part1(k, s, l, id, r){ return (k&&s.rev>k.rev&&l&&l.h===k.h&&id!==r.active); }
function syRunFn1Part2(id, k, s, l){ return (syLog("newer "+id+" "+(k&&k.rev)+">"+s.rev+" local "+(l?(k&&l.h===k.h?"same":"changed"):"none"))); }
function syRunFn1Part3(l, k){ return (l&&k&&l.h!==k.h); }
function syRunFn1Part4(bt, k, id, r, why){ return (!bt||hashS(bt)!==k.h||(id===r.active&&!(SY.first||document.hidden||why==="show"))); }
function syRunFn1Part5(l, mso){ return (l.ph&&mso&&mso.portrait==="cloud:"+l.ph); }
function syRunFn1Part6(id, r, l, why){ return (id===r.active&&l&&!(SY.first||document.hidden||why==="show")); }
function syRunFn1Part7(r){ return (!r.active||!r.chars[r.active]||r.chars[r.active].ph); }
function syRunFn1Part8(L2, sy, srv, pushes){ return (Object.keys(L2).forEach((id) =>{ const k=sy.c[id], s=srv[id], l=L2[id]; if(k&&k.h===l.h&&s&&!s.deleted) return;
        const force=!!(s&&(!k||k.force||s.rev!==k.rev||/^remote:/.test(k.h))); pushes.push(() =>{ return syPut(id,l,k?k.rev:(s?s.rev:0),force).then((o) =>{ sy.c[id]={rev:o.rev,h:l.h}; syBaseSet(id,l.text); return syPic(id,l,sy); }); }); })); }
function syRunFn1Part9(L2, sy, pushes){ return (Object.keys(L2).forEach((id) =>{ const k=sy.c[id], l=L2[id]; if(k&&k.h===l.h&&l.ph&&(sy.p||{})[id]!==l.ph) pushes.push(() =>{ return syPic(id,l,sy); }); })); }
function syRunFn1Part10(sy, L2, srv, pushes){ return (Object.keys(sy.c).forEach((id) =>{ if(L2[id]) return; const s=srv[id]; if(!s||s.deleted){ delete sy.c[id]; return; }
        pushes.push(() =>{ return syApi("chars/"+encodeURIComponent(id),{method:"DELETE"}).then(() =>{ delete sy.c[id]; syBaseSet(id,null); mgSet(id,null); }); }); })); }
function syRunFn1Step1(list){
SY.pull=Date.now(); SY.mode=list.mode||"normal"; const srv={}; (list.chars||[]).forEach((c) =>{ srv[c.id]=c; });
  return /** @type {any} */ ({srv});
}
function syRunFn1Step2(){
    const r=rGet()||{active:null,chars:{}}; r.chars=r.chars||{};
  return /** @type {any} */ ({r});
}
function syRunFn2(e){ SY.busy=false; SY.first=false; e=e||{}; syLog("error "+JSON.stringify(e).slice(0,120));
    if(e.noapi||e._st===404){ SY.on=false; syState("off"); return; }
    if(e._st===409){ SY.pull=0; SY.again=SY.again||"show"; syAgain(); return; } /* the cloud moved on between reading and writing: read again */
    if(e.error==="quota"){ SY.mode="pause"; syState("wait"); return; }
    if(e.error==="full"||e.error==="too-many"||e.error==="too-big"){ SY.err=e.error; syState("full"); return; }
    if(e.signin){ syState("signin"); return; }
    syState("offline"); syBanners(); syAgain(); }
function syRunStep1(why){
  SY.busy=true; const sy=syGet(), L=syLocal(), now=Date.now(); syLog("run "+why);
  /* a copy taken from the cloud is stored again by the app as it loads (version stamps, derived values). That first local form counts as the synced one */
  Object.keys(sy.c).forEach((id) =>{ const k=sy.c[id]; if(k.fresh&&L[id]&&SY.first){ k.h=L[id].h; delete k.fresh; syBaseSet(id,L[id].text); } }); sySet(sy);
  const dirty=Object.keys(L).some((id) =>{ return !sy.c[id]||sy.c[id].h!==L[id].h; })||Object.keys(sy.c).some((id) =>{ return !L[id]; });
  const gap=SY.mode==="save"?60000:10000, needPull=why==="start"||why==="show"||now-SY.pull>300000;
  return /** @type {any} */ ({sy, L, now, dirty, gap, needPull});
}
function syRunStep2(){
  syState("busy");
}
/* settings that follow the person: only these keys, newest wins */
const PF_KEYS=["mi-fx","mi-bz","mi-snd","mi-clsart","cs-ui-remind","cs-learn-v1"];/* T11: Learn progress and language */
function pfLocal(){ const o={}; PF_KEYS.forEach((k) =>{ const v=lsGet(k); if(v!=null) o[k]=v; }); return JSON.stringify(o); }
function pfRun(){ const sy=syGet(), pf=sy.pf||{}, t=pfLocal(), h=hashS(t), here=h!==pf.h;
  const me=SY.me||{}; if(!(me.prefsT>(pf.t||0))||(here&&pf.h)){ if(!here) return null; const at=Date.now(); return syApi("prefs?t="+at,{method:"PUT",headers:{"content-type":"text/plain;charset=UTF-8"},body:t}).then(() =>{ const q=syGet(); q.pf={h:h,t:at}; sySet(q); me.prefsT=at; }); }
  return syApi("prefs").then((j) =>{ let o={}; try{ o=JSON.parse(j.data||"{}")||{}; }catch(x){} PF_KEYS.forEach((k) =>{ if(o[k]!=null&&lsGet(k)!==o[k]) try{ __store.setItem(k,String(o[k])); }catch(x){} });
    const q=syGet(); q.pf={h:hashS(pfLocal()),t:j.t||0}; sySet(q); }); }
/* banners only for a real risk of loss, each at most once a day, closable */
function syBanners(){ const sy=syGet(), day=new Date().toISOString().slice(0,10), L=syLocal(), dirty=Object.keys(L).some((id) =>{ return !sy.c[id]||sy.c[id].h!==L[id].h; });
  if(dirty&&sy.ok&&Date.now()-sy.ok>3*864e5&&sy.banOld!==day) syBan("old","Changes on this device have not been backed up for more than 3 days. Go online with the app open to back them up.");
  const me=SY.me||{}, lim=(me.limits||{}).bytes||0; if(lim&&me.bytes>=lim*.9&&sy.banFull!==day) syBan("full","Your cloud space is "+Math.round(me.bytes/lim*100)+"% full. Delete characters you no longer need, or new changes will stay only on this device."); }
function syBan(k,msg){ if(document.getElementById("syBan")) return; const b=document.createElement("div"); b.id="syBan"; b.className="sy-ban"; b.setAttribute("role","status");
  b.innerHTML='<span>'+esc(msg)+'</span><button type="button" aria-label="Close">\u00d7</button>'; document.body.appendChild(b);
  b.querySelector("button").onclick=function(){ b.remove(); const q=syGet(); q[k==="old"?"banOld":"banFull"]=new Date().toISOString().slice(0,10); sySet(q); }; }
function syAgain(){ const w=SY.again; if(w){ SY.again=""; setTimeout(() =>{ syRun(w); },0); } }
const SY_ICO={ok:'<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z"/><path d="m9.5 13.5 2 2 3.5-3.5"/>',
  busy:'<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z"/><path d="M12 11v4m0-4-1.6 1.6M12 11l1.6 1.6"/>',
  offline:'<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z"/><path d="M4 4l16 16"/>',
  wait:'<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.1 4.5 4.5 0 0 0 7 18z"/><path d="M12 11.5V14l1.5 1"/>'};
SY_ICO.signin=SY_ICO.offline; SY_ICO.full=SY_ICO.wait;
function syMsg(){ return {ok:SY.last?"Saved and backed up.":"Saved on this device.",busy:"Backing up…",offline:"Saved on this device. Backup resumes when online.",
  signin:"Saved on this device. Open the app again to sign in, then backup resumes.",wait:"Saved on this device. Backup resumes at 07:00.",
  full:"Saved on this device. Your cloud space is full, so new changes are not backed up. Delete characters you no longer need."}[SY.st]||""; }
function syBtn(){ const b=document.createElement("button"); b.type="button"; b.className="bb ic press sy-b"; b.setAttribute("data-sync","1"); return b; }
export function syIcon(){ const on=SY.on&&SY.st!=="off";
  [["#moreBtn",0],[".hhead h1",1]].forEach((p) =>{ const a=document.querySelector(p[0]); if(!a) return; let host=a.parentNode, b=host.querySelector(":scope > .sy-b");
    if(!on){ if(b) b.remove(); return; } if(!b){ b=syBtn(); if(p[1]) a.insertAdjacentElement("afterend",b); else host.insertBefore(b,a); }
    if(b.getAttribute("data-st")===SY.st&&b.firstChild) return; b.setAttribute("data-st",SY.st); b.setAttribute("aria-label","Cloud backup: "+syMsg());
    b.classList.toggle("sy-in",SY.st==="signin"); if(SY.st==="signin") b.setAttribute("aria-label","Sign in again: backup is paused");
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(SY_ICO[SY.st]||SY_ICO.ok)+'</svg>'+(SY.st==="signin"?'<span class="sy-int">Sign in</span>':""); });
  syLoShow(); }
/* Log out shows on the hosted app even when the cloud check failed (an expired Access login is the time it is needed most). Local copies (http, file) have no login */
function syLoShow(){ const lo=document.getElementById("logoutBtn"); if(lo) lo.hidden=!(SY.me||location.protocol==="https:"); }
/* cloud dialog: state, characters in the cloud, recycle bin, versions. Restoring always makes a new character, nothing is overwritten */
function syOpen(){
 const {w, list, vers}=syOpenStep1();
  syOpenStep2(w, list, vers); }
function syOpenStep1(){
const old=document.getElementById("bkp"); if(old) old.remove(); const w=document.createElement("div"); w.id="bkp"; w.className="bkp sy-dlg"; w.setAttribute("role","dialog"); w.setAttribute("aria-modal","true"); w.setAttribute("aria-labelledby","bkpT");
  w.innerHTML='<div class="bkpb"><div class="bkph"><b id="bkpT">Cloud backup</b><button type="button" class="bkpx" data-syx="1" aria-label="Close">×</button></div><p class="sy-st">'+esc(syMsg())+'</p><div class="sy-list"><p class="sy-note">Loading…</p></div></div>';
  document.body.appendChild(w); const box=w.querySelector(".sy-list");
  function when(t){ try{ return new Date(t).toLocaleString(undefined,{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}); }catch(e){ return ""; } }
  function list(){ syApi("chars").then((j) =>{ const a=(j.chars||[]).filter((c) =>{ return !c.deleted; }), d=(j.chars||[]).filter((c) =>{ return c.deleted; });
      box.innerHTML=(a.length?'<b class="sy-h">In the cloud</b>'+a.map((c) =>{ return '<div class="sy-row"><span><b>'+esc(c.name||"Unnamed")+'</b><small>'+esc(c.sub||"")+' · '+esc(when(c.t))+'</small></span><button type="button" class="btn press" data-syv="'+esc(c.id)+'">Versions</button></div>'; }).join(""):'<p class="sy-note">No characters in the cloud yet.</p>')+
        (d.length?'<b class="sy-h">Recently deleted (kept 30 days)</b>'+d.map((c) =>{ return '<div class="sy-row"><span><b>'+esc(c.name||"Unnamed")+'</b><small>Deleted '+esc(when(c.deleted))+'</small></span><button type="button" class="btn press" data-syr="'+esc(c.id)+'">Restore</button></div>'; }).join(""):""); },
    () =>{ box.innerHTML='<p class="sy-note">The cloud cannot be reached now. Everything is still saved on this device.</p>'; }); }
  function vers(id){ box.innerHTML='<p class="sy-note">Loading…</p>'; syApi("chars/"+encodeURIComponent(id)+"/versions").then((j) =>{ const v=j.versions||[];
      box.innerHTML='<button type="button" class="btn press" data-syb="1">← All characters</button>'+(v.length?'<b class="sy-h">Earlier versions</b>'+v.map((x) =>{ return '<div class="sy-row"><span><b>'+esc(x.name||"Unnamed")+'</b><small>'+esc(when(x.t))+(x.why==="other-device"?" · from another device":"")+'</small></span><button type="button" class="btn press" data-syc="'+esc(id)+'" data-rev="'+x.rev+'">Restore as copy</button></div>'; }).join(""):'<p class="sy-note">No earlier versions yet. A version is kept at most once an hour while you edit.</p>'); },
    () =>{ box.innerHTML='<p class="sy-note">The cloud cannot be reached now.</p>'; }); }
  return /** @type {any} */ ({w, list, vers});
}
function syOpenStep2(w, list, vers){
  function copy(text,label){ let e; try{ e=JSON.parse(text); }catch(x){ toast("This copy could not be read."); return; } const r=rSnap(rEnsure()), nid=newId(r);
    e.B=fixCid(e.B==null?null:e.B,nid); e.name=(e.name||"Character")+(label?" ("+label+")":""); try{ const cc=JSON.parse(e.C); cc.name=e.name; e.C=JSON.stringify(cc); }catch(x){}
    e.created=Date.now(); e.t=Date.now(); delete e.ph; r.chars[nid]=e; if(!rSave(r)) return; w.remove(); toast("Restored as a new character: "+e.name+"."); const g=document.getElementById("hgrid"); if(g&&typeof homeCards==="function") g.innerHTML=homeCards(true); }
  w.addEventListener("click",(e) =>{ const t=e.target;
    if(t===w||t.closest("[data-syx]")){ w.remove(); return; }
    const b=t.closest("[data-syv],[data-syr],[data-syc],[data-syb]"); if(!b) return;
    if(b.hasAttribute("data-syb")){ list(); return; }
    if(b.hasAttribute("data-syv")){ vers(b.getAttribute("data-syv")); return; }
    if(b.hasAttribute("data-syr")){ syApi("chars/"+encodeURIComponent(b.getAttribute("data-syr"))).then((c) =>{ return syPicIn(SY.me.id,c.id,c.data).then((t) =>{ copy(t,""); }); },() =>{ toast("The cloud cannot be reached now."); }); return; }
    if(b.hasAttribute("data-syc")){ const cid=b.getAttribute("data-syc"); syApi("chars/"+encodeURIComponent(cid)+"/versions/"+b.getAttribute("data-rev")).then((v) =>{ return syPicIn(SY.me.id,cid,v.data).then((t) =>{ copy(t,"restored"); }); },() =>{ toast("The cloud cannot be reached now."); }); } });
  list();
}
document.addEventListener("click",(e) =>{ const b=e.target.closest&&e.target.closest("[data-sync]"); if(!b) return; e.preventDefault(); if(SY.st==="signin"){ syLeave(() =>{ location.reload(); }); return; } toast(syMsg()); syOpen(); });
/* characters whose newest local text the cloud does not hold yet */
function syUnsynced(){ const sy=syGet(), L=syLocal(); return Object.keys(L).filter((id) =>{ const k=sy.c[id]; return !k||k.h!==L[id].h; }).length; }
/* saves to the device (IndexedDB) before the page goes away */
function syLeave(go){ try{ saveNow(); }catch(x){} Promise.resolve(__store.flush?__store.flush():0).catch(() =>{}).then(go); }
/* Refresh: take a waiting build at once, else just reload; the next page says so */
function syRefresh(){ const reg=env.__pwaReg; syLeave(() =>{ try{ sessionStorage.setItem("cs-upd","1"); sessionStorage.setItem("cs-skip","1"); }catch(x){}
    const done=function(){ location.reload(); }; if(!reg){ done(); return; }
    reg.update().catch(() =>{}).then(() =>{ const w=reg.waiting||reg.installing; if(!w){ done(); return; }
      navigator.serviceWorker.addEventListener("controllerchange",done,{once:true}); w.postMessage({type:"SKIP_WAITING"}); setTimeout(done,4000); }); }); }
/* Log out ends the Cloudflare Access session. Characters stay on this device; the sync owner check (sy.u) keeps another account from taking them */
function syLogout(){ const out=function(){ try{ sessionStorage.removeItem("cs-sync-log"); }catch(x){} SY.on=false; location.assign("/cdn-cgi/access/logout"); },
    end=function(){ if(syUnsynced()) ask("Some changes are not backed up to the cloud yet. They stay on this device. Log out anyway?","Log out",out); else out(); };
  syLeave(() =>{ if(!SY.on||!navigator.onLine){ end(); return; } syRun("show"); let n=0; const t=setInterval(() =>{ if(SY.busy&&++n<40) return; clearInterval(t); end(); },200); }); }
document.addEventListener("click",(e) =>{ const b=e.target.closest&&e.target.closest("#refreshBtn,#logoutBtn"); if(!b) return; e.preventDefault(); if(env.__moreSet) env.__moreSet(false); (b.id==="refreshBtn"?syRefresh:syLogout)(); });
syLoShow();
try{ if(sessionStorage.getItem("cs-upd")){ sessionStorage.removeItem("cs-upd"); setTimeout(() =>{ toast("Updated to the latest version."); },600); } }catch(x){}
/* pushes changed small characters while the page closes (keepalive allows about 64 KB) */
function syFlush(){ if(Date.now()-(SY.fl||0)<1500) return; SY.fl=Date.now(); syLog("flush"); if(!SY.on||SY.mode==="pause"||!navigator.onLine||FROZEN) return; const sy=syGet(), L=syLocal();
  Object.keys(L).forEach((id) =>{ const k=sy.c[id], l=L[id]; if(!k||k.h===l.h||l.text.length>60000) return;
    try{ fetch("/api/chars/"+encodeURIComponent(id)+"?base="+k.rev+"&t="+Date.now(),{method:"PUT",keepalive:true,credentials:"same-origin",headers:{"content-type":"text/plain;charset=UTF-8","x-name":encodeURIComponent(l.name.slice(0,80)),"x-sub":encodeURIComponent(l.sub.slice(0,120)),"x-sum":encodeURIComponent(l.sum||"")},body:l.text}); }catch(x){} }); }
function syStart(){ if(SY.on||!/^https?:$/.test(location.protocol)||env.__noSync) return;
  syApi("me").then((me) =>{ const sy=syGet(); if(sy.u&&sy.u!==me.id){ SY.on=false; return; } if(!sy.u){ sy.u=me.id; sySet(sy); }
      SY.me=me; SY.mode=me.mode||"normal"; SY.on=true; syState("busy"); syRun("start");
      setInterval(() =>{ syRun("tick"); },10000);
      document.addEventListener("visibilitychange",() =>{ if(document.hidden){ syFlush(); return; } syRun("show"); });
      env.addEventListener("online",() =>{ syRun("show"); }); env.addEventListener("offline",() =>{ syState("offline"); });
      env.addEventListener("pagehide",syFlush);
      if(env.MutationObserver){ const watch=function(){ const hv=document.getElementById("homeV"); if(hv&&!hv.__syo){ hv.__syo=1; new MutationObserver(syIcon).observe(hv,{childList:true,subtree:true}); } syIcon(); };
        new MutationObserver(watch).observe(document.body,{childList:true}); watch(); } },
    () =>{ SY.on=false; });
}
env.__sync=SY; env.__syncRun=syRun; env.__syUnsynced=syUnsynced; env.__syncBanners=syBanners; env.__syncLocal=function(){ const L=syLocal(), o={}; Object.keys(L).forEach((k) =>{ o[k]=L[k].h; }); return o; };
/* starts after the builder has loaded: it may store the open character once more while it starts, and that must not look like an edit */
(function(){ const go=function(){ setTimeout(syStart,800); }; if(env.__deferDone) go(); else { document.addEventListener("bldready",go,{once:true}); setTimeout(() =>{ if(!SY.on) syStart(); },20000); } })();

export function __set_syIcon(v){ return syIcon=v; }
