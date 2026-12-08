import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":390,"height":844},device_scale_factor=3)
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(700)
    pg.evaluate("IS.debug.meta(1500); IS.debug.start('campaign','jack')")
    pg.wait_for_timeout(3200)
    pg.evaluate("IS.debug.skipLevels(); IS.debug.move(0,0)")
    for x,y,t in [(0,150,'galleon'),(-165,40,'sloop'),(170,-10,'sloop'),(50,-170,'barge')]:
        pg.evaluate("([x,y,t])=>IS.debug.spawnAt(t,x,y)",[x,y,t])
    pg.wait_for_timeout(500)
    print("before kill", pg.evaluate("()=>IS.S.enemies.filter(e=>!e.dead).map(e=>e.type+':'+Math.round(e.x)+','+Math.round(e.y))"))
    pg.evaluate("IS.debug.move(0,0); IS.debug.killAll()")
    pg.wait_for_timeout(420)
    pg.evaluate("IS.S.paused=true")
    print("dead", pg.evaluate("()=>IS.S.enemies.filter(e=>e.dead).map(e=>e.type+' '+Math.round(e.x)+','+Math.round(e.y)+' s'+e.sinkT.toFixed(2))"))
    print("cam", pg.evaluate("()=>[IS.S.cam.x,IS.S.cam.y]"), "player", pg.evaluate("IS.debug.pos()"))
    pg.screenshot(path="/workspace/work/iron-sails/shots/v11_sink2.png")
    print("errs",errs[:3])
    b.close()
