import {bindLive,cuNm,lateGet,syncLU} from "./00a-reg-late-ports.js";/* Responsibility: what a cast does to your own sheet (Shield, Aid, Death Ward), taking half of a hit (Sentinel at Death's Door, Uncanny Dodge), and one-tap panels: Channel Divinity (Divine Spark, Turn Undead), Path to the Grave, Howl, False Life, Vampiric Touch, Inspiring Leader after a rest. Numbers come from the sheet (C.xdmg, D), dice and buttons from 32e, switches from 34. */
import {x14} from "./03-data-glossary.js";
import {C,S,save} from "./04-logic-storage.js";
import {$,ask,atkOn,dmgMore,dmgShow,esc,num,sg,toast} from "./05-logic-helpers.js";
import {D} from "./06-logic-derivation.js";
import {featAll} from "./08b-ui-render-summaries-actions.js";
import {spCalc,spFx,wpnRows} from "./22-ui-spell-data-and-slots.js";
import {openRest} from "./23d-ui-rest.js";
import {scOf} from "./23e-ui-spells-dc.js";
import {scCls} from "./29-ui-ddb-look.js";
import {toastU,undoJoin,undoMark} from "./32-logic-play-undo-actions.js";
import {concDC,concOf,lvOf} from "./32b-logic-play-concentration-casting.js";
import {tmpApply,tmpFeat} from "./32c-logic-play-temp-features-ammo.js";
import {aidSet} from "./32d-logic-play-hp-rest-recovery.js";
import {ma_addHp,ma_b,ma_box,ma_castStep,ma_dice,ma_done,ma_healRoll,ma_left,ma_noRoll,ma_rin,ma_rolled,ma_run,ma_spend,ma_stat,ma_top,ma_uses,ma_zero,regActs} from "./32e-logic-martyr-actions.js";
import {sitDo,sitIsOn,sitSet} from "./34-ui-situations.js";
bindLive("castAsk",{get:function(){return castAsk;}});
bindLive("castPanelH",{get:function(){return castPanelH;}});
bindLive("castRolls",{get:function(){return castRolls;}});
bindLive("castSelf",{get:function(){return castSelf;}});
bindLive("halfH",{get:function(){return halfH;}});
bindLive("ownUse",{get:function(){return ownUse;}});
bindLive("restBoon",{get:function(){return restBoon;}});
bindLive("restBoonH",{get:function(){return restBoonH;}});
bindLive("wardCatch",{get:function(){return wardCatch;}});
const CDK="r-channel-divinity";
function rhw(f){ return /^RHW\b/.test(String(f&&f.s||"")); }/* the Ravenloft version of a feature */
function xdRow(n){ return (C.xdmg||[]).filter((q) =>{ return q.n===n; })[0]||null; }
function diceOf(t){ const m=/(\d+)d(\d+)/.exec(t||""); return m?{t:m[0],n:+m[1],die:+m[2]}:null; }
/* the last result of a panel stays under its buttons: a toast is gone after a few seconds */
const LAST={};
function say(n,msg){ LAST[C.name+"|"+n]=msg; ma_done(msg); }
function lastH(n){ const m=LAST[C.name+"|"+n]; return m?'<p class="mact-n mact-last" aria-live="polite" data-xl-off>'+esc(m)+'</p>':""; }

/* ---------- a cast that changes your own sheet ---------- */
/* Shield is always on you: the cast turns its Situations row on. The text joins the cast message */
function castSelf(x){ if(x.n!=="Shield") return ""; sitSet("shieldsp",1); return ". +5 AC until the start of your next turn"; }
/* spells that can be on you or on others: one question after the cast (null: nothing to ask). The answer joins the Undo step of the cast */
const ONSELF={
  "Aid":function(lv){ const n=5*(lv-1); return {q:"Aid has up to three targets and lasts 8 hours. Are you one of them? Your Hit Point maximum and current Hit Points each rise by "+n+".",yes:"Me too, +"+n,no:"Only others",
    go:function(){ if(aidSet(n)) toastU("Aid on you: maximum "+D.hpmax+", current "+num(S.hp,0)+"."); }}; },
  "Death Ward":function(){ return {q:"Death Ward lasts 8 hours. Who has it?",yes:"On me",no:"On someone else",
    go:function(){ sitSet("deathward",1); ma_done("Death Ward is on you: the first drop to 0 Hit Points leaves you at 1."); }}; },
  "Lesser Restoration":function(){ const c=["Blinded","Deafened","Paralyzed","Poisoned"].filter((k) =>{ return S.cond&&S.cond[k]; })[0]; return c?{q:"Lesser Restoration ends one condition. End "+c+" on you?",yes:"End "+c+" on me",no:"On someone else",
    go:function(){ delete S.cond[c]; ma_done("Lesser Restoration: "+c+" ended."); }}:null; },
  "Prayer of Healing":function(lv,x){ return /Short Rest/.test(x.full||x.sum||"")?{q:"Up to five creatures also gain the benefits of a Short Rest, once per Long Rest for each of them. Take yours now?",yes:"Open Short Rest",no:"Not now",
    go:function(){ openRest("short"); }}:null; }
};
function castAsk(x,lv){ const f=ONSELF[x.n]; if(!f) return; const q=f(lv||x.l,x); if(!q) return; ask(q.q,q.yes,() =>{ undoJoin(x.n); q.go(); },[q.no,function(){}],true); }
/* the damage flow (19) asks this at 0 Hit Points: Death Ward on you leaves 1 and ends */
function wardCatch(){ if(!sitIsOn("deathward")) return ""; sitSet("deathward",0); S.hp=1; return " Death Ward: you drop to 1 Hit Point instead, and the ward ends."; }

/* ---------- half of a hit ---------- */
/* features that halve the damage of one attack. k: the use it spends (none: every turn, as a Reaction) */
const HALVE=[{f:"Sentinel at Death's Door",src:/^RHW\b/,k:"x-sentinel-at-death-s-door"},{f:"Uncanny Dodge",src:/./}];
function halfHave(q){ return featAll().some((x) =>{ return x.f.n===q.f&&q.src.test(String(x.f.s||"")); }); }
/* the buttons under the damage box (Hit Points panel and Combat View) */
function halfH(){ return HALVE.map((q,i) =>{ if(!halfHave(q)) return ""; const n=q.k?ma_left(q.k):1; return '<button type="button" class="btn sm press half-b" data-mact="halve" data-mv="'+i+'"'+(n<1?' disabled':'')+'>'+esc(q.f)+': take half'+(q.k?' <small>'+n+' left</small>':'')+'</button>'; }).join(""); }
function typedDmg(){ const c=$("#cbAmt"), h=$("#hpAmt"), v=Math.floor(num(c&&c.value,0))||Math.floor(num(h&&h.value,0)); return Math.max(0,v); }
/* a typed hit: the sheet takes half of it, in one Undo step with the use */
function halveTyped(q,a){ const half=Math.floor(a/2), h=$("#hpAmt"), c=$("#cbAmt"); if(c) c.value=""; h.value=String(half);
  if(half>0) $("#dmgBtn").click(); else { h.value=""; undoMark("Damage"); }
  if(q.k) ma_spend(q.k,1); undoJoin("Damage"); S.lastDmg=null; save(); syncLU(); ma_done(q.f+": "+a+" damage halved to "+half+". You have "+S.hp+" Hit Point"+(S.hp===1?"":"s")+"."+(S.hp===0?" Start making Death Saving Throws.":"")); }
/* the last hit again with half of it. What the full damage did goes back too: 0 Hit Points, a spent Death Ward, lost Concentration */
function halveLast(q,L){ const half=Math.floor(L.a/2), nt=Math.min(num(L.tmp,0),half), up=num(L.hp,0)-Math.min(num(L.hp,0),half-nt), z=!!L.wd&&up>0;
  undoMark(q.f); if(q.k) ma_spend(q.k,1); if(z) sitSet("deathward",1);
  S.hp=Math.min(D.hpmax,num(S.hp,0)+up-(z?1:0)); S.tmp=num(S.tmp,0)+num(L.tmp,0)-nt; if(S.hp>0) S.ds=[0,0]; const cn=L.cn&&S.hp>0&&!concOf()?L.cn:null; if(cn) S.conc=cn; S.lastDmg=null;
  ma_done(q.f+": the last "+L.a+" damage halved to "+half+". You have "+S.hp+" Hit Point"+(S.hp===1?"":"s")+"."+(z?" Death Ward stays on you.":"")+(cn?" You still concentrate on "+cn.n+" if you make its save, DC "+concDC(half)+".":"")); }

/* ---------- panels ---------- */
function hasAct(n){ return (C.acts||[]).some((a) =>{ return a.f==="Channel Divinity"&&a.n===n; }); }
function cdPanel(){ const sp=xdRow("Divine Spark"), su=xdRow("Sear Undead"), tu=hasAct("Turn Undead"); if(!sp&&!tu) return ""; const off=ma_left(CDK)<1, z=sp?ma_zero(sp.dmg):0, dc=scCls("Cleric").dc;
  const st=ma_uses(CDK)+(sp?ma_stat("Divine Spark",esc(sp.dmg),"another creature within 30 ft"):"")+(z?ma_stat("On a creature at 0 Hit Points",String(z),"every die at its highest"):""),
    fi=(sp?ma_rin("spark","Divine Spark dice ("+diceOf(sp.dmg).t+")","5 7"):"")+(su?ma_rin("sear","Sear Undead dice ("+diceOf(su.dmg).t+")","4 6 1 8"):""),
    bt=(sp?ma_b("spark","heal","Divine Spark: heal",esc(sp.dmg),off,true)+ma_b("spark","dmg","Divine Spark: damage",esc(sp.save)+" save DC "+sp.dc+", half on a success",off):"")+(z?ma_b("spark","zero","Heal a creature at 0 Hit Points",z+", no roll",off):"")
      +(tu?ma_b("turnud","","Turn Undead","WIS save DC "+dc+(su?", "+esc(su.dmg)+" Radiant":""),off):"");
  return ma_box("Use one Channel Divinity",st,fi,bt,sp?2:0)+lastH("Channel Divinity"); }
/* the 2024 (RHW) and the 2014 (XGE) name of the same feature */
const PATH=["Path to the Grave","Channel Divinity: Path to the Grave"];
function pathPanel(V,f){ const r=rhw(f), k=r?"pathgrave":"pathgrave14", on=sitIsOn(k), n=lvOf("Cleric");
  return ma_box("Curse a creature",ma_uses(CDK)+ma_stat("Curse",on?"On":"Off",on?(r?"until the start of your next turn":"until the end of your next turn"):"one creature within 30 ft")+(r?ma_stat("A hit can end it for","+"+n,"Necrotic or Radiant damage"):ma_stat("The next hit","×2","vulnerable to all of its damage")),"",
    on?(r?ma_b("sitdo","used:"+k,"A hit ends the curse","+"+n+" damage",false,true):"")+ma_b("sitdo","on:"+k,"The curse is over","no extra damage"):ma_b("sitdo","on:"+k,"Curse a creature",(r?"Bonus Action":"Action")+", one Channel Divinity",ma_left(CDK)<1,true),on&&r?2:0); }
function howlPanel(V,f){ if(!/\bLupin\b/.test(String(f.s||""))) return ""; const on=sitIsOn("howl");
  return ma_box("Howl",ma_uses("x-howl")+ma_stat("Wisdom save","DC "+(8+D.pb+D.mod.CON),"or Disadvantage on attack rolls and saves until your next turn"),"",
    on?ma_b("sitdo","on:howl","Howl is over","your next turn started"):ma_b("sitdo","on:howl","Howl now","Bonus Action",ma_left("x-howl")<1,true)); }
function sentinelPanel(V,f){ if(!rhw(f)) return ""; const q=HALVE[0], u=ma_left(q.k), L=S.lastDmg, on=!!(L&&L.a);
  return ma_box("Halve a hit",ma_uses(q.k)+ma_stat("Last damage",on?String(L.a):"—",on?"halved: "+Math.floor(L.a/2):"take damage first, or use the button under the damage box"),"",
    ma_b("halve","0|last","Halve the last damage","a hit on you",u<1||!on,true)+ma_b("halveally","0","Halve it for an ally","a Bloodied creature within 60 ft",u<1),2)+lastH(q.f); }
/* Temporary Hit Points from a spell with dice: roll, cast and apply in one tap */
function flifeH(x,L){ const m=/(\d+d\d+)\s*\+\s*(\d+)/.exec(x.sum||"")||["","2d4","4"], add=+m[2]+5*(L-x.l);
  return ma_box("Gain Temporary Hit Points",ma_stat("At level "+L,m[1]+" + "+add,"only you"),ma_rin("flife","Dice ("+m[1]+")","3 4"),ma_b("flife",x.n+"|"+m[1]+"|"+add+"|"+L,"Cast and gain them","level "+L,false,true)); }
/* spells whose hit gives back half of the damage */
const DRAIN={"Vampiric Touch":1,"Enervation":1};
function drainH(x,L){ const c=spCalc(x,L,D.level,scOf(x).mod), p=c&&c.parts[0]; if(!p) return "";
  return ma_box("When it deals damage",ma_stat("Damage",esc(p.d),"you regain half of it"),'<label class="mact-f"><span>Damage it took</span><input type="text" inputmode="numeric" autocomplete="off" data-drain="1" placeholder="e.g. 11"></label>',ma_b("drain",x.n+"|"+p.d,"Regain half","empty: rolls "+esc(p.d),false,true))+lastH(x.n); }
/* a cantrip cast through a weapon (True Strike, Booming Blade): its attack with every weapon you hold, one tap from the roll */
function wpnCastH(x){ const L=wpnRows(x), cast=spFx(x).wpn==="cast", held=(C.attacks||[]).some((a) =>{ return !a.of&&a.n!=="Unarmed Strike"&&a.prof&&atkOn(a)&&!/^(Cantrip|Natural weapon)/.test(a.sub||""); });
  return '<div class="info-h">Your attacks with it</div>'+(L.length?'<div class="info-l">'+L.map((r) =>{ return '<button type="button" data-info="w:'+r.i+'">'+esc(cuNm("a:"+r.a.of,r.a.of))+'<span>'+sg(r.d.hit)+' to hit, '+esc(dmgShow(r.d.dmg))+(r.d.x?' '+esc(dmgMore(r.d)):'')+'</span></button>'; }).join("")+'</div>':
    '<p class="info-d">'+(held?"This sheet was made before weapon cantrips had their own attacks. Open Build and tap Apply to add them.":cast?"Equip a weapon you are proficient with, and its attack shows here.":"Equip a melee weapon, and its attack shows here.")+'</p>'); }
function castPanelH(x,lv){ const L=Math.max(x.l||1,lv||0); return !x.l&&(spFx(x)||{}).wpn?wpnCastH(x):x.n==="False Life"?flifeH(x,L):DRAIN[x.n]?drainH(x,L):""; }
/* a spell whose card rolls the dice of the cast: the list opens the card instead of casting at once */
export function castRolls(x){ const f=spFx(x); return x.n==="False Life"||!!(f&&f.heal&&/\dd\d/.test(f.heal[0])&&/Instant/i.test(x.dur||"")); }
/* features whose own panel spends the use: no second "Use" button on the card */
const OWN={"Howl":howlPanel,"Sentinel at Death's Door":sentinelPanel,"Inspiring Leader":function(V,f){ return tmpFeat(f.n,f.d)?"1":""; }};
function ownUse(f){ const p=OWN[f.n]; return !!p&&p(null,f)!==""; }

/* ---------- Inspiring Leader: part of the rest dialog ---------- */
function boonOf(){ const x=featAll().filter((q) =>{ return q.f.n==="Inspiring Leader"; })[0], t=x&&tmpFeat(x.f.n,x.f.d); return t&&t.v>0?t.v:0; }
function restBoonH(){ const v=boonOf(); return v?'<label class="ck rx"><input type="checkbox" data-rboon="1"'+(lateGet("restX").boon===false?'':' checked')+'> Inspiring Leader: '+v+' Temporary Hit Points for you and up to five allies at the end of the rest</label>':""; }
function restBoon(){ const v=boonOf(); if(!v||lateGet("restX").boon===false) return ""; const was=num(S.tmp,0); S.tmp=Math.max(was,v); spendAll("Inspiring Leader");
  return " Inspiring Leader: "+(was>=v?"you keep your "+was:v)+" Temporary Hit Points."; }
function spendAll(src){ (D.res||[]).filter((r) =>{ return r.f===src; }).forEach((r) =>{ S.used[r.k]=r.max; }); }

/* ---------- actions ---------- */
function noCD(){ if(ma_left(CDK)>0) return false; toast("No Channel Divinity uses left. A Short Rest gives one back."); return true; }
function sparkAct(v){ const q=xdRow("Divine Spark"); if(!q||noCD()) return; undoMark("Divine Spark"); ma_spend(CDK,1); let m="Divine Spark: ";
  if(v==="zero") m+="every die at its highest. The creature at 0 Hit Points regains "+ma_top(q.dmg)+" Hit Points.";
  else if(v==="heal"){ const h=ma_healRoll(q.dmg), z=ma_zero(q.dmg); m+=ma_rolled(h)+". The creature regains "+h.t+" Hit Points"+(z?", or "+z+" if it was at 0 Hit Points":"")+"."; }
  else { const r=ma_dice(q.dmg); m+="rolled "+r.r.join(", ")+". "+r.t+" Necrotic or Radiant damage, "+Math.floor(r.t/2)+" on a success ("+q.save+" save DC "+q.dc+")."; }
  say("Channel Divinity",m); }
function turnAct(){ if(noCD()) return; const su=xdRow("Sear Undead"), r=su?ma_dice(su.dmg):null; undoMark("Turn Undead"); ma_spend(CDK,1);
  say("Channel Divinity","Turn Undead: each Undead you choose within 30 ft makes a Wisdom save, DC "+scCls("Cleric").dc+". On a failure it is "+(x14()?"turned for 1 minute, or until it takes damage":"Frightened and Incapacitated for 1 minute, or until it takes other damage")+(r?", and takes "+r.t+" Radiant damage (rolled "+r.r.join(", ")+")":"")+"."); }
function halveAct(v){ const p=String(v).split("|"), q=HALVE[+p[0]]; if(q.k&&ma_left(q.k)<1){ toast("No "+q.f+" uses left."); return; }
  const a=p[1]==="last"?0:typedDmg(), L=S.lastDmg; if(a>0){ halveTyped(q,a); return; } if(L&&L.a){ halveLast(q,L); return; } toast("Type the damage of the hit first, then tap "+q.f+"."); }
function halveAlly(v){ const q=HALVE[+v]; if(q.k&&ma_left(q.k)<1) return; undoMark(q.f); ma_spend(q.k,1); say(q.f,q.f+": the ally takes half of that attack's damage. A Critical Hit has no extra effects. "+ma_left(q.k)+" left."); }
function flifeAct(v){ const p=String(v).split("|"); if(!ma_castStep(p[0],+p[3])) return; const r=ma_dice(p[1]); tmpApply(r.t+(+p[2]),p[0]+", rolled "+r.r.join(", "),true); }
function drainTyped(){ const i=document.querySelector("[data-drain]"); return Math.max(0,Math.floor(num(i&&i.value,0))); }
function drainAct(v){ const p=String(v).split("|"), t=drainTyped(), r=t?{t:t,r:[]}:ma_dice(p[1]), h=Math.floor(r.t/2); undoMark(p[0]); const got=ma_addHp(h); say(p[0],p[0]+": "+(r.r.length?"rolled "+r.r.join(", ")+", ":"")+r.t+" damage. You regain "+got+(got<h?" of "+h:"")+" Hit Points."); }
function need1(k,f,lab){ const d=diceOf(f); return d?[{k:k,n:d.n,die:d.die,lab:lab}]:[]; }
/* a feature used from a combo step. "": no action of its own here. "card": open the feature, it needs a choice. "done": it ran. "none": no uses left */
function turnOn(k){ if(!sitIsOn(k)) sitDo("on:"+k); return sitIsOn(k)?"done":"none"; }
export function featUse(n){ const f=(featAll().filter((x) =>{ return x.f.n===n; })[0]||{}).f;
  if(n==="Divine Spark"&&xdRow(n)) return "card";
  if(n==="Turn Undead"&&hasAct(n)){ if(noCD()) return "none"; ma_run("turnud",""); return "done"; }
  if(n==="Howl"&&f&&howlPanel(null,f))return turnOn("howl");
  if(PATH.indexOf(n)>=0&&f)return turnOn(rhw(f)?"pathgrave":"pathgrave14");
  if(n===HALVE[0].f&&f&&rhw(f)){ if(!ma_left(HALVE[0].k)) return "none"; if(!typedDmg()&&!(S.lastDmg&&S.lastDmg.a)) return "card"; halveAct("0"); return "done"; }
  return ""; }
regActs({
  panels:{"Channel Divinity":cdPanel,"Path to the Grave":pathPanel,"Channel Divinity: Path to the Grave":pathPanel,"Howl":howlPanel,"Sentinel at Death's Door":sentinelPanel},
  acts:{spark:sparkAct,turnud:turnAct,halve:halveAct,halveally:halveAlly,flife:flifeAct,drain:drainAct,sitdo:function(v){ sitDo(v); }},
  needs:{spark:function(v){ const q=xdRow("Divine Spark"); return !q||ma_left(CDK)<1||v==="zero"||(v==="heal"&&ma_noRoll())?[]:need1("spark",q.dmg,"Divine Spark"); },
    turnud:function(){ const q=xdRow("Sear Undead"); return q&&ma_left(CDK)>0?need1("sear",q.dmg,"Sear Undead"):[]; },
    flife:function(v){ const p=String(v).split("|"); return need1("flife",p[1],p[0]); },
    drain:function(v){ const p=String(v).split("|"); return drainTyped()?[]:need1("drain",p[1],p[0]); }}
});
