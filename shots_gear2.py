import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
S="/workspace/work/iron-sails/shots"
with sync_playwright() as p:
    br=p.chromium.launch(executable_path=CHROME,headless=True)
    pg=br.new_page(viewport={"width":390,"height":844},device_scale_factor=2)
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(900)
    def shot(name,js):
        pg.evaluate(js); pg.wait_for_timeout(250)
        pg.screenshot(path=f"{S}/{name}.png")
    shot("v14_gear_mid","""()=>{
      IS.debug.start('campaign','jack'); IS.debug.god();
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
      S.wep={broadside:3,swivel:2,mortar:2,flame:1,harpoon:1,escort:1}; S.pas={ramplate:2,sail:2}; S.level=5;
      G.recalc(); G.spawnEscorts(); UI.syncHud(true);
      S.enemies.length=0; S.fx.length=0; S.warns.length=0;
      const p=S.player; p.x=0;p.y=0;p.angle=-Math.PI/2; p.invuln=9999; S.cam.x=0;S.cam.y=0;
      S.paused=true; ['banner','toast','coach'].forEach(id=>document.getElementById(id).classList.add('hidden'));
    }""")
    br.close()
