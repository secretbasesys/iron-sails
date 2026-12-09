import os, math, time
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/workspace/.cache/chrome/chrome-linux64/chrome",args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":360,"height":640})
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(800)
    pg.evaluate("IS.debug.start('campaign','jack')"); pg.wait_for_timeout(200)
    w,h=360,640; cx,cy=w*0.3,h*0.62
    pg.mouse.move(cx,cy); pg.mouse.down()
    t0=time.time(); seen=[]
    while time.time()-t0<28:
        st=pg.evaluate("IS.state()")
        if st["screen"] in ("level","relic"):
            pg.mouse.up(); pg.wait_for_timeout(120)
            sel="#cardList .card:first-child" if st["screen"]=="level" else "#relicList .card:first-child"
            vis=pg.is_visible(sel)
            seen.append((st["screen"], vis, pg.is_visible("#screenRelic"), pg.is_visible("#screenLevel")))
            try:
                pg.click(sel, timeout=3000)
            except Exception as e:
                seen.append(("CLICKFAIL", str(e)[:80]))
                break
            pg.wait_for_timeout(150)
            pg.mouse.move(cx,cy); pg.mouse.down()
            continue
        if st["screen"]!="play": break
        en=pg.evaluate("IS.debug.enemyList()"); p=pg.evaluate("IS.debug.pos()")
        want=p["angle"]+0.4
        if en:
            e=en[0]; d=e["d"]; a=math.atan2(e["y"]-p["y"], e["x"]-p["x"])
            want=a if d>330 else (a+math.pi if d<160 else a-math.pi/2)
        pg.mouse.move(cx+math.cos(want)*66, cy+math.sin(want)*66)
        pg.wait_for_timeout(110)
    try: pg.mouse.up()
    except: pass
    print(seen[:20])
    b.close()
