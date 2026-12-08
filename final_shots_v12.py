import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
URL="file:///workspace/downloads/iron-sails.html#qa"
S="/workspace/work/iron-sails/shots"
with sync_playwright() as p:
    br=p.chromium.launch(executable_path=CHROME,headless=True)
    pg=br.new_page(viewport={"width":390,"height":844},device_scale_factor=2)
    pg.goto(URL); pg.wait_for_timeout(900)
    pg.screenshot(path=f"{S}/v12_final2_title.png")
    pg.evaluate("IS.debug.start('campaign','jack'); IS.debug.god(); IS.debug.wep('broadside',3); IS.debug.wep('swivel',2); IS.debug.pas('powder',2)")
    pg.wait_for_timeout(3200)
    pg.evaluate("IS.debug.skipLevels()")
    # 등대 근처
    for z,name in [(0,'lighthouse'),(2,'ice')]:
        pg.evaluate("(z)=>IS.debug.setZone(z)", z); pg.wait_for_timeout(200)
        pos=pg.evaluate("IS.state().landmarkPos")[0]
        pg.evaluate("([x,y])=>{IS.debug.move(x-150,y+90); const S=IS.S; S.cam.x=x-140; S.cam.y=y+80; S.paused=true;}", pos)
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{S}/v12_final2_{name}.png")
        pg.evaluate("()=>{IS.S.paused=false}")
    pg.evaluate("(z)=>{IS.debug.setZone(z); IS.debug.boss(z);}", 1); pg.wait_for_timeout(600)
    pg.evaluate("IS.debug.rage(); IS.debug.step(70); IS.debug.skipLevels()"); pg.wait_for_timeout(250)
    pg.screenshot(path=f"{S}/v12_final2_rage_volcano.png")
    pg.evaluate("(z)=>{IS.debug.setZone(z); IS.debug.boss(z);}", 2); pg.wait_for_timeout(400)
    pg.evaluate("IS.debug.rage(); IS.debug.step(120); IS.debug.skipLevels()"); pg.wait_for_timeout(250)
    pg.screenshot(path=f"{S}/v12_final2_rage_ghost.png")
    br.close()
