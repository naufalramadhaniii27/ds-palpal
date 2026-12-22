#!/usr/bin/env python3
"""Labels and short texts that readers check against the book.
  book    every official subclass and background outside the Player's Handbook names its own book ("RHW, Grave Domain 3", not "PHB-2024, Grave Domain 3")
  twin    a subclass name that two books share shows the feature table and texts of the book that is on (Swashbuckler: XGE and WoW)
  uses    an action that spends Channel Divinity shows those uses (Path to the Grave)
  spell   the save column of a 2024 spell names a save its full text asks for, and no short text speaks of diseases (2014)
python3 tests/text_labels.py"""
import os, sys
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = r"""()=>{const bad=[];let n=0;const T={};WX.src.forEach(q=>T[q.id]=q);const tag=q=>q.id==='phb14'?'PHB-2014':q.tag||q.id;
 const sheet=(rs,src,o)=>{const t=JSON.parse(JSON.stringify(window.__bldTestB()));t.src={core:true,dmg:true};t.src[src]=true;Object.assign(t,{rs,species:'Human',bg:'Sage',level:20,cls:'Fighter',sub:'',mc:[]},o);return window.__bldSheetFor(t)};
 const group=(C,g)=>((C.features||[]).filter(x=>x.g===g)[0]||{items:[]}).items,ed=(q,x)=>q.legacy||/\(2014\)$/.test(x)?'2014':'2024',book=i=>String(i.s||'').split(',')[0];
 WXS.forEach(s=>{const q=T[s.src];if(!q||q.tp)return;const C=sheet(ed(q,s.name),s.src,{cls:s.cls,sub:s.name}),L=group(C,s.cls+' Subclass: '+s.name);n++;
  if(!L.length||L.some(i=>book(i)!==tag(q)))bad.push(['book',s.cls,s.name,L.map(book)[0],'want',tag(q)]);
  L.forEach(i=>{if(!/^Channel Divinity: |\bspend one use of Channel Divinity\b/.test(i.n+' '+(i.full||'')))return;(C.acts||[]).filter(a=>a.f===i.n).forEach(a=>{n++;if(!a.u)bad.push(['uses',s.name,i.n])})})});
 Object.keys(WXBG).forEach(id=>{const q=T[id];if(!q||q.tp)return;Object.keys(WXBG[id]).forEach(b=>{n++;const L=group(sheet(ed(q,b),id,{bg:b}),'Background: '+b);if(!L.length||L.some(i=>book(i)!==tag(q)))bad.push(['book',b,L.map(book)[0],'want',tag(q)])})});
 const flat=s=>String(s||'').replace(/\s+/g,' ');
 [['Rogue','Swashbuckler','xge','2014'],['Rogue','Swashbuckler','twow','2024'],['Rogue','Swashbuckler','xge','2014'],['Ranger','Freerunner','tsdm','2024'],['Ranger','Freerunner','tvss14','2014']].forEach(([cls,sub,src,rs])=>{n++;
  const x=WXS.filter(w=>w.name===sub&&w.src===src)[0],L=group(sheet(rs,src,{cls,sub}),cls+' Subclass: '+sub),want=x.arr.map(f=>f[1]).filter((f,i,a)=>a.indexOf(f)===i);
  if(L.map(i=>i.n).join('|')!==want.join('|'))bad.push(['twin',sub,src,L.map(i=>i.n).join(', ')]);
  L.forEach(i=>{const f=x.full[sub+'|'+i.n];if(f&&flat(i.full).slice(0,60)!==flat(f).slice(0,60))bad.push(['twin text',sub,src,i.n])})});
 const AB={STR:'Strength',DEX:'Dexterity',CON:'Constitution',INT:'Intelligence',WIS:'Wisdom',CHA:'Charisma'};
 SPELLS.forEach(r=>{const f=SPELL_FULL[r[0]];if(!f)return;n++;if(AB[r[10]]&&!new RegExp(AB[r[10]]+' sav').test(f))bad.push(['spell save',r[0],r[10]]);if(/disease/i.test(r[11])&&!/disease/i.test(f))bad.push(['spell text',r[0],r[11]])});
 return {n,bad}}"""
with sync_playwright() as p:
    br = p.chromium.launch(); pg = br.new_page(); pg.set_default_timeout(300000); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
    pg.goto("file://" + ROOT + "/index.html"); pg.wait_for_timeout(1500)
    pg.evaluate("()=>window.__bldNeed()")
    pg.wait_for_function("()=>typeof window.__bldSheetFor==='function'")
    r = pg.evaluate(JS); br.close()
for b in r["bad"][:60]: print("  WRONG", b)
print("text_labels: %d checks, %d wrong, page errors %s" % (r["n"], len(r["bad"]), errs[:2]))
sys.exit(1 if r["bad"] or errs else 0)
