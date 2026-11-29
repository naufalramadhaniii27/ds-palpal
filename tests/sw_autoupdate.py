"""A waiting new build applies by itself on the next cold start (no toast tap), and not once the player has started using the page.
Hosting form: split dist of build A, then build B (same page, sw.js with another cache name), reload."""
import os, sys, shutil, subprocess, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(ROOT + "/tests/prod_parity.py").read().replace("os.path.abspath(__file__)", repr(ROOT + "/tests/prod_parity.py")); exec(src[:src.index("\nR = []")], globals())
T = tempfile.mkdtemp(prefix="swau-"); D = os.path.join(T, "site"); os.mkdir(D)
def deploy(tag):  # built aside, then moved in, so the browser never fetches a half-written sw.js
    S = os.path.join(T, "stage"); shutil.rmtree(S, ignore_errors=True); os.mkdir(S)
    subprocess.run([sys.executable, ROOT + "/tools/split_dist.py", ROOT + "/index.html", ROOT + "/sw.js", S], check=True, capture_output=True)
    open(os.path.join(S, "sw.js"), "a").write("\n/* build %s */\n" % tag)  # a changed byte makes the browser install a new worker
    for n in ("manifest.webmanifest", "_headers", "img", "icons", "vendor", "data"):
        if os.path.exists(os.path.join(ROOT, n)): os.symlink(os.path.join(ROOT, n), os.path.join(S, n))
    old = os.path.join(T, "old-%s" % tag); os.rename(D, old); os.rename(S, D)
from playwright.sync_api import sync_playwright
deploy("a"); url = serve(D) + "index.html"; bad = 0
ST = "()=>caches.keys().then(k=>navigator.serviceWorker.getRegistration().then(r=>({caches:k.join(','),waiting:!!(r&&r.waiting),ctl:!!navigator.serviceWorker.controller,loads:+sessionStorage.getItem('swau')})))"
def ok(n, c, i=""):
    global bad; bad += not c; print(("ok   " if c else "FAIL ") + n + ("" if c else "  " + str(i)))
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, color_scheme="dark", service_workers="allow")
    c.add_init_script("sessionStorage.setItem('swau',(+sessionStorage.getItem('swau')||0)+1)"); c.add_init_script(seed(ROOT + "/tests/fixtures/yudhi-v3.json"))
    pg = c.new_page(); E = []; pg.on("pageerror", lambda e: E.append(str(e)[:200]))
    pg.goto(url); pg.wait_for_timeout(4000); pg.reload(); pg.wait_for_timeout(3000); s0 = pg.evaluate(ST); ok("build A controls", s0["ctl"], s0)
    deploy("b"); n0 = s0["loads"]
    for i in range(90):
        if i % 30 == 0:
            try: pg.reload()
            except Exception: pass
        # a later cold start tries again if the browser held the first one back
        pg.wait_for_timeout(1000)
        try: s1 = pg.evaluate(ST)
        except Exception: continue  # the page is reloading
        if not s1["waiting"] and s1["loads"] > n0 + 1 + i // 30: break  # one load more than the reloads made here
    pg.wait_for_timeout(6000); s1 = pg.evaluate(ST)  # let the reload that follows the switch finish
    ok("cold start applied build B without a tap", not s1["waiting"] and s1["loads"] > n0 + 1, s1)
    ok("no update toast left", not pg.evaluate("()=>{const t=document.getElementById('pwaUpd');return !!(t&&t.classList.contains('on'))}"))
    deploy("c"); pg.keyboard.press("Shift")
    pg.evaluate("()=>navigator.serviceWorker.getRegistration().then(r=>r.update())"); pg.wait_for_timeout(15000); s2 = pg.evaluate(ST)
    ok("after the player has used the page: toast only, no reload", s2["waiting"] and s2["loads"] == s1["loads"], (s1, s2))
    ok("no page errors", not E, E); b.close()
print("sw_autoupdate:", "FAIL" if bad else "ok"); sys.exit(1 if bad else 0)
