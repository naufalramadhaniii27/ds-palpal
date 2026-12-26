"""Actions of a cleric on the sheet, by real clicks: casts that change your own sheet (Shield, Aid, Death Ward, False Life, Vampiric Touch), Grave Domain (RHW),
Divine Spark, Turn Undead, Howl (Lupin), Inspiring Leader, the concentration row, rests, the names a player gives to items, and the hotbar.
python3 tests/cleric_actions.py [--root DIR]   Screens 1250x850 and 390x844. Exit 1 on a failure."""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if "--root" in sys.argv: ROOT = os.path.abspath(sys.argv[sys.argv.index("--root") + 1])
import functools, http.server, threading
from playwright.sync_api import sync_playwright


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def serve():
    s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, "http://127.0.0.1:%d/index.html" % s.server_address[1]


BUILD = """async(o)=>{await window.__bldNeed(); window.__bldOpen&&window.__bldOpen(); await new Promise(r=>setTimeout(r,700)); const b=window.__bldTestB();
 Object.assign(b,{name:'Test Cleric',mc:[],size:'Medium',method:'point',base:{STR:8,DEX:14,CON:15,INT:8,WIS:15,CHA:10},pk:{},inv:[]},o); b.src=Object.assign({},b.src,{rhw:true}); delete b.unset; window.__bldTestSet(b);
 const C=window.__bldSheetFor(b); localStorage.setItem('phb24-builder-v1',JSON.stringify(b)); window.__sheetApply(C,''); return JSON.stringify({ab:C.abilities,sp:(C.spells||[]).map(s=>[s.n,s.ct,s.r])})}"""
GRAVE = {"rs": "2024", "cls": "Cleric", "sub": "Grave Domain", "level": 7, "species": "Lupin", "bg": "Sage", "bgMode": "21", "bg2": "WIS", "bg1": "CON",
         "ch": {"clsk": ["Insight", "Medicine"], "spsk": ["Perception"], "p1opt": "Thaumaturge", "feat4": {"feat": "Inspiring Leader", "a1": "WIS"}, "p7opt": "Potent Spellcasting"},
         "pk": {"mi0": {"c": ["Mind Sliver", "Minor Illusion"], "s": ["Shield"], "ab": "WIS"}},
         "sp": ["Sacred Flame", "Toll the Dead", "Guidance", "Healing Word", "Aid", "Lesser Restoration", "Spirit Guardians", "Prayer of Healing"],
         "inv": [{"n": "Enspelled Armor (level 2 or 3 spell) (Half Plate Armor)", "q": 1, "eq": True, "pk": ["Mass Healing Word"]}]}
ARMOR = "i-enspelled-armor-level-2-or-3-spell-half-plate-armor"
bad = 0


def ok(name, cond, info=""):
    global bad; bad += not cond
    print(("ok   " if cond else "FAIL ") + name + ("" if cond else "  " + str(info)[:500]), flush=True)


class Sheet:
    def __init__(s, pg): s.pg = pg
    def js(s, code, arg=None): return s.pg.evaluate(code, arg)
    def wait(s, ms=700): s.pg.wait_for_timeout(ms)
    def reset(s, **o):
        s.js("(o)=>{const x=document.querySelector('#sheet [data-close]');if(x&&document.getElementById('sheet').classList.contains('on'))x.click();document.querySelectorAll('.ask').forEach(e=>e.remove());const S=window.__sheetState().S;for(const k of ['conc','sit','lastDmg','aid','hpMod','combos','ccur','cdn'])delete S[k];Object.assign(S,{used:{},ds:[0,0],cond:{},tmp:0,hp:window.__D().hpmax},{});window.__sheetRerender();Object.assign(S,o);window.__sheetRerender()}", o); s.wait(500)
    def st(s): return s.js("()=>{const S=window.__sheetState().S,D=window.__D();return {hp:S.hp,tmp:S.tmp,used:S.used||{},on:(S.sit&&S.sit.on)||{},conc:S.conc?S.conc.n:'',aid:S.aid||0,mod:S.hpMod||0,max:D.hpmax,ac:D.ac}}")
    def open(s, spec): s.js("(k)=>{const b=document.createElement('button');b.setAttribute('data-info',k);document.body.appendChild(b);b.click();b.remove()}", spec); s.wait()
    def spell(s, n): s.open("sp:%d" % s.js("(n)=>window.__sheetState().C.spells.findIndex(x=>x.n===n)", n))
    def feat(s, n): s.open(s.js("(n)=>{const F=window.__sheetState().C.features;for(let g=0;g<F.length;g++)for(let i=0;i<F[g].items.length;i++)if(F[g].items[i].n===n)return 'f:'+g+'.'+i;return ''}", n))
    def text(s, sel="#sheetBody"): return s.js("(q)=>{const e=document.querySelector(q);return e?e.innerText.replace(/\\s+/g,' '):''}", sel)
    def tap(s, sel, ms=700):
        r = s.js("(q)=>{const b=[...document.querySelectorAll(q)].filter(e=>e.offsetParent!==null)[0];if(!b)return 'none';if(b.disabled)return 'off';b.click();return 'ok'}", sel); s.wait(ms); return r
    def act(s, a, v=None): return s.tap('[data-mact="%s"]%s' % (a, "" if v is None else '[data-mv="%s"]' % v), 2600)
    def typed(s, k, v): s.js("([k,v])=>{const i=document.querySelector('[data-mrin=\"'+k+'\"]');i.value=v}", [k, v])
    def toast(s): return s.text("#toast")
    def answer(s, yes=True): return s.tap(".ask [data-yes]" if yes else ".ask [data-alt]")
    def hit(s, n): s.js("(n)=>{document.getElementById('hpAmt').value=String(n);document.getElementById('dmgBtn').click()}", n); s.wait(1300)
    def gone(s, sel):  # up to 4 seconds: the box fades out, and a busy machine is slow
        for _ in range(20):
            if not s.js("(q)=>!!document.querySelector(q)", sel): return True
            s.wait(200)
        return False
    def undo(s): s.tap("#toast [data-undo]", 900)


def play(s, tag):
    t = lambda n: tag + " " + n
    # ---- Shield
    s.reset(); ac = s.st()["ac"]; s.spell("Shield"); s.tap("#sheetBody [data-cast][data-ck^='s1']"); x = s.st()
    ok(t("Shield: +5 AC after the cast"), x["ac"] == ac + 5 and x["used"].get("s1") == 1, x)
    s.undo(); ok(t("Shield: Undo takes the cast and the AC back"), s.st()["ac"] == ac and not s.st()["used"].get("s1"), s.st())
    s.spell("Shield"); s.tap("#sheetBody [data-cast][data-ck^='s1']"); s.js("()=>{const b=document.querySelector('[data-sit=turn]');b&&b.click()}"); s.wait()
    ok(t("Shield: New turn ends it"), s.st()["ac"] == ac, s.st())
    # ---- Death Ward
    s.reset(); s.spell("Death Ward"); s.tap("#sheetBody [data-cast]"); ok(t("Death Ward: asks who has it, without Cancel"), s.js("()=>document.querySelectorAll('.ask button').length") == 2)
    s.answer(); s.hit(500); x = s.st(); ok(t("Death Ward: 1 Hit Point instead of 0, then it ends"), x["hp"] == 1 and not x["on"].get("deathward") and "Death Ward" in s.toast(), [x, s.toast()])
    s.hit(5); ok(t("Death Ward: the next drop goes to 0"), s.st()["hp"] == 0, s.st())
    # ---- Sentinel at Death's Door
    k = "x-sentinel-at-death-s-door"; s.reset(); m = s.st()["max"]; s.js("()=>{document.getElementById('hpAmt').value='23'}"); s.act("halve", "0"); x = s.st()
    ok(t("Sentinel: a typed hit is halved and spends a use"), x["hp"] == m - 11 and x["used"].get(k) == 1, x)
    s.undo(); ok(t("Sentinel: one Undo for the hit and the use"), s.st()["hp"] == m and not s.st()["used"].get(k), s.st())
    s.reset(conc={"n": "Spirit Guardians", "l": 3}, hp=30); s.hit(44); a = s.st(); s.act("halve", "0"); x = s.st()
    ok(t("Sentinel after the hit: 0 HP and lost Concentration come back"), a["hp"] == 0 and a["conc"] == "" and x["hp"] == 8 and x["conc"] == "Spirit Guardians", [a, x])
    s.reset(hp=30, sit={"on": {"deathward": 1}, "used": {}, "v": {}}); s.hit(44); s.act("halve", "0"); x = s.st()
    ok(t("Sentinel after the hit: Death Ward stays"), x["hp"] == 8 and x["on"].get("deathward") == 1, x)
    # ---- healing
    s.reset(hp=10); s.spell("Healing Word"); ok(t("Healing Word: 12 on a creature at 0 Hit Points (Circle of Mortality)"), "12, no roll" in s.text(), s.text()[:600])
    s.typed("sh", "3 4"); s.act("sheal"); x = s.st(); ok(t("Healing Word: typed 3 and 4 heal 11 and spend a slot"), x["hp"] == 21 and x["used"].get("s1") == 1, x)
    s.undo(); ok(t("Healing Word: one Undo for the slot and the healing"), s.st()["hp"] == 10 and not s.st()["used"].get("s1"), s.st())
    s.spell("Healing Word"); s.tap("[data-sstep$='|1']"); ok(t("slot stepper and effect level move together"), "level 2 slot" in s.text(".spstep-v") and "Lvl 2" in s.text(".splv") and "4d4" in s.text(".mact"), [s.text(".spstep-v"), s.text(".splv")])
    i = s.js("()=>window.__sheetState().C.spells.findIndex(x=>x.n==='Mass Healing Word')"); s.reset(hp=10); s.js("(i)=>document.querySelector('[data-qcast=\"'+i+'\"]').click()", i); s.wait()
    ok(t("Mass Healing Word from the list opens its roll panel first"), "Others only" in s.text().replace("OTHERS ONLY", "Others only") and not s.st()["used"].get(ARMOR), s.text()[:300])
    s.typed("sh", "1 2"); s.act("sheal"); x = s.st(); ok(t("Mass Healing Word: heals you and shows the others, one charge"), x["hp"] == 17 and x["used"].get(ARMOR) == 1 and "or 12 if it was at 0" in s.toast(), [x, s.toast()])
    # ---- Channel Divinity
    s.reset(); s.feat("Channel Divinity"); s.typed("spark", "8 8"); s.act("spark", "dmg"); ok(t("Divine Spark damage: 20, half 10, one use"), "20 Necrotic or Radiant damage, 10 on a success" in s.toast() and s.st()["used"].get("r-channel-divinity") == 1, s.toast())
    s.act("spark", "zero"); ok(t("Divine Spark on a creature at 0 Hit Points: 20 without a roll"), "regains 20 Hit Points" in s.toast(), s.toast())
    s.typed("sear", "1 2 3 4"); s.act("turnud"); ok(t("Turn Undead: DC and Sear Undead total"), "DC 15" in s.toast() and "10 Radiant" in s.toast() and s.st()["used"].get("r-channel-divinity") == 3, s.toast())
    ok(t("no uses left: the buttons are off"), s.act("turnud") == "off")
    # ---- Path to the Grave, Howl, Pull of Death
    s.reset(); s.feat("Path to the Grave"); s.act("sitdo", "on:pathgrave"); x = s.st(); ok(t("Path to the Grave: on, one Channel Divinity"), x["on"].get("pathgrave") == 1 and x["used"].get("r-channel-divinity") == 1, x)
    row = s.js("()=>[...document.querySelectorAll('#actBody .sit-d')].map(e=>e.innerText.replace(/\\s+/g,' '))"); ok(t("Actions: Path +7 and Pull of Death 1d4 rows"), any("Path" in r and " 7 " in r for r in row) and any("Pull of Death" in r and "1d4" in r for r in row), row)
    s.act("sitdo", "used:pathgrave"); ok(t("Path to the Grave: the hit adds 7 and ends it"), "7 extra" in s.toast() and not s.st()["on"].get("pathgrave"), s.toast())
    s.feat("Howl"); ok(t("Howl: DC 14 in the text and the panel, no second Use button"), s.text().count("DC 14") >= 2 and s.js("()=>!document.querySelector('#sheetBody [data-usef$=\"|-1\"]')"), s.text()[:500])
    s.act("sitdo", "on:howl"); ok(t("Howl: on and one use spent"), s.st()["on"].get("howl") == 1 and s.st()["used"].get("x-howl") == 1, s.st())
    # ---- False Life, Vampiric Touch, Aid
    s.reset(); s.spell("False Life"); s.typed("flife", "2 3"); s.act("flife"); x = s.st(); ok(t("False Life: cast, rolled and applied in one tap"), x["tmp"] == 9 and x["used"].get("s1") == 1, x)
    s.reset(hp=20); s.spell("Vampiric Touch"); s.js("()=>{document.querySelector('[data-drain]').value='31'}"); s.act("drain"); ok(t("Vampiric Touch: half of 31 comes back"), s.st()["hp"] == 35, s.st())
    s.reset(); m = s.st()["max"]; s.spell("Aid"); s.tap("[data-sstep$='|1']"); s.tap("[data-sstep$='|1']"); s.tap("#sheetBody [data-cast]"); s.answer(); x = s.st(); ok(t("Aid at level 4 on you: +15"), x["max"] == m + 15 and x["hp"] == m + 15 and x["used"].get("s4") == 1, x)
    s.open("spx:1"); s.tap('[data-spxdo="aid:3"]'); ok(t("Aid does not add up with a weaker Aid"), s.st()["max"] == m + 15, s.st())
    # ---- rests
    s.js("()=>{const S=window.__sheetState().S;S.conc={n:'Spirit Guardians',l:3};S.sit={on:{shieldsp:1},used:{},v:{}};window.__sheetRerender()}"); s.wait(400)
    def rest(kind):
        s.js("(k)=>window.__openRest(k)", kind); s.wait(); on = s.js("()=>{const c=document.querySelector('[data-rboon]');return !!c&&c.checked}"); s.js("()=>document.querySelector('#restDlg .slidec button').focus()"); s.pg.keyboard.press("Enter"); s.wait(1700); return on
    on = rest("short"); x = s.st(); ok(t("Short Rest: Inspiring Leader 11, Shield and the 10 minute spell end, Aid stays"), on and x["tmp"] == 11 and x["conc"] == "" and x["ac"] == ac and x["aid"] == 15, [on, x])
    rest("long"); x = s.st(); ok(t("Long Rest: Aid ends, Inspiring Leader again"), x["max"] == m and x["hp"] == m and x["tmp"] == 11 and x["aid"] == 0, x)
    # ---- concentration question
    s.reset(conc={"n": "Spirit Guardians", "l": 3}); r = s.js("()=>[...document.querySelectorAll('#actBody .arow')].map(e=>e.innerText.replace(/\\s+/g,' ')).filter(t=>/Spirit Guardians/.test(t))"); ok(t("Actions: the running spell has a damage row"), len(r) == 1 and "3d8" in r[0] and "DC 15" in r[0], r)
    s.hit(12); s.answer(); ok(t("the roll box closes with the answer"), s.gone(".mi-cp"))
    # ---- names, rows, hotbar
    s.js("(k)=>{const S=window.__sheetState().S;S.cust=Object.assign({},S.cust,{['i:'+k]:{nm:'Moon Plate'}});window.__sheetRerender()}", GRAVE["inv"][0]["n"]); s.wait(500)
    ok(t("the player's item name in Limited Use, the spell list and the cast button"), "Moon Plate" in s.js("()=>[...document.querySelectorAll('#lu .rs-h')].map(e=>e.innerText).join('|')") and "Moon Plate" in s.js("()=>[...document.querySelectorAll('#spBody .sp-s')].map(e=>e.textContent).join('|')"))
    s.open("it:0"); ok(t("item card: a row that opens the spell"), "Cast Mass Healing Word" in s.text(), s.text()[-300:])
    u = s.js("()=>[...document.querySelectorAll('#actBody .arow')].map(e=>e.innerText.replace(/\\s+/g,' ')).filter(x=>/Unarmed/.test(x))"); ok(t("Lupin: one Unarmed Strike, Slashing, damage as one number"), len(u) == 1 and " 0 " in u[0] and "slashing" in u[0].lower(), u)
    c = s.js("()=>window.__sheetState().C.spells.filter(x=>x.n==='Spare the Dying').map(x=>[x.ct,x.r])"); ok(t("Spare the Dying: Bonus Action, 30 ft"), c == [["Bonus Action", "30 ft"]], c)
    e = s.js("()=>{const i=window.__sheetState().C.spells.findIndex(x=>x.n==='Lesser Restoration');return document.querySelector('.sp-r[data-info=\"sp:'+i+'\"] .sp-e').textContent}"); ok(t("Lesser Restoration: no condition in the Effect column"), e == "Utility", e)
    s.reset(); s.wait(500); h = s.js("()=>[...document.querySelectorAll('.xhot-i')].map(b=>b.innerText.replace(/\\s+/g,' '))"); ok(t("hotbar: save cantrips first, fists last"), len(h) > 2 and "DC 15" in h[0] and "Unarmed" in h[-1], h)
    # ---- combo steps run the feature
    s.js("()=>{const S=window.__sheetState().S;S.combos=[{n:'Boss',a:'sp:Spirit Guardians',b:'ft:Path to the Grave|Path to the Grave',r:\"ft:Sentinel at Death's Door|Sentinel at Death's Door\"}];S.ccur=0;window.__sheetRerender()}"); s.tap("[data-combat]") if s.js("()=>!!document.querySelector('[data-combat]')") else s.js("()=>[...document.querySelectorAll('button')].filter(b=>/^combat view$/i.test(b.innerText.trim()))[0].click()"); s.wait()
    s.tap('[data-cmbfoc="b"]'); s.tap('[data-cmbuse="b"]', 1200); ok(t("combo: Path to the Grave turns its curse on"), s.st()["on"].get("pathgrave") == 1 and s.st()["used"].get("r-channel-divinity") == 1, s.st())
    ok(t("Combat View: cantrips under Attacks"), "Toll the Dead" in s.text(".cbas"), s.text(".cbas"))


srv, url = serve()
with sync_playwright() as p:
    br = p.chromium.launch()
    for w, h in ((1250, 850), (390, 844)):
        cx = br.new_context(viewport={"width": w, "height": h}, has_touch=w < 600); pg = cx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
        pg.goto(url); pg.evaluate("()=>localStorage.clear()"); pg.reload(); pg.wait_for_function("()=>!!window.__bldFuzz&&!!window.__sheetApply", timeout=120000)
        pg.evaluate(BUILD, GRAVE); pg.wait_for_timeout(2500); pg.reload(); pg.wait_for_function("()=>!!window.__sheetState&&!!window.__D", timeout=120000); pg.wait_for_timeout(3500)
        v = pg.query_selector("[data-hview]")
        if v and v.is_visible(): v.click(); pg.wait_for_timeout(1800)
        play(Sheet(pg), "%dx%d" % (w, h)); ok("%dx%d no page errors" % (w, h), not errs, errs); cx.close()
    br.close()
srv.shutdown(); print("%d failed" % bad); sys.exit(1 if bad else 0)
