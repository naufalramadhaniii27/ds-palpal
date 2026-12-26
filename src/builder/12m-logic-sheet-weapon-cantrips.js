import {ABN,mod} from "./01-logic-core-helpers.js";
import {weaponDef} from "./00-env.js";
import {registerSheetGroup} from "./12a-logic-sheet-registry.js";
/* Sheet handlers, part 11 (contract in 12a-logic-sheet-registry.js): cantrips that you cast through a weapon (SPELL_FX field wpn). The casting IS an attack
   with the weapon, so every active weapon the cantrip can use gets a second attack row, "True Strike (Rapier)". It is a copy of the finished weapon row
   (magic bonus, Fighting Style, mastery, feature dice), made after all other handlers, with what the cantrip changes:
     wpn "cast"  True Strike (2024): any weapon you are proficient with, melee or ranged. Your spellcasting ability replaces Strength or Dexterity
                 for the attack and damage rolls, and the damage may be Radiant
     wpn 1       Booming Blade, Green-Flame Blade: a melee weapon, one creature within 5 ft, the ability of the weapon
   The "on a hit" dice of the spell data grow with the character level. They go to xdice with on:1: the sheet rolls them with the damage of every hit.
   of = the weapon: the row follows its Equipped box. sp = the cantrip. */
const HIT="on a hit";
/* the dice of one damage part at this tier. p[5] is a tier offset (-1: the part starts at level 5), p[4] adds the spellcasting modifier */
function partDice(p,tier,sm){const m=/^(\d+)d(\d+)$/.exec(p[0]),n=m?+m[1]*(tier+(+p[5]||0)):0;return n>0?n+"d"+m[2]+(p[4]&&sm?(sm>0?"+":"")+sm:""):p[4]?String(Math.max(0,sm)):""}
/* the weapon of a row: its table entry, or nothing for the Unarmed Strike, natural weapons, granted attacks, Bonus Action rows and spells */
function rowWeapon(Q,r){return r.act||r.n==="Unarmed Strike"?undefined:weaponDef(Q.baseOf(r.n.replace(/ \(thrown\)$/,"")).b)}
function fits(w,r,cast){return !!w&&(cast?!!r.prof:w.k==="M"&&!/ \(thrown\)$/.test(r.n))}
/* "Flame Tongue (Rapier)" inside the brackets of the new name: "True Strike (Flame Tongue, Rapier)" */
function rowName(n,w){return n+" ("+w.replace(/ \(([^()]*)\)/g,", $1")+")"}
/* the note of the weapon row without the sentence that names another ability for its rolls (that ability is not used here) */
function weaponNote(t){return String(t||"").replace(/[^.]* instead of [A-Z][a-z]+ for (?:the )?attack and damage[^.]*\.\s*/g,"").trim()}
/* flat damage a feature adds to this cantrip (Agonizing Blast, Radiant Soul, Potent Spellcasting) */
function addFlat(o,s){(s.db||[]).forEach((b) =>{if(!b.v)return;o.dmgBonus=(o.dmgBonus||0)+b.v;o.miscSrc=(o.miscSrc?o.miscSrc+"; ":"")+b.s+": "+(b.v>0?"+":"")+b.v+" damage"})}
function castNote(s,r,k){const cast=s.fx.wpn==="cast",also=s.fx.dmg.filter((p) =>{return p[3]!==HIT}).map((p) =>{const d=partDice(p,k.tier,k.sm);return d?p[3].charAt(0).toUpperCase()+p[3].slice(1)+": "+d+" "+p[1]+".":""});
 return [cast?"One attack with this weapon. "+ABN[k.ab]+" for the attack and damage rolls."+(r.type&&r.type!=="Radiant"?" The damage can be Radiant instead of "+r.type+".":""):"One melee attack against a creature within 5 ft."]
  .concat(k.more.map((q) =>{return "Extra damage: +"+q.d+" "+q.t+" ("+s.n+")."}),also,[weaponNote(r.note)]).filter(Boolean).join(" ")}
function castRow(s,r,k){const cast=s.fx.wpn==="cast",o=Object.assign({},r,{n:rowName(s.n,r.n),sub:"Cantrip"+(r.sub?" • "+r.sub:""),dieSrc:s.n+" with "+(r.dieSrc||r.n),of:r.n,sp:s.n,note:castNote(s,r,k)});
 if(cast){o.ab=k.ab;delete o.abSrc}else o.range="5 ft";
 if(k.more.length)o.xdice=(r.xdice||[]).concat(k.more);
 addFlat(o,s);return o}
/* a cantrip known from two sources is cast with the better ability */
function bestOf(list,sc,a){const by={};list.forEach((s) =>{const ab=s.ab||sc.ab,o=by[s.n];if(!o||mod(a.sc[ab])>o.m)by[s.n]={s:s,ab:ab,m:mod(a.sc[ab])}});return Object.keys(by).map((n) =>{return by[n]})}
registerSheetGroup({id:"weapon-cantrip-rows",group:"spells",phase:"post",order:25,reads:["i.a","i.TLv","q.baseOf","C.spells","C.spellcasting"],writes:["C.attacks"],
 run:function(ctx){const C=ctx.C,Q=ctx.q,a=ctx.i.a,L=ctx.i.TLv,tier=L>=17?4:L>=11?3:L>=5?2:1,list=(C.spells||[]).filter((s) =>{return !s.l&&s.fx&&s.fx.wpn&&s.fx.dmg});if(!list.length||!C.spellcasting)return null;
  const rows=(C.attacks||[]).slice();
  bestOf(list,C.spellcasting,a).forEach((q) =>{const s=q.s,cast=s.fx.wpn==="cast",
    more=s.fx.dmg.filter((p) =>{return p[3]===HIT}).map((p) =>{return {d:partDice(p,tier,q.m),t:p[1],s:s.n,on:1}}).filter((x) =>{return x.d});
   rows.forEach((r) =>{if(fits(rowWeapon(Q,r),r,cast))C.attacks.push(castRow(s,r,{ab:q.ab,sm:q.m,tier:tier,more:more}))})});
  return ctx.patch()}});
