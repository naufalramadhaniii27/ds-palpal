#!/usr/bin/env python3
"""Versatile weapons: the damage with two hands on the attack row, in the weapon card, in the roll and in the PDF. Also the notes under "Other" in the PDF,
the equipment option of the background, and the Bonus Unarmed Strike of a Monk (2024: no Attack action needed).
Part 1: the numbers, by build. Part 2: real clicks on the sheet at 1250 and 390 px.
python3 tests/versatile.py [--root DIR]   Exit 1 on a failure."""
import functools, http.server, os, sys, threading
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


ARR = {"STR": 16, "DEX": 14, "CON": 14, "INT": 10, "WIS": 14, "CHA": 10}


def build(**k):
    a = dict(ARR); a.update(k.pop("ab", {}))
    b = {"name": "Versatile", "species": "Human", "bg": "Soldier", "bgMode": "21", "bg2": "CON", "bg1": "DEX", "cls": "Fighter", "sub": "", "level": 1, "base": a, "arr": dict(a), "method": "array",
         "ch": {}, "src": {"core": True, "tce": True}, "hb": False, "armor": "", "shield": False, "weps": [], "eqC": "A", "eqB": "B", "size": "Medium", "sp": []}
    b.update(k); return b


def gear(*n): return [{"n": x, "q": 1, "eq": True} for x in n]


ROWS = r"""b=>{const m=window.__pdfModelFor(window.__bldSheetFor(b)); return m.weapons.filter(w=>w[0]!=='Unarmed Strike').map(w=>{
 const t=m.attackNotes.filter(x=>x.indexOf('**'+w[0]+'.**')===0)[0]||''; return [w[0],w[2].split(' ')[0],(/Two hands ([^\s.]+)/.exec(t)||[0,''])[1]]})}"""
# name, build, rows [name, damage with one hand, damage with two hands]
CASES = [
    ("Longsword", build(inv=gear("Longsword")), [["Longsword", "1d8+3", "1d10+3"]]),
    ("a Shield takes the second hand", build(inv=gear("Longsword", "Shield")), [["Longsword", "1d8+3", ""]]),
    ("a magic Shield too", build(inv=gear("Longsword", "Sentinel Shield")), [["Longsword", "1d8+3", ""]]),
    ("an Animated Shield hovers", build(inv=gear("Longsword", "Animated Shield")), [["Longsword", "1d8+3", "1d10+3"]]),
    ("the magic bonus stays", build(inv=gear("Longsword, +1")), [["Longsword, +1", "1d8+4", "1d10+4"]]),
    ("Dueling needs one hand; the thrown row has no two hands", build(ch={"fs1": "Dueling"}, inv=gear("Spear")), [["Spear", "1d6+5", "1d8+3"], ["Spear (thrown)", "1d6+3", ""]]),
    ("Monk 1: Martial Arts d6, two hands d8", build(cls="Monk", inv=gear("Spear", "Dagger")), [["Spear", "1d6+3", "1d8+3"], ["Dagger", "1d6+3", ""]]),
    ("Monk 5: Martial Arts d8 is as good as two hands", build(cls="Monk", level=5, sub="Warrior of the Open Hand", inv=gear("Spear")), [["Spear", "1d8+3", ""]]),
    ("a cantrip through the weapon", build(cls="Wizard", level=5, sub="Evoker", ab={"INT": 16}, sp=["True Strike"], inv=gear("Quarterstaff")),
     [["Quarterstaff", "1d6+3", "1d8+3"], ["True Strike (Quarterstaff)", "1d6+3+1d6", "1d8+3+1d6"]]),
    ("a Two-Handed weapon has one number", build(inv=gear("Greatsword")), [["Greatsword", "2d6+3", ""]]),
]
APPLY = """async(o)=>{await window.__bldNeed(); window.__bldOpen&&window.__bldOpen(); await new Promise(r=>setTimeout(r,700)); const b=window.__bldTestB(); Object.assign(b,o); delete b.unset; window.__bldTestSet(b);
 window.__bldClose&&window.__bldClose(); const C=window.__bldSheetFor(b); localStorage.setItem('phb24-builder-v1',JSON.stringify(b)); window.__sheetApply(C,''); return C.name}"""
BGEQ = "b=>window.__bldSheetFor(b).features.filter(g=>/^Background/.test(g.g))[0].items.filter(i=>i.n==='Equipment')[0].d"


def sheet(pg, w):
    pg.evaluate(APPLY, build(cls="Monk", inv=gear("Spear", "Dagger") + [{"n": "Shield", "q": 1, "eq": False}])); pg.wait_for_timeout(2500)
    chip = "()=>[...document.querySelectorAll('#actBody .ap-2h')].map(e=>e.textContent)"
    ok("%d: the chip on the Spear row" % w, pg.evaluate(chip), ["Two hands 1d8+3"])
    pg.evaluate("()=>document.querySelector('#actBody .ap-2h').click()"); pg.wait_for_timeout(1500)
    ok("%d: the popup and its roll button" % w, pg.evaluate("()=>[document.getElementById('sheetTitle').textContent,(document.querySelector('#sheet .mi-rb.pri')||{}).textContent]"), ["Spear: damage with two hands", "Roll 1d8+3"])
    pg.evaluate("()=>document.querySelector('#sheet .mi-rb.pri').click()"); pg.wait_for_timeout(5000)
    v = pg.evaluate("()=>{const e=document.querySelector('#sheet .mi-rres'); return e?parseInt(e.textContent,10):0}")
    ok("%d: the roll is 1d8+3" % w, 4 <= v <= 11, True)
    i = pg.evaluate("()=>window.__sheetState().C.attacks.findIndex(a=>a.n==='Spear')")
    ok("%d: the weapon card" % w, pg.evaluate("i=>{const d=document.createElement('div'); d.innerHTML=window.__miInfo('w:'+i).h; return [...d.querySelectorAll('.dc-cell')].map(c=>c.querySelector('small').textContent+' '+c.querySelector('b').textContent).slice(1,3)}", i),
       ["Damage 1d6+3", "Two hands 1d8+3"])
    ok("%d: Monk 2024, the bonus strike needs no Attack action" % w, pg.evaluate("()=>{const t=document.querySelector('#actBody').textContent; return [/Make one Unarmed Strike, whatever your action was/.test(t),/After the Attack action with a Monk weapon/.test(t)]}"), [True, False])
    pg.evaluate("()=>{const s=window.__sheetState(); s.S.notes=Object.assign({},s.S.notes,{session:'Met Bram',other:'Owes 5 GP'}); s.C.inv.filter(x=>x.n==='Shield')[0].eq=true; window.__sheetRerender()}"); pg.wait_for_timeout(700)
    ok("%d: no chip while the Shield is on" % w, pg.evaluate(chip), [])
    pg.evaluate("()=>{const s=window.__sheetState(); s.C.inv.filter(x=>x.n==='Shield')[0].eq=false; window.__sheetRerender()}"); pg.wait_for_timeout(700)
    m = pg.evaluate("()=>{const m=window.__pdfModelNow(); return [m.attackNotes.filter(t=>/^\\*\\*Spear/.test(t))[0],m.backstory.filter(t=>/^# (Notes|Other)|Bram|Owes/.test(t))]}")
    ok("%d: the PDF: two hands, and the notes under Other" % w, m, ["**Spear.** 5 ft, 20/60 ft. Two hands 1d8+3", ["# Notes", "Met Bram", "# Other", "Owes 5 GP"]])


def main():
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        br = p.chromium.launch()
        for w, h in ((1250, 850), (390, 844)):
            pg = br.new_page(viewport={"width": w, "height": h}); errs = []; pg.set_default_timeout(90000); pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
            pg.goto("http://127.0.0.1:%d/index.html" % s.server_address[1]); pg.wait_for_timeout(2500); pg.evaluate("window.__bldNeed&&window.__bldNeed()"); pg.wait_for_function("typeof window.__bldSheetFor==='function'")
            if w > 600:
                for n, b, want in CASES: ok(n, pg.evaluate(ROWS, b), want)
                ok("background equipment, option B", pg.evaluate(BGEQ, build()), "Option B: 50 GP.")
                ok("background equipment, option A", pg.evaluate(BGEQ, build(eqB="A"))[:10], "Option A: ")
            sheet(pg, w)
            if w > 600:
                pg.evaluate(APPLY, build(cls="Barbarian", inv=gear("Battleaxe"))); pg.wait_for_timeout(2500); pg.evaluate("()=>{const s=window.__sheetState(); s.S.mode={rage:1}; window.__sheetRerender()}"); pg.wait_for_timeout(700)
                ok("Rage: the parts and the total of two hands", pg.evaluate("()=>{const i=window.__sheetState().C.attacks.findIndex(a=>a.n==='Battleaxe'), b=window.__miBd('ad-'+i+'v'); return [b.parts.map(p=>p.l+' '+p.v),b.total]}"), [["Damage die 1d10", "Strength modifier 3", "Rage damage 2"], "1d10+5"])
            ok("%d: no page errors" % w, errs, []); pg.close()
        br.close()
    print("%s" % ("all passed" if not bad else "%d failed" % bad)); sys.exit(1 if bad else 0)


main()
