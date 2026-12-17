import {acModeCard,bCt,bInN,bInvOrder,binIn,bindLive,bldMine,render,unList} from "./01b-logic-late-ports.js";import {genv,itemPickRow,spellRows} from "./00-env.js";
import {ABK,ABN,clone,esc,mod,pbOf,sg,toast} from "./01-logic-core-helpers.js";
import {MAGIC_SUM} from "./02-data-magic-item-summaries.js";
import {BLANK,DMAP,dmapOf,itemBooks,un} from "./03-logic-magic-item-effects.js";
import {B,BAK,__set_B,save,saveBak} from "./04-logic-storage.js";
import {CL,R14} from "./05-logic-choice-model-ruleset.js";
import {choices,kitTool} from "./09-logic-feats-and-choices.js";import {EQ14SH} from "./09c-logic-edition-overlays.js";
import {isDone,wmAll} from "./10-logic-v17-additions.js";
import {abilScores,atkRowFor} from "./11-logic-derivation.js";
import {toSheet} from "./12-logic-export-to-sheet.js";
import {applyPacks} from "./13-logic-sources-and-packs.js";
import {MCL,TL,baseOf,clsKitText0,ensureInv,eq14UI,eqIdx,equippable,gpBase,gpNow,hpCalc,itemCost,itemW,qOf,rarCls,rarityOf,scrollOf,wpNamed} from "./14-logic-multiclass-hp-shop.js";
import {__set_step,ask,bI,stepCard,fmtGp,mfullH,openCards,rt,step} from "./17-ui-step-builder.js";
import {ruleIssues} from "./18-ui-spells.js";

import {provideQueries} from "./01a-logic-query-registry.js";
import {bindLate} from "./01b-logic-late-ports.js";bindLive("itemDetail",{get:function(){return itemDetail;}});
bindLate({itemType});/* the late port of this file (01b-logic-late-ports.js) */
provideQueries({itemDetail,typeOfItem:itemType,profcSet:function(p){PROFC=p}});/* the sheet queries (toSheet state.q) of this file */
/* ---------- step: equipment ---------- */
export var bMsg="",invQ="",invT="",invR="",invP=false,addQty={},addVar={},cust={n:"",r:"Uncommon",d:"",t:"Wondrous Item"};
export function itemType(n,x){if(x&&x.type)return x.type;if(DMAP[n])return DMAP[n][1];if(scrollOf(n))return "Scroll";n=baseOf(n).b;if(POTIONS.some((p) =>{return p[0]===n}))return "Potion";if(WEAPONS[n]){const w=WEAPONS[n];return (w.cat==="S"?"Simple":"Martial")+" "+(w.k==="M"?"Melee":"Ranged")+" Weapon"}if(ARMOR[n])return ARMOR[n].cat+" Armor";if(n==="Shield")return "Shield";return MOUNTT[n]||"Gear"}
var PROFC=null;function isProf(n){n=baseOf(n).b;const p=genv.__inTS&&PROFC?PROFC:(PROFC=toSheet().profs);if(WEAPONS[n]){const w=WEAPONS[n],wp=p.weapons;return wp.indexOf(n+" (Masterful)")>=0/* RL26 */||wpNamed(wp,n)||wp.indexOf(n+" (Pact Weapon)")>=0/* M13 */||(w.cat==="S"&&/Simple/.test(wp))||(w.cat==="M"&&(/Martial(?! with| Ranged)/.test(wp)||(/Martial Ranged/.test(wp)&&w.k==="R")||(/Finesse or Light/.test(wp)&&/Finesse|Light/.test(w.p))))||(/Light property/.test(wp)&&/Light/.test(w.p))/* RL37 b: any Light weapon, same as toSheet */}if(ARMOR[n])return new RegExp(ARMOR[n].cat).test(p.armor);if(n==="Shield")return /Shield/.test(p.armor);return true}
/* RD16: charges line and constant numbers of a magic item */
/* v49: Rarity, Attunement and Charges of a magic item as one strip */
function magStrip(dm){const m=dm[5]||{},w={dawn:"at dawn",dusk:"at dusk",long:"after a Long Rest",short:"after a Short Rest",never:"never"},k=[["Rarity",dm[2],""],["Attunement",dm[3]?"Required":"Not needed",dm[3]&&m.by?"by "+m.by:""]];
 if(m.ch)k.push(["Charges",String(m.ch[0]),m.ch[2]==="never"||m.ch[1]==="0"?"not regained":/^[\dd]+ (days?|hours?)$/.test(m.ch[2])?"each use is back after "+m.ch[2]:"regains "+(m.ch[1]==="all"?"all":m.ch[1])+" "+(w[m.ch[2]]||m.ch[2])]);
 return '<div class="sum-ks mstrip">'+k.map((x) =>{return '<div class="sum-k"><small class="sum-l">'+'<span>'+x[0]+'</span></small><span class="mv">'+esc(x[1])+(x[2]?'<em class="sum-t">'+esc(x[2])+'</em>':'')+'</span></div>'}).join("")+'</div>'}
function itemMetaH(dm){let m=dm[5]||{},h="",w={dawn:"at dawn",dusk:"at dusk",long:"on a Long Rest",short:"on a Short Rest",never:"never"};const f=m.fx||{},q=[],wr=/^(Wraps of Unarmed Power|Wraps of Dyamak|Cestus \+)/.test(dm[0]),am=/^(Arrow|Bolt|Firearm Bullet|Needle|Sling Bullet), \+/.test(dm[0]);if(f.ac)q.push("+"+f.ac+" Armor Class");if(f.save)q.push("+"+f.save+" to saving throws");if(f.setsc)q.push(ABN[f.setsc[0]]+" becomes "+f.setsc[1]);if(f.abil)q.push("+"+f.abil[1]+" "+ABN[f.abil[0]]+" (maximum "+f.abil[2]+")");if(f.atk&&(m.base||wr))q.push("+"+f.atk+" to attack rolls"+(wr?" with Unarmed Strikes":""));if(f.dmg&&(m.base||wr))q.push("+"+f.dmg+" to damage rolls"+(wr?" with Unarmed Strikes":""));if(am)h+='<p><b>On your sheet.</b> Listed on the ranged attacks that fire this ammunition while it is in use.</p>';if(m.base)h+='<p><b>Base item.</b> '+esc(m.base.length>1?"Works as "+m.base[0]+" unless you pick another: "+m.base.slice(1,8).join(", ")+(m.base.length>8?", and more":"")+".":m.base[0]+".")+'</p>';if(q.length)h+='<p><b>Applied automatically.</b> '+q.join(", ")+(dm[3]?" while attuned":" while in use")+'.</p>';return h}
/* itemDetail steps (SOLID s16): fullN = the row name, n = its base item, BO = baseOf(fullN), c = the cost. Each returns HTML */
function idRarity(n,fullN,BO,rr){return (rr?'<p class="rline '+rarCls(rr)+'">'+rr+(BO.p&&!DMAP[fullN]?' \u2022 +'+BO.p+' magic '+(WEAPONS[n]?"weapon":n==="Shield"?"shield":"armor"):'')+'</p>':'')+(BO.p&&!DMAP[fullN]?'<p>'+(WEAPONS[n]?'You have a +'+BO.p+' bonus to attack and damage rolls made with this weapon.':'You have a +'+BO.p+' bonus to Armor Class while you '+(n==="Shield"?"carry":"wear")+' this.')+'</p>':'')}
function idPotScroll(BO,pot){return (pot?'<p>'+esc(pot[2])+(R14()?' Drinking it or giving it to another creature takes an Action.</p>':' Drink it, or give it to a creature within 5 feet, as a Bonus Action.</p>'):'')+(scrollOf(BO.b)?(function(sc){const s=sc.sp;return '<p><b>'+esc(s[0])+'</b>, '+(s[1]?'level '+s[1]+' ':'')+esc(s[2])+(s[1]?'':' cantrip')+'. '+esc(s[11])+'</p><p>Save DC '+sc.dc+', spell attack +'+sc.atk+'. If the spell is on your class list, you can cast it from the scroll without components; the scroll then crumbles. A spell of higher level than you can cast needs a DC '+(10+s[1])+' check with your spellcasting ability.</p>'})(scrollOf(BO.b)):'')}
function idMagic(fullN,BO,x){const xb=x&&x.bk&&x.n===fullN?dmapOf(x):null;return (xb||DMAP[fullN]||DMAP[BO.b]?(function(dm){return '<p><i>'+esc(dm[1])+'</i></p>'+magStrip(dm)+itemMetaH(dm)+(MAGIC_SUM[dm[0]]&&dm[4]?'<p class="msum">'+esc(MAGIC_SUM[dm[0]])+'</p><details class="mfull"><summary>Full text</summary><div class="mfull-b">'+mfullH(dm[4])+'</div></details>':(dm[4]?'<div class="mfull-b mfull-n">'+mfullH(dm[4])+'</div>':'<p>Details are in the Dungeon Master\'s Guide (2024), Magic Items chapter.</p>'))})(xb||DMAP[fullN]||DMAP[BO.b]):'')+(x&&x.desc?'<p>'+esc(x.desc)+'</p>':'')}
function idWeaponDl(n,w,dd,dDie,c){return '<p><i>'+itemType(n)+'</i></p><dl><dt>Proficient</dt><dd>'+(isProf(n)?"Yes":"No")+'</dd><dt>Attack Type</dt><dd>'+(w.k==="M"?"Melee":"Ranged")+'</dd><dt>'+(w.r?"Range":"Reach")+'</dt><dd>'+(w.r?w.r+" ft":(/Reach/.test(w.p)?"10 ft":"5 ft"))+'</dd><dt>Damage</dt><dd>'+dDie+(dd?(dd>0?"+":"")+dd:"")+'</dd><dt>Damage Type</dt><dd>'+w.t+'</dd><dt>Weight</dt><dd>'+w.w+' lb</dd><dt>Cost</dt><dd>'+(c!=null?fmtGp(c):"--")+'</dd><dt>Properties</dt><dd>'+esc((w.p?w.p+(w.m?", ":""):"")+(w.m||""))+'</dd></dl>'}
function idMastery(n,w,wm){let h="";if(w.m)h+='<p class="mst">'+(wm?'\u2605 ':'')+'<b>Mastery: '+w.m+' ('+esc(n)+')</b>'+(wm?'':' <small>(not one of your chosen masteries)</small>')+'<br>'+esc(MASTERY[w.m])+'</p>';return h}
function idWeapon(n,fullN,BO,c,a){let h="";const w=WEAPONS[n],ab=w.k==="R"?"DEX":/Finesse/.test(w.p)?(a.sc.DEX>a.sc.STR?"DEX":"STR"):"STR",md=mod(a.sc[ab]),wm=wmAll().indexOf(n)>=0;/* v32 */
  /* RL31: an active weapon shows the same Damage as its attack row (Fighting Style, Martial Arts). No row: own numbers as before */
  const row=atkRowFor(fullN),dd=row?(row.nomod?0:mod(a.sc[row.ab]))+(+row.dmgBonus||0):md+BO.p,dDie=row?row.die:w.d;
  h+=idWeaponDl(n,w,dd,dDie,c);  h+=idMastery(n,w,wm);
 return h}
function idArmor(n,c){let h="";const r=ARMOR[n];h+='<p><i>'+itemType(n)+'</i></p><dl><dt>Proficient</dt><dd>'+(isProf(n)?"Yes":"No")+'</dd><dt>Armor Class</dt><dd>'+r.ac+(r.dex==="full"?" + Dex":r.dex==="max2"?" + Dex (max 2)":"")+'</dd><dt>Strength</dt><dd>'+(r.str?r.str:"--")+'</dd><dt>Stealth</dt><dd>'+(r.dis?"Disadvantage":"--")+'</dd><dt>Weight</dt><dd>'+r.w+' lb</dd><dt>Cost</dt><dd>'+fmtGp(c)+'</dd></dl>'+'<p>'+esc(ITEMDESC[n]||'')+'</p><p class="rule">'+esc(ARMOR_RULE[r.cat])+(r.str?' If your Strength is below '+r.str+', your Speed drops by 10 ft.':'')+(r.dis?' You have Disadvantage on Dexterity (Stealth) checks.':'')+' '+esc(ARMOR_GEN)+'</p>';return h}
function idShield(n){return '<p><i>Shield</i></p><dl><dt>Proficient</dt><dd>'+(isProf(n)?"Yes":"No")+'</dd><dt>Armor Class</dt><dd>+2</dd><dt>Weight</dt><dd>6 lb</dd><dt>Cost</dt><dd>10 GP</dd></dl><p>'+esc(ITEMDESC.Shield)+'</p><p class="rule">'+(EQ14SH||"Putting it on or taking it off takes a Utilize action.")+'</p>'}
function idGear(n,c){return '<p><i>'+(MOUNTT[n]||"Adventuring Gear")+'</i></p><dl><dt>Weight</dt><dd>'+(itemW(n)||"--")+(itemW(n)?' lb':'')+'</dd><dt>Cost</dt><dd>'+(c!=null?fmtGp(c):"--")+'</dd></dl>'+(ITEMDESC[n]?'<p>'+esc(ITEMDESC[n])+'</p>':'')}
export function itemDetail(n,x){const fullN=n,BO=baseOf(n),rr=rarityOf(x||{n:n}),pot=POTIONS.filter((p) =>{return p[0]===n})[0];n=BO.b;let h='<div class="idet">'+idRarity(n,fullN,BO,rr)+idPotScroll(BO,pot)+idMagic(fullN,BO,x),c=PRICE[fullN]!=null?PRICE[fullN]:BO.p?null:itemCost(n),a=abilScores();/* v20 M1 */
 if(WEAPONS[n])h+=idWeapon(n,fullN,BO,c,a);
 else if(ARMOR[n])h+=idArmor(n,c);
 else if(n==="Shield")h+=idShield(n);
 else if(!DMAP[n]&&!scrollOf(n))h+=idGear(n,c);
 return h+'</div>'}
/* V16-1: pick the base weapon or armor of a named magic item (renames the item "Name (Base)"). V16-8: attunement limited to some classes */
function basePick(x,i){const dm=DMAP[x.n]||DMAP[x.n.replace(/ \([^()]*\)$/,"")],mb=dm&&dm[5]&&dm[5].base;if(!mb||mb.length<2)return "";const cur=baseOf(x.n).b;return '<div class="iact"><span>Base item</span><select class="dd" data-ibase="'+i+'">'+mb.map((o) =>{return '<option'+(o===cur?" selected":"")+'>'+esc(o)+'</option>'}).join("")+'</select></div>'}
/* B44: pick the spell a Spell Gem, Spellwrought Tattoo, All-Purpose Tool or Gauntlet of the Grandmaster holds */
function ipNames(P,lo,hi){const seen={};return spellRows().filter((s) =>{if(seen[s[0]]||s[0].indexOf("fx:")===0)return false;const ok=P.from?P.from.indexOf(s[0])>=0:s[1]>=lo&&s[1]<=hi&&(!P.cl||s[3].some((c) =>{return P.cl.indexOf(c)>=0}))&&(!P.sch||P.sch.indexOf(s[2])>=0);/* sch: allowed schools (Enspelled items) */if(ok)seen[s[0]]=1;return ok}).map((s) =>{return s[0]}).sort()}
function ipOpts(L,cur){return '<option value="">None</option>'+L.map((n) =>{return '<option'+(n===cur?" selected":"")+'>'+esc(n)+'</option>'}).join("")}
/* B44: a storing item (Ring of Spell Storing, Ioun Stone Reserve, Spell Bottle) holds spells up to a total of P.cap levels. Each stored spell has its slot level and the DC and attack of whoever cast it */
function itemStoreRows(x,i,P){const pk=x.pk||[],pl=x.pl||[],pd=x.pd||[],pa=x.pa||[],lv={};spellRows().forEach((s) =>{lv[s[0]]=s[1]});
 const cost=(j) =>{return Math.max(+pl[j]||0,lv[pk[j]]||0)};let used=0;pk.forEach((n,j) =>{used+=cost(j)});
 const rows=pk.concat((!P.n||pk.length<P.n)&&used<P.cap?[""]:[]);
 return rows.map((cur,j) =>{const room=P.cap-(used-(cur?cost(j):0)),top=Math.min(P.hi,room),at=' data-ipj="'+j+'"';
  let h='<div class="iact"><span>Stored spell</span><select class="dd" data-ipick="'+i+'"'+at+'>'+ipOpts(ipNames(P,P.lo,top),cur)+'</select>';
  if(cur){const base=lv[cur]||P.lo,sl=[];for(let k=base;k<=top;k++)sl.push(k);
   h+='<select class="dd" data-ipl="'+i+'"'+at+' aria-label="Slot level">'+sl.map((k) =>{return '<option value="'+k+'"'+(k===(+pl[j]||base)?" selected":"")+'>Slot '+k+'</option>'}).join("")+'</select>'
    +'<input class="dd" type="number" data-ipd="'+i+'"'+at+' placeholder="DC" aria-label="Save DC of the caster" value="'+(pd[j]||"")+'" style="width:4.5em"><input class="dd" type="number" data-ipa="'+i+'"'+at+' placeholder="Atk" aria-label="Attack bonus of the caster" value="'+(pa[j]||"")+'" style="width:4.5em">'}
  return h+'</div>'}).join("")+'<div class="fd bhint">'+used+" of "+P.cap+" levels used.</div>"}
/* B44: pick the spell a Spell Gem, Spellwrought Tattoo, All-Purpose Tool or Gauntlet of the Grandmaster holds */
function itemSpellPick(x,i){const P=itemPickRow(x.n);if(!P)return "";if(P.cap)return itemStoreRows(x,i,P);
 return '<div class="iact"><span>'+(P.hi===0?"Cantrip":"Spell")+'</span><select class="dd" data-ipick="'+i+'">'+ipOpts(ipNames(P,P.lo,P.hi),(x.pk||[])[0]||"")+'</select></div>'}
function attWarn(x){const dm=DMAP[x.n],by=dm&&dm[3]&&dm[5]&&dm[5].by;if(!by)return "";const cl=[B.cls].concat(MCL().map((m) =>{return m.cls})),need=Object.keys(CLASSES).filter((c) =>{return by.indexOf(c)>=0});if(!need.length||need.some((c) =>{return cl.indexOf(c)>=0}))return "";return '<div class="caution">\u26a0 Only '+esc(by)+' can attune to this item.</div>'}
function badge(x,i){const bb=baseOf(x.n).b,dm=DMAP[x.n];if(dm&&dm[1]!=="Potion"&&dm[1]!=="Scroll"&&!WEAPONS[bb]&&!ARMOR[bb]&&bb!=="Shield")return '<button type="button" class="bdg'+(x.eq?" on":"")+'" data-ieq="'+i+'">'+(dm[3]?(x.eq?"Attuned":"Attune"):(x.eq?"In Use":"Use"))+'</button>';if(ARMOR[bb])return '<button type="button" class="bdg'+(x.eq?" on":"")+'" data-ieq="'+i+'">'+(x.eq?"Wearing":"Wear")+'</button>';
 if(bb==="Shield"||WEAPONS[bb])return '<button type="button" class="bdg'+(x.eq?" on":"")+'" data-ieq="'+i+'">'+(x.eq?"Wielding":"Wield")+'</button>';
 return '<span class="qty"><small>QTY</small> '+qOf(x)+'</span>'}
/* v33 p04 (RU125): item type icon. Packs get the pack icon, weapons the icon of their kind, the rest the sheet's type icon (icoItem) */
const WPK=[[/Crossbow/,"wp-crossbow"],[/bow$/i,"wp-bow"],[/axe|halberd/i,"wp-axe"],[/Dagger|Sickle/,"wp-dagger"],[/Quarterstaff/,"wp-staff"],[/Spear|Javelin|Pike|Trident|Lance|Glaive/,"wp-spear"],[/hammer|maul|club|mace|morningstar|flail/i,"wp-hammer"],[/sword|rapier|scimitar/i,"wp-sword"]];
function bItemIco(n,x){const bb=baseOf(n).b;if(PACKS[n]||PACKS[bb]||(x&&x.alias&&PACKS[x.alias]))return "item-pack";let k="item-gear";try{k=genv.__icoItem?genv.__icoItem({n:n,type:itemType(n,x),rar:rarityOf(x||{n:n})}):k}catch(e){}if(k==="item-weapon"&&WEAPONS[bb]){for(let i=0;i<WPK.length;i++)if(WPK[i][0].test(bb))return WPK[i][1]}return k||"item-gear"}
function detBtn(id,o,n){return '<button type="button" class="schev" data-tog="'+esc(id)+'" aria-expanded="'+o+'" aria-label="Details: '+esc(n)+'">'+'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>'+'<span class="dl" aria-hidden="true">Details</span></button>'}
/* v34 p06: coins of a build that has no sheet yet (B.coins), else the starting gold */
export function bCoins(g){const o={cp:0,sp:0,ep:0,gp:0,pp:0};if(B.coins&&typeof B.coins==="object"){for(const k in o)o[k]=Math.max(0,Math.floor(+B.coins[k]||0));return o}o.gp=+g||0;return o}
function coinIn(c){const o=[["cp","Copper"],["sp","Silver"],["ep","Electrum"],["gp","Gold"],["pp","Platinum"]];return '<div class="bcoin-in" role="group" aria-label="Change coins">'+o.map((k) =>{return '<label class="bci">'+bI("coin-"+k[0],"icn-i")+'<span>'+k[0].toUpperCase()+'</span><input class="btx" type="number" min="0" step="1" inputmode="numeric" data-coin="'+k[0]+'" value="'+(+c[k[0]]||0)+'" aria-label="'+k[1]+'"></label>'}).join("")+'</div>'}
/* v33 p04 (RU123): the five coins, copper to platinum, with the sheet's coin icons */
function coinsB(c,t){const o=[["cp","Copper"],["sp","Silver"],["ep","Electrum"],["gp","Gold"],["pp","Platinum"]];return '<div class="bcoins" role="group" aria-label="Coins: '+o.map((k) =>{return (+c[k[0]]||0)+' '+k[1]}).join(', ')+', '+t+' GP in all">'+o.map((k) =>{return '<span class="icn ic-'+k[0]+'">'+bI("coin-"+k[0],"icn-i")+'<b>'+(+c[k[0]]||0)+'</b><small>'+k[0].toUpperCase()+'</small></span>'}).join("")+'<span class="itot">'+t+' GP in all</span></div>'}
/* v33 p05 (F2): a short hint with an icon instead of a paragraph */
function bHint(k,txt,cls,attr){return '<p class="bhint'+(cls?" "+cls:"")+'"'+(attr||"")+'>'+bI(k||"ui-info")+'<span>'+txt+'</span></p>'}
/* renderEquip() in parts (SOLID stage 13C): one function per section of the step, in the same order. eqOpt and eqSec are the two helpers the sections share */
function eqOpt(key,cur,list,title){return '<h3 class="eqh">'+title+'</h3><div class="eqbox">'+list.map((t,i) =>{const L="ABC"[i];return (i?'<p class="or">OR</p>':'')+'<button type="button" class="eqo'+(cur===L?" on":"")+'" data-eq="'+key+'" data-v="'+L+'"><span class="bcb"></span>('+L+') '+esc(t)+'</button>'}).join("")+'</div>'}
/* the Add Items catalog holds every item of every book (about 12000 nodes), so it starts closed and is drawn only once it is opened */
function eqSec(id,title,right,body){const o=id==="add"?openCards[id]===true:openCards[id]!==false;return '<div class="sech2"><button type="button" class="sech2h" data-tog2="'+id+'"><b>'+title+'</b><span>'+(right||"")+'</span><svg class="bchev'+(o?" up":"")+'" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button>'+(o?'<div class="sech2b">'+body+'</div>':'')+'</div>'}
function eqStart(bg){const opt=eqOpt;
 const st=(un("cls")?'<h3 class="eqh">Class Starting Equipment</h3><p class="fd bhint">Choose a class first.</p>':opt("eqC",B.eqC==="none"||un("eqC")?"":"ABC"[eqIdx()],R14()&&CLASSES[B.cls].eqg?[clsKitText0(),CLASSES[B.cls].eq[1]+" ("+CLASSES[B.cls].eqg.goldTxt+" on average)"]:CLASSES[B.cls].eq,B.cls+" Starting Equipment")+eq14UI())+(un("bg")?'<h3 class="eqh">Background Starting Equipment</h3><p class="fd bhint">Choose a background first.</p>':opt("eqB",B.eqB==="none"||un("eqB")?"":B.eqB,R14()?[bg.eq]:[bg.eq,"50 GP"],B.bg+" Starting Equipment"))+'<div class="eqact"><button type="button" class="skip" data-skip="1">Skip Starting Equipment</button><button type="button" class="link" data-clearinv="1">Clear All</button></div>';
 return st}
function eqCurrent(inv){
 const w=inv.reduce((t,x) =>{return t+itemW(x.n)*qOf(x)},0);
 const cur=inv.length?bInvOrder(inv).map((pp) =>{const x=pp[0],i=pp[1],id="inv"+i+x.n,o=!!openCards[id];return '<div class="icard'+(o?" open":"")+(pp[2]?" isub":"")+'"'+(pp[2]>1?' data-dp="2"':'')+'><div class="ih"><button type="button" class="itn" data-tog="'+esc(id)+'" aria-expanded="'+o+'">'+bI(bItemIco(x.n,x))+'<span><b class="'+rarCls(rarityOf(x))+'">'+esc(x.n)+(kitTool(x)?' ('+esc(kitTool(x))+')':'')+'</b><small>'+itemType(x.n,x)+(rarityOf(x)?', '+rarityOf(x).toLowerCase():'')+(x.src?' \u2022 '+esc(x.src):'')+(bCt(x.n)?' \u2022 '+bInN(x)+' inside':'')+'</small></span></button>'+badge(x,i)+detBtn(id,o,x.n)+'</div>'+
  (o?itemDetail(x.n,x)+basePick(x,i)+itemSpellPick(x,i)+attWarn(x)+'<div class="iact">'+(equippable(x.n)?'<button type="button" class="bdg'+(x.eq?" on":"")+'" data-ieq="'+i+'">'+(x.eq?"Unequip":"Equip")+'</button>':'')+'<span class="step2"><button type="button" data-iq="'+i+'" data-d="-1">\u2212</button><output>'+qOf(x)+'</output><button type="button" data-iq="'+i+'" data-d="1">+</button></span>'+(PACKS[x.n]||(x.alias&&PACKS[x.alias])?'<button type="button" class="bdg add" data-iunpack="'+i+'">Unpack</button>':'')+'<button type="button" class="rmv" data-irm="'+i+'">\u2715 Remove Item</button>'+binIn(x,i)+'</div>':'')+'</div>'}).join(""):'<p class="fd bhint">Empty. Pick a starting option or add items below.</p>';
 const att=inv.filter((x) =>{return x.eq&&DMAP[x.n]&&DMAP[x.n][3]}).length;return eqSec("cur","Current Inventory ("+inv.length+")","Attuned "+att+"/3 \u2022 "+Math.round(w*10)/10+" lb",(att>3?'<div class="caution">\u26a0 You are attuned to '+att+' items. A creature can be attuned to at most 3 magic items at once.</div>':'')+cur);
}
function eqCatNames(){
 const cat=[];Object.keys(ARMOR).forEach((n) =>{cat.push(n)});cat.push("Shield");wpKeys().forEach((n) =>{cat.push(n)});GEAR.forEach((g) =>{cat.push(g[0])});POTIONS.forEach((p) =>{if(cat.indexOf(p[0])<0)cat.push(p[0])});DMGI.forEach((x) =>{if(cat.indexOf(x[0])<0)cat.push(x[0])});
 if((invR&&invR!=="Common"&&invR!=="Artifact")||/\+\s*\d/.test(invQ||"")){[1,2,3].forEach((k) =>{wpKeys().forEach((n) =>{cat.push(n+", +"+k)});Object.keys(ARMOR).forEach((n) =>{cat.push(n+", +"+k)});cat.push("Shield, +"+k)})}
 if(invT==="SCROLL"||/scroll/i.test(invQ))SPELLS.forEach((s) =>{cat.push("Spell Scroll ("+s[0]+")")});
 (B.custLib||[]).forEach((c) =>{if(cat.indexOf(c.n)<0)cat.push(c.n)});
  return cat}
function eqCatalog(){const cat=eqCatNames();
 cat.sort();const q=invQ.toLowerCase();return cat.filter((n) =>{return eqCatKeep(n,q)})}
function eqTypeOk(t,bn){if(invT==="ARMOR"&&!(ARMOR[bn]||bn==="Shield"||t==="Armor"))return false;if(invT==="WEAPON"&&!(WEAPONS[bn]||t==="Weapon"))return false;const TT={POTION:"Potion",RING:"Ring",ROD:"Rod",SCROLL:"Scroll",STAFF:"Staff",WAND:"Wand",WONDROUS:"Wondrous Item",GEAR:"Gear"};if(TT[invT]&&t!==TT[invT]&&!(invT==="GEAR"&&MOUNTT[bn])&&!(invT==="STAFF"&&bn==="Quarterstaff"))return false;return true}
function eqCatKeep(n,q){const cx=(B.custLib||[]).filter((c) =>{return c.n===n})[0],t=itemType(n,cx),rr=(cx&&cx.rar)||rarityOf({n:n})||"Common";if(invR&&rr!==invR)return false;const bn=baseOf(n).b;if(!eqTypeOk(t,bn))return false;if(invP&&!isProf(n))return false;return !q||n.toLowerCase().indexOf(q)>=0||t.toLowerCase().indexOf(q)>=0
}
function eqAdd(list){
 let add='<p class="flab">Filter</p><input class="btx" id="invq" type="search" placeholder="Weapon, Longsword, Rope, etc." value="'+esc(invQ)+'"><p class="flab">Filter By Type</p><div class="lvbox">'+["ARMOR","POTION","RING","ROD","SCROLL","STAFF","WAND","WEAPON","WONDROUS","GEAR"].map((t) =>{return '<button type="button" class="lvb sm'+(invT===t?" on":"")+'" data-invt="'+t+'">'+(t==="GEAR"?"OTHER GEAR":t)+'</button>'}).join("")+'</div><p class="flab">Filter By Rarity</p><div class="lvbox">'+["Common","Uncommon","Rare","Very Rare","Legendary","Artifact"].map((r) =>{return '<button type="button" class="vb '+rarCls(r)+(invR===r?" on":"")+'" data-invr="'+r+'">'+r+'</button>'}).join("")+'</div><label class="ck"><input type="checkbox" data-invp="1"'+(invP?" checked":"")+'> Proficient only</label><p class="pick">'+list.length+' items'+(!list.length&&/RING|ROD|STAFF|WAND|WONDROUS/.test(invT)?'. The PHB has no '+invT.toLowerCase()+' items. Add one with Custom or magic item below.':'')+'</p>'+
  list.map((n) =>{return eqAddRow(n)}).join("");
 return add+eqCustom()}
/* one Add per book when enabled books share the item name (data-ibk = book id, saved as inv row bk) */
function eqAddBtns(n){const bk=itemBooks(n),one=(id,tag) =>{return '<button type="button" class="bdg add" data-iadd="'+esc(n)+'"'+(id?' data-ibk="'+esc(id)+'"':'')+' data-qty="1" aria-label="Add '+esc(n)+(tag?' ('+esc(tag)+')':'')+'">'+bI("ui-plus")+'Add'+(tag?' '+esc(tag):'')+'</button>'};return bk.length>1?bk.map((b) =>{return one(b.id,b.tag)}).join(""):one("","")}
function eqAddRow(n){const id="add"+n,o=!!openCards[id],qv=addQty[n]||1;return '<div class="icard'+(o?" open":"")+'"><div class="ih"><button type="button" class="itn" data-tog="'+esc(id)+'" aria-expanded="'+o+'">'+(function(){const cx=(B.custLib||[]).filter((c) =>{return c.n===n})[0],rr=(cx&&cx.rar)||rarityOf({n:n});return bI(bItemIco(n,cx))+'<span><b class="'+rarCls(rr)+'">'+esc(n)+'</b><small>'+itemType(n,cx)+(rr?', '+rr.toLowerCase():'')+'</small></span>'})()+'</button>'+eqAddBtns(n)+detBtn(id,o,n)+'</div>'+
   (o?itemDetail(n)+(equippable(n)&&!baseOf(n).p?'<div class="iact"><span>Magic bonus</span>'+[0,1,2,3].map((k) =>{const cur=addVar[n]||0,r=k?(WEAPONS[n]?RAR_W:ARMOR[n]?RAR_A:RAR_S)[k]:"";return '<button type="button" class="vb'+(cur===k?" on":"")+' '+rarCls(r)+'" data-avar="'+esc(n)+'" data-k="'+k+'">'+(k?'+'+k:'None')+'</button>'}).join('')+'</div>':'')+'<div class="iact"><span>Amount to add</span><span class="step2"><button type="button" data-aq="'+esc(n)+'" data-d="-1">\u2212</button><output>'+qv+'</output><button type="button" data-aq="'+esc(n)+'" data-d="1">+</button></span><button type="button" class="bdg add" data-iadd="'+esc(addVar[n]&&!baseOf(n).p?n+', +'+addVar[n]:n)+'" data-qty="'+qv+'">Add (free)</button>'+(!addVar[n]&&itemCost(n)>0?'<button type="button" class="bdg add bbuy" data-ibuy="'+esc(n)+'" data-qty="'+qv+'">Buy for '+esc(genv.__priceTxt?genv.__priceTxt(itemCost(n)*qv):itemCost(n)*qv+" gp")+'</button>':'')+'</div>':'')+'</div>'}
function eqCustom(){
 return '<div class="custom"><p class="flab">Custom or magic item</p><input class="btx" id="custn" placeholder="Item name, e.g. Belt of Hill Giant Strength" value="'+esc(cust.n)+'"><select class="dd" id="custt">'+["Wondrous Item","Ring","Rod","Staff","Wand","Potion","Scroll","Weapon","Armor","Gear"].map((t) =>{return '<option'+(cust.t===t?" selected":"")+'>'+t+'</option>'}).join("")+'</select><div class="lvbox">'+["Common","Uncommon","Rare","Very Rare","Legendary","Artifact"].map((r) =>{return '<button type="button" class="vb '+rarCls(r)+(cust.r===r?" on":"")+'" data-custr="'+r+'">'+r+'</button>'}).join("")+'</div><textarea class="btx" id="custd" rows="2" placeholder="What it does (optional)">'+esc(cust.d)+'</textarea><button type="button" class="bdg add" data-custadd="1">Add Item</button></div>';
}
function eqCoins(){
 const g=gpNow();
 let mineC=false;try{mineC=bldMine()}catch(e){}const live=!!(mineC&&genv.__coinsGet),cn=live?genv.__coinsGet():bCoins(g),cT=genv.__coinTotal?genv.__coinTotal(cn):g,ag=live&&genv.__coinsGp?genv.__coinsGp():null,dg=ag==null?0:Math.round(((+g||0)-ag)*100)/100;/* v34 p06: one wallet */
 return eqSec("cur2","Currency","Total in GP: "+cT,coinsB(cn,cT)+coinIn(cn)+bHint("ui-info",live?"The same coins as your sheet. A change here shows on the sheet at once.":"These coins go to the sheet when you Apply.")+'<label class="one">Starting gold (GP)<input class="btx" type="number" step="0.01" data-gp="1" value="'+g+'"></label>'+bHint("coin-gp","From your choices: "+gpBase()+" GP. Add is free. Buy takes the price from your coins and gives change.")+(live&&dg?bHint("ui-info","Starting gold here is "+g+" GP, on the sheet "+ag+" GP. After Apply, Gold changes by "+(dg>0?"+":"")+dg+" GP."):''));
}
export function renderEquip(){let c=CL(),bg=BACKGROUNDS[B.bg],inv=ensureInv(),h='<h2 class="ttl">Choose Equipment</h2>'+acModeCard();
 h+=eqSec("st","Starting Equipment","",eqStart(bg));
 h+=eqCurrent(inv);
 h+=eqSec("add","Add Items","",openCards.add===true?eqAdd(eqCatalog()):"");
 h+=eqCoins();
 return h}

/* ---------- step: what's next ---------- */
/* renderNext step (SOLID s16): the note when the sheet shows its own AC and HP */
function rnOwn(){let h="";let o=null,mc=false;try{mc=bldMine()}catch(e){}if(mc&&genv.__sheetOwnNums)o=genv.__sheetOwnNums();if(o)h+=bHint("ui-pen","Your sheet shows AC "+o.ac+" and HP "+o.hp+" ("+o.what.join(", ")+"). The numbers here are calculated.",""," id=\"ownNums\"");return h}
export function renderNext(){const miss=unList();if(miss.length){const bk0=bakInfo();return '<h2 class="ttl">'+esc(B.name)+'</h2><div class="bwarn"><b>Not ready yet.</b> Choose your '+miss+' first.</div><button type="button" class="ghost" id="newBtn2">Start a new character</button>'+(bk0?'<button type="button" class="ghost" id="bakBtn">Restore backup build ('+esc(bk0.label)+')</button>':'')}
 const C=toSheet(),a=abilScores(),L=B.level,c=CL();
 const acv=C.ac.base+(C.ac.dex==="full"?mod(a.sc.DEX):C.ac.dex==="max2"?Math.min(2,mod(a.sc.DEX)):C.ac.dex==="max3"?Math.min(3,mod(a.sc.DEX)):0)+C.ac.bonus.reduce((t,b) =>{return t+b.v},0);
 const hp=hpCalc().max;
 const open=choices().filter((x) =>{return !isDone(x)}).map((x) =>{const v=B.ch[x.key],F=x.t==="feat"&&v&&v.feat&&FEATS[v.feat];if(F&&F.dt&&!v.dt)return {key:x.key,title:v.feat+": damage type not chosen yet"};return x});/* v19 V19-4 */
 let h='<h2 class="ttl">'+esc(B.name)+'</h2><p class="sub">'+esc(C.species)+' '+(C.clsLabel||B.cls+' '+L)+(C.sub?' \u2022 '+esc(C.sub):'')+' \u2022 '+B.bg+'</p>';
 h+='<div class="stats"><div><b>'+acv+'</b><span>AC</span></div><div><b>'+hp+'</b><span>HP</span></div><div><b>'+sg(pbOf(TL()))+'</b><span>Prof</span></div><div><b>'+C.speed+'</b><span>Speed</span></div><div><b>'+sg(mod(a.sc.DEX)+C.initBonus.reduce((t,b) =>{return t+b.v},0))+'</b><span>Init</span></div></div>';
 h+=rnOwn();/* v34 p06 */
 h+='<div class="abline">'+ABK.map((k) =>{return '<div><small>'+k+'</small><b>'+sg(mod(a.sc[k]))+'</b><span>'+a.sc[k]+'</span></div>'}).join("")+'</div>';
 const RI=ruleIssues(),ro=RI.filter((x) =>{return x.open}),rb=RI.filter((x) =>{return !x.open}),stillN=open.length+ro.length;
 if(stillN)h+='<div class="bwarn" id="stillTo"><b>Still to choose ('+stillN+').</b> '+open.map((x) =>{return esc(x.title)}).concat(ro.map((x) =>{return esc(x.m)})).join(", ")+'.</div>';
 if(rb.length)h+='<div class="caution" id="checkThese"><b>Check these ('+rb.length+').</b> '+rb.map((x) =>{return esc(x.m)}).join(". ")+'.</div>';
 h+='<button type="button" class="big" id="expBtn2">Open Character Sheet</button>';
 h+=C.features.map((g) =>{return stepCard("g"+g.g,g.g,g.items.length+" entries",g.items.map((f) =>{return '<p class="fd"><b>'+esc(f.n)+'.</b> '+rt(f.d)+' <i>'+esc(f.s)+'</i></p>'}).join("")+(g.next?'<p class="fd"><i>'+esc(g.next)+'</i></p>':''))}).join("");
 h+='<button type="button" class="ghost" id="newBtn2">Start a new character</button>';
 const bk=bakInfo();if(bk)h+='<button type="button" class="ghost" id="bakBtn">Restore backup build ('+esc(bk.label)+')</button><p class="fd bhint">Saved at your last Load from sheet. Restoring swaps it with this build.</p>';
 return h}
/* RU11: backup build (phb24-builder-v1-bak, written by Load from sheet). Returns {raw, b, label} or null. */
function bakInfo(){let raw=null;try{raw=__store.getItem(BAK)}catch(e){}if(raw==null)return null;let b=null;try{b=JSON.parse(raw)}catch(e){}if(!b||!b.cls)return null;
 const tl=(+b.level||1)+(Array.isArray(b.mc)?b.mc.reduce((t,m) =>{return t+(+m.lv||0)},0):0);
 return {raw:raw,b:b,label:(b.name||"Character")+", level "+tl+": "+[b.cls+" "+(+b.level||1)].concat(Array.isArray(b.mc)?b.mc.map((m) =>{return m.cls+" "+m.lv}):[]).join(" / ")}}
export function restoreBak(){const bk=bakInfo();if(!bk){toast("No backup build on this device");render();return}
 const cur=B.name+", level "+TL();
 ask("Restore the backup build ("+bk.label+")? It replaces the build you are editing ("+cur+"). The build you are editing becomes the backup, so you can switch back.","Restore",() =>{
  const now=JSON.stringify(B);const b=bk.b;for(const k in BLANK)if(b[k]==null)b[k]=clone(BLANK)[k];__set_B(b);save();saveBak(now);__set_step("class");applyPacks();render();toast("Restored "+B.name+" from the backup")})}


/* T11 G6 B6: Identity and Appearance on the What's Next step. They are the Description fields of the sheet (written at once,
   so they are there after Apply too). Alignment is optional in the 2024 rules: tap again to clear */
const ALIGN=[["LG","Lawful Good"],["NG","Neutral Good"],["CG","Chaotic Good"],["LN","Lawful Neutral"],["N","Neutral"],["CN","Chaotic Neutral"],["LE","Lawful Evil"],["NE","Neutral Evil"],["CE","Chaotic Evil"]];
export function bIdent(){ if(!genv.__sheetIdent) return ""; const o=genv.__sheetIdent(), ta=function(k,l,hint,rows){ return '<label class="bidf"><span>'+l+'</span><textarea class="btx" rows="'+rows+'" data-ident="'+k+'" placeholder="'+esc(hint)+'">'+esc(o[k]||"")+'</textarea></label>'; },
  inp=function(k,l){ return '<label class="bidf sm"><span>'+l+'</span><input class="btx" data-ident="'+k+'" value="'+esc(o[k]||"")+'" autocomplete="off"></label>'; };
 return '<section class="bident" aria-labelledby="bidH"><h2 class="ttl sm" id="bidH">Identity</h2><p class="fd bhint">Optional. These go to the Description tab of the sheet.</p>'
  +'<div class="balign" role="group" aria-label="Alignment">'+ALIGN.map((a) =>{ return '<button type="button" data-align="'+a[1]+'" aria-pressed="'+(o.align===a[1])+'"><b>'+a[0]+'</b><small>'+a[1]+'</small></button>'; }).join("")+'</div>'
  +ta("personality","Personality traits","Habits, the way your character talks",2)+ta("ideal","Ideals","What your character fights for",2)+ta("bond","Bonds","A person, place, or promise",2)+ta("flaw","Flaws","A weakness the DM can play with",2)+ta("backstory","Backstory","Write it in your own words",4)
  +'<h2 class="ttl sm">Appearance</h2><div class="bidg">'+inp("ch_gender","Gender")+inp("ch_age","Age")+inp("ch_height","Height")+inp("ch_weight","Weight")+inp("ch_eyes","Eyes")+inp("ch_hair","Hair")+inp("ch_skin","Skin")+inp("ch_faith","Faith")+'</div>'
  +ta("appearance","Description","What people see first",3)+bToken()+'<h2 class="ttl sm">Share this build</h2><p class="fd bhint">A short link with your choices only. A friend who opens it gets the same character in their builder.</p><div class="btk-a"><button type="button" data-dna="link">Copy build link</button>'+(navigator.share?'<button type="button" data-dna="share">Share build link</button>':'')+'<button type="button" data-dna="qr">Show as code</button></div></section>'; }
/* T11 G6 B7 and T14: a round token from the portrait (the sheet keeps portraits cut to 4:5), drawn on a canvas here, saved as PNG
   or shared with the Web Share API where the phone can share files */
function bToken(){ const p=genv.__sheetPortrait?genv.__sheetPortrait():""; if(!p) return '<h2 class="ttl sm">Token</h2><p class="fd bhint">Add a portrait on the sheet (tap the photo) and a round token appears here.</p>';
 return '<h2 class="ttl sm">Token</h2><div class="btoken"><img class="btk-p" src="'+esc(p)+'" alt="Portrait"><canvas class="btk-c" width="256" height="256" aria-label="Round token"></canvas><div class="btk-a"><button type="button" data-tok="save">Save token</button>'+(navigator.canShare?'<button type="button" data-tok="share">Share token</button>':'')+'</div></div>'; }
export function bTokDraw(){ const c=document.querySelector("#bld .btk-c"), p=genv.__sheetPortrait&&genv.__sheetPortrait(); if(!c||!p) return; const im=new Image(); im.onload=function(){ const x=c.getContext("2d"), S=256, r=S/2; x.clearRect(0,0,S,S); x.save(); x.beginPath(); x.arc(r,r,r-10,0,Math.PI*2); x.clip();
   const w=im.width, h=im.height, side=Math.min(w,h), sx=(w-side)/2, sy=Math.max(0,(h-side)*0.25); x.drawImage(im,sx,sy,side,side,10,10,S-20,S-20); x.restore();
   x.lineWidth=10; x.strokeStyle="#a3182b"; x.beginPath(); x.arc(r,r,r-6,0,Math.PI*2); x.stroke(); x.lineWidth=2; x.strokeStyle="rgba(255,255,255,.8)"; x.beginPath(); x.arc(r,r,r-11,0,Math.PI*2); x.stroke(); }; im.src=p; }
document.addEventListener("click",(e) =>{ const b=e.target.closest&&e.target.closest("#bld [data-tok]"); if(!b) return; const c=document.querySelector("#bld .btk-c"); if(!c) return; const nm=(B.name||"token").replace(/[^\w-]+/g,"-")+"-token.png";
 c.toBlob((bl) =>{ if(!bl) return; if(b.getAttribute("data-tok")==="share"){ try{ const f=new File([bl],nm,{type:"image/png"}); if(navigator.canShare&&navigator.canShare({files:[f]})){ navigator.share({files:[f],title:B.name||"Token"}).catch(() =>{}); return; } }catch(er){} }
   const u=URL.createObjectURL(bl), l=document.createElement("a"); l.href=u; l.download=nm; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() =>{ URL.revokeObjectURL(u); },4000); },"image/png"); });
document.addEventListener("input",(e) =>{ const t=e.target; if(!t.closest||!t.closest("#bld")||!t.hasAttribute("data-ident")) return; if(genv.__sheetIdentSet) genv.__sheetIdentSet(t.getAttribute("data-ident"),t.value); });
document.addEventListener("click",(e) =>{ const b=e.target.closest&&e.target.closest("#bld [data-align]"); if(!b||!genv.__sheetIdentSet) return; const on=b.getAttribute("aria-pressed")==="true", v=on?"":b.getAttribute("data-align");
 genv.__sheetIdentSet("align",v); Array.prototype.forEach.call(document.querySelectorAll("#bld [data-align]"),(x) =>{ x.setAttribute("aria-pressed",x.getAttribute("data-align")===v); }); });

export function __set_bMsg(v){ return bMsg=v; }
export function __set_invQ(v){ return invQ=v; }
export function __set_invT(v){ return invT=v; }
export function __set_invR(v){ return invR=v; }
export function __set_invP(v){ return invP=v; }
export function __set_cust(v){ return cust=v; }
