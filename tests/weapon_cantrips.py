#!/usr/bin/env python3
"""Cantrips cast through a weapon (True Strike 2024, Booming Blade, Green-Flame Blade): every active weapon the cantrip can use has its own attack row.
Part 1: the numbers (builder sheet + derived numbers), by class, level, weapon and edition. Part 2: real clicks on the sheet: the roll takes the extra dice,
the cards of the cantrip and of the attack, equipping and unequipping a weapon, the name a player gives to it.
python3 tests/weapon_cantrips.py [--root DIR]   Exit 1 on a failure."""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if "--root" in sys.argv: ROOT = os.path.abspath(sys.argv[sys.argv.index("--root") + 1])
bad = 0


def ok(name, got, want):
    global bad
    if got == want: print("ok  ", name)
    else: bad += 1; print("FAIL", name, "\n     got ", got, "\n     want", want)


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


ARR = {"STR": 10, "DEX": 14, "CON": 13, "INT": 16, "WIS": 12, "CHA": 8}


def build(**k):
    a = dict(ARR); a.update(k.pop("ab", {}))
    b = {"name": "Weapon Cantrip", "species": "Human", "bg": "Soldier", "bgMode": "21", "bg2": "STR", "bg1": "CON", "cls": "Wizard", "sub": "", "level": 1, "base": a, "arr": dict(a), "method": "array",
         "ch": {}, "src": {"core": True, "tce": True}, "hb": False, "armor": "", "shield": False, "weps": [], "eqC": "A", "eqB": "B", "size": "Medium", "sp": ["True Strike"]}
    b.update(k); return b


def gear(*n): return [{"n": x, "q": 1, "eq": True} for x in n]


ROWS = """b=>{const C=window.__bldSheetFor(b),D=window.__deriveFor(C);
 return C.attacks.map((a,i)=>({a:a,d:D.atk[i]})).filter(r=>r.a.sp).map(r=>[r.a.n,r.a.ab,r.d.hit,r.d.dmg,(r.d.x||[]).map(q=>q.d+' '+q.t).join('+'),r.a.range])}"""
# name, build, rows [name, ability, to hit, damage, dice of every hit, range]
CASES = [
    ("level 1: no extra dice, only weapons you are proficient with", build(inv=gear("Dagger", "Quarterstaff", "Longbow")),
     [["True Strike (Dagger)", "INT", 5, "1d4+3", "", "5 ft, 20/60 ft"], ["True Strike (Quarterstaff)", "INT", 5, "1d6+3", "", "5 ft"]]),
    ("level 5: 1d6", build(level=5, sub="Evoker", inv=gear("Dagger")), [["True Strike (Dagger)", "INT", 6, "1d4+3", "1d6 Radiant", "5 ft, 20/60 ft"]]),
    ("level 11: 2d6", build(level=11, sub="Evoker", inv=gear("Dagger")), [["True Strike (Dagger)", "INT", 7, "1d4+3", "2d6 Radiant", "5 ft, 20/60 ft"]]),
    ("level 17: 3d6, an unequipped weapon has no row", build(level=17, sub="Evoker", inv=gear("Dagger") + [{"n": "Mace", "q": 1, "eq": False}]),
     [["True Strike (Dagger)", "INT", 9, "1d4+3", "3d6 Radiant", "5 ft, 20/60 ft"]]),
    ("the magic bonus of the weapon stays; Booming Blade keeps the ability of the weapon", build(cls="Fighter", level=5, sub="Eldritch Knight", ab={"STR": 16}, sp=["True Strike", "Booming Blade", "Green-Flame Blade"], inv=gear("Longsword, +1")),
     [["Booming Blade (Longsword, +1)", "STR", 8, "1d8+5", "1d8 Thunder", "5 ft"], ["Green-Flame Blade (Longsword, +1)", "STR", 8, "1d8+5", "1d8 Fire", "5 ft"], ["True Strike (Longsword, +1)", "INT", 7, "1d8+4", "1d6 Radiant", "5 ft"]]),
    ("a ranged weapon: True Strike yes, Booming Blade no", build(cls="Sorcerer", level=4, sub="Draconic Sorcery", ab={"CHA": 16}, sp=["True Strike", "Booming Blade"], inv=gear("Light Crossbow")),
     [["True Strike (Light Crossbow)", "CHA", 5, "1d8+3", "", "80/320 ft"]]),
    ("a magic weapon with a base weapon", build(cls="Bard", level=5, sub="College of Valor", ab={"CHA": 16}, inv=gear("Flame Tongue (Rapier)")), [["True Strike (Flame Tongue, Rapier)", "CHA", 6, "1d8+3", "1d6 Radiant", "5 ft"]]),
    ("Agonizing Blast on True Strike", build(cls="Warlock", level=5, sub="Fiend Patron", ab={"CHA": 16}, ch={"inv": ["Agonizing Blast"], "invab": ["True Strike"]}, inv=gear("Dagger")), [["True Strike (Dagger)", "CHA", 6, "1d4+6", "1d6 Radiant", "5 ft, 20/60 ft"]]),
    ("2014 rules: True Strike has no attack, Booming Blade has", build(rs="2014", level=5, sub="School of Evocation", src={"phb14": True, "tce": True}, sp=["True Strike", "Booming Blade"], inv=gear("Dagger")),
     [["Booming Blade (Dagger)", "DEX", 5, "1d4+2", "1d8 Thunder", "5 ft"]]),
]
APPLY = """async(o)=>{await window.__bldNeed(); window.__bldOpen&&window.__bldOpen(); await new Promise(r=>setTimeout(r,700)); const b=window.__bldTestB(); Object.assign(b,o); delete b.unset; window.__bldTestSet(b);
 window.__bldClose&&window.__bldClose(); const C=window.__bldSheetFor(b); localStorage.setItem('phb24-builder-v1',JSON.stringify(b)); window.__sheetApply(C,''); return C.name}"""
LIST = "()=>[...document.querySelectorAll('#actBody .arow')].map(r=>r.querySelector('.tx').textContent).filter(t=>/True Strike|Moonfang|Dagger|Mace/.test(t))"


def sheet(pg, w):
    pg.evaluate(APPLY, build(level=5, sub="Evoker", inv=gear("Dagger") + [{"n": "Mace", "q": 1, "eq": False}])); pg.wait_for_timeout(2500)
    ok("%d: Actions rows" % w, pg.evaluate(LIST), ["Dagger", "True Strike (Dagger)"])
    ok("%d: the damage button holds every dice" % w, pg.evaluate("()=>[...document.querySelectorAll('#actBody [data-dmg]')].map(e=>e.getAttribute('data-dmg'))"), ["1d4+3+1d6"])
    pg.evaluate("()=>document.querySelector('#actBody [data-dmg]').click()"); pg.wait_for_timeout(1500)
    ok("%d: the roll button" % w, pg.evaluate("()=>(document.querySelector('#sheet .mi-rb.pri')||{}).textContent"), "Roll 1d4+3+1d6")
    pg.evaluate("()=>document.querySelector('#sheet .mi-rb.pri').click()"); pg.wait_for_timeout(5000)
    v = pg.evaluate("()=>{const e=document.querySelector('#sheet .mi-rres'); return e?parseInt(e.textContent,10):0}")
    ok("%d: one roll adds up weapon dice, modifier and extra dice" % w, 5 <= v <= 13, True)
    i = pg.evaluate("()=>window.__sheetState().C.spells.findIndex(s=>s.n==='True Strike')")
    ok("%d: the card of the cantrip lists the attack" % w, "Dagger" in (pg.evaluate("i=>{const d=document.createElement('div'); d.innerHTML=window.__miInfo('sp:'+i).h; return [...d.querySelectorAll('[data-info^=\"w:\"]')].map(b=>b.textContent).join('|')}", i) or ""), True)
    ok("%d: the Spells tab shows the attack" % w, pg.evaluate("i=>{const r=document.querySelector('#spBody [data-info=\"sp:'+i+'\"]'); return r?[r.querySelector('.sp-hd').textContent,r.querySelector('.speff').firstChild.textContent]:null}", i), ["+6", "1d4+3+1d6"])
    for eq, want in ((True, ["Mace", "Dagger", "True Strike (Mace)", "True Strike (Dagger)"]), (False, ["Dagger", "True Strike (Dagger)"])):
        pg.evaluate("()=>document.querySelector('.ichk[data-ieqs=\"Mace\"]').click()"); pg.wait_for_timeout(2500)
        ok("%d: Mace %s" % (w, "equipped" if eq else "unequipped"), sorted(pg.evaluate(LIST)), sorted(want))
    pg.evaluate("()=>{const s=window.__sheetState(); s.S.cust={'i:Dagger':{nm:'Moonfang'}}; window.__sheetRerender()}"); pg.wait_for_timeout(700)
    ok("%d: the name you give the weapon" % w, pg.evaluate(LIST), ["Moonfang", "True Strike (Moonfang)"])


def main():
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        br = p.chromium.launch()
        for w, h in ((1250, 850), (390, 844)):
            pg = br.new_page(viewport={"width": w, "height": h}); errs = []; pg.set_default_timeout(90000); pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
            pg.goto("http://127.0.0.1:%d/index.html" % s.server_address[1]); pg.wait_for_timeout(2500); pg.evaluate("window.__bldNeed&&window.__bldNeed()"); pg.wait_for_function("typeof window.__bldSheetFor==='function'")
            if w > 600:
                for n, b, want in CASES: ok(n, pg.evaluate(ROWS, b), want)
            sheet(pg, w); ok("%d: no page errors" % w, errs, []); pg.close()
        br.close()
    print("%s" % ("all passed" if not bad else "%d failed" % bad)); sys.exit(1 if bad else 0)


main()
