import os, json
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":390,"height":844})
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(700)
    for mode,secs,cap in [("daily",1100,"jack"),("campaign",1100,"bram"),("endless",1100,"lina")]:
        pg.evaluate("IS.debug.resetMeta()")
        r=pg.evaluate("([s,c,m])=>IS.debug.autoplay(s,c,m,0)",[secs,cap,mode])
        print(mode, {k:r.get(k) for k in ("screen","zone","kills","time","lastBoss")}, "mods", pg.evaluate("()=>IS.S.mods?Object.keys(IS.S.mods):null"))
    print("daily meta", pg.evaluate("({best:D.M.daily.best, key:D.M.daily.key})"))
    print("errs",errs[:3])
    b.close()
