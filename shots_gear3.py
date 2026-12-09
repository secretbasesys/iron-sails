import os, time
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
S="/workspace/work/iron-sails/shots"
with sync_playwright() as p:
    br=p.chromium.launch(executable_path=CHROME,headless=True)
    pg=br.new_page(viewport={"width":390,"height":844},device_scale_factor=2)
    pg.goto("file:///workspace/downloads/iron-sails.html#qa", wait_until="load"); pg.wait_for_timeout(900)
    pg.evaluate("""()=>{
      IS.debug.start('campaign','jack'); IS.debug.god();
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
      S.wep={broadside:5,swivel:3,mortar:3,flame:3}; S.pas={ramplate:3,sail:3}; S.level=9;
      G.recalc(); UI.syncHud(true);
      S.enemies.length=0; S.fx.length=0; S.warns.length=0;
      const p=S.player; p.x=0;p.y=0;p.angle=-Math.PI/2; p.invuln=9999; S.cam.x=0;S.cam.y=0;
      S.paused=true; ['banner','toast','coach'].forEach(id=>document.getElementById(id).classList.add('hidden'));
    }""")
    pg.wait_for_timeout(400)
    print("gear", pg.evaluate("IS.debug.gear()"))
    pg.screenshot(path=f"{S}/v14_gear_A.png")
    print("mtime", time.time(), os.path.getmtime(f"{S}/v14_gear_A.png"))
    br.close()
