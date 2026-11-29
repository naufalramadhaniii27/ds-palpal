"""Refresh and Log out buttons (More menu on a phone, header on a desktop), hosting form with the service worker.
Refresh takes a waiting build and reloads; Log out saves, asks when changes are not backed up, then goes to the Access logout."""
import os, sys, shutil, subprocess, tempfile, json
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(ROOT + "/tests/prod_parity.py").read().replace("os.path.abspath(__file__)", repr(ROOT + "/tests/prod_parity.py")); exec(src[:src.index("\nR = []")], globals())
OUT = os.environ.get("SHOTS") or os.path.join(ROOT, "tests", "out", "account_buttons"); os.makedirs(OUT, exist_ok=True)
T = tempfile.mkdtemp(prefix="acct-"); D = os.path.join(T, "site"); os.mkdir(D)
def deploy(tag):  # built aside, then moved in, so the browser never fetches a half-written sw.js
    S = os.path.join(T, "stage"); shutil.rmtree(S, ignore_errors=True); os.mkdir(S)
    subprocess.run([sys.executable, ROOT + "/tools/split_dist.py", ROOT + "/index.html", ROOT + "/sw.js", S], check=True, capture_output=True)
    open(os.path.join(S, "sw.js"), "a").write("\n/* build %s */\n" % tag)  # a changed byte makes the browser install a new worker
    for n in ("manifest.webmanifest", "_headers", "img", "icons", "vendor", "data"):
        if os.path.exists(os.path.join(ROOT, n)): os.symlink(os.path.join(ROOT, n), os.path.join(S, n))
    old = os.path.join(T, "old-%s" % tag); os.rename(D, old); os.rename(S, D)
bad = 0
def ok(n, c, i=""):
    global bad; bad += not c; print(("ok   " if c else "FAIL ") + n + ("" if c else "  " + str(i)[:600]))
EXPIRED = [False]
def api(route):  # signed in; uploads fail, so every character stays "not backed up"
    u = route.request.url
    if EXPIRED[0]: return route.fulfill(status=302, headers={"location": "https://team.cloudflareaccess.com/login"})
    if "/api/me" in u: return route.fulfill(status=200, content_type="application/json", body=json.dumps({"id": "u1", "mode": "normal"}))
    if route.request.method == "GET" and u.split("?")[0].endswith("/api/chars"): return route.fulfill(status=200, content_type="application/json", body='{"chars":[]}')
    return route.fulfill(status=500, content_type="application/json", body='{"error":"down"}')
BTN = """(id)=>{const b=document.getElementById(id);if(!b)return null;const r=b.getBoundingClientRect();return {vis:!b.hidden&&r.width>0&&r.height>0,h:r.height,w:r.width,name:b.getAttribute('aria-label')||b.textContent.trim()}}"""
def open_sheet(pg):
    pg.click("[data-hview]", timeout=15000); pg.wait_for_timeout(2500)
def wait_sync(pg):
    for i in range(30):
        if pg.evaluate("()=>!!(window.__sync&&window.__sync.me)"): return True
        pg.wait_for_timeout(500)
from playwright.sync_api import sync_playwright
deploy("a"); base = serve(D); url = base + "index.html"
with sync_playwright() as p:
    b = p.chromium.launch()
    for vw, vh, mob in ((390, 844, True), (1440, 900, False)):
        c = b.new_context(viewport={"width": vw, "height": vh}, has_touch=mob, is_mobile=mob, color_scheme="dark", service_workers="allow")
        c.add_init_script("try{localStorage.getItem('cs-skin')||localStorage.setItem('cs-skin','ddb')}catch(e){}")
        c.add_init_script(seed(ROOT + "/tests/fixtures/yudhi-v3.json")); c.route("**/api/**", api)
        c.route("**/cdn-cgi/access/logout", lambda r: r.fulfill(status=200, content_type="text/html", body="<p>logged out</p>"))
        pg = c.new_page(); E = []; pg.on("pageerror", lambda e: E.append(str(e)[:200])); tag = "%dx%d" % (vw, vh)
        pg.goto(url); pg.wait_for_timeout(4000); pg.reload(); pg.wait_for_timeout(3000); open_sheet(pg)
        ok(tag + " sync signed in (mock)", wait_sync(pg)); pg.wait_for_timeout(500)
        if pg.evaluate("()=>{const r=document.getElementById('refreshBtn').getBoundingClientRect();return r.width===0}"): pg.click("#moreBtn"); pg.wait_for_timeout(400)
        for id, word in (("refreshBtn", "Refresh"), ("logoutBtn", "Log out")):
            x = pg.evaluate(BTN, id); ok("%s %s visible, labelled, 44px" % (tag, id), x and x["vis"] and word in x["name"] and x["h"] >= 44 and x["w"] >= 44, x)
        pg.screenshot(path=os.path.join(OUT, "buttons-%s.png" % tag))
        if pg.evaluate("()=>document.getElementById('moreMenu').classList.contains('open')"): pg.click("#moreBtn"); pg.wait_for_timeout(300)
        EXPIRED[0] = True; pg.evaluate("()=>{window.__sync.busy=false;window.__syncRun('show')}"); pg.wait_for_timeout(2000); EXPIRED[0] = False
        x = pg.evaluate("()=>[...document.querySelectorAll('.sy-b.sy-in')].map(b=>{const r=b.getBoundingClientRect();return {t:b.textContent.trim(),h:r.height,vis:r.width>0}}).filter(o=>o.vis)")
        ok(tag + " expired session: labelled Sign in button", x and x[0]["t"] == "Sign in" and x[0]["h"] >= 44, x)
        pg.screenshot(path=os.path.join(OUT, "signin-%s.png" % tag))
        # Refresh: a waiting build is taken and the page reloads into it
        deploy("b" + tag); pg.evaluate("()=>{window.__acctOld=1}")
        if not pg.evaluate("()=>{const r=document.getElementById('refreshBtn').getBoundingClientRect();return r.width>0}"): pg.click("#moreBtn"); pg.wait_for_timeout(300)
        pg.click("#refreshBtn")
        for i in range(40):
            pg.wait_for_timeout(300)
            try:
                if pg.evaluate("()=>!window.__acctOld&&document.body.innerText.includes('Updated to the latest version')"): break
            except Exception: pass
        st = pg.evaluate("()=>navigator.serviceWorker.getRegistration().then(r=>({old:!!window.__acctOld,waiting:!!(r&&r.waiting),toast:document.body.innerText.includes('Updated to the latest version')}))")
        ok(tag + " Refresh reloads into the new build and says so", not st["old"] and not st["waiting"] and st["toast"], st)
        pg.screenshot(path=os.path.join(OUT, "refreshed-%s.png" % tag))
        # Log out: changes are not backed up, so it asks first; characters stay on the device
        ok(tag + " sync after refresh", wait_sync(pg)); pg.wait_for_timeout(500)
        if not pg.evaluate("()=>{const r=document.getElementById('logoutBtn').getBoundingClientRect();return r.width>0}"): pg.click("#moreBtn"); pg.wait_for_timeout(300)
        pg.click("#logoutBtn"); pg.wait_for_timeout(2500)
        ok(tag + " unsynced changes: asks before logging out", pg.locator(".ask").count() == 1 and "/cdn-cgi/" not in pg.url, pg.url)
        pg.screenshot(path=os.path.join(OUT, "logout-ask-%s.png" % tag))
        n_before = pg.evaluate("()=>Object.keys(JSON.parse(__store.getItem('cs-roster-v1')||'{\"chars\":{}}').chars||{}).length")
        pg.locator(".ask button", has_text="Log out").click(); pg.wait_for_timeout(2000)
        ok(tag + " goes to the Access logout", pg.url.endswith("/cdn-cgi/access/logout"), pg.url)
        pg.goto(url); pg.wait_for_timeout(4000)
        n_after = pg.evaluate("()=>Object.keys(JSON.parse(__store.getItem('cs-roster-v1')||'{\"chars\":{}}').chars||{}).length")
        ok(tag + " characters stay on the device", n_after == n_before, (n_before, n_after))
        ok(tag + " no page errors", not E, E); c.close()
    b.close()
print("account_buttons:", "FAIL" if bad else "ok"); sys.exit(1 if bad else 0)
