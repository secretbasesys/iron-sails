#!/usr/bin/env python3
"""아케이드 허브 썸네일: 실제 플레이 장면을 960x540으로."""
import os
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
from PIL import Image

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
OUT = "/workspace/work/arcade-hub/thumbs/iron-sails.webp"

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
    pg = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
    pg.goto(URL)
    pg.wait_for_timeout(600)
    pg.evaluate("IS.debug.start('campaign','jack')")
    pg.evaluate("IS.debug.god(); IS.debug.stress(); IS.debug.level(9); IS.debug.relics()")
    pg.evaluate("()=>{const S=IS.S; S.wep={broadside:5,swivel:5,mortar:4,flame:4,harpoon:4,escort:2}; S.pas={powder:3,gunner:3,sail:4,ramplate:5}; G.recalc(); G.spawnEscorts(); const p=S.player; G.spawnCurrent(p.x-60,p.y+160,-0.4); G.spawnMine(p.x+170,p.y+40); G.spawnDrift(p.x-200,p.y-150,'gold');}")
    pg.wait_for_timeout(300)
    pg.evaluate("""()=>{
      const s=IS.S;
      for (let i=0;i<9;i++) IS.debug.spawn(['sloop','ram','barge','fire','iron'][i%5], 180+i*38);
      IS.debug.boss(0);
    }""")
    pg.wait_for_timeout(2200)
    pg.evaluate("IS.debug.input(0.3, -0.4)")
    pg.wait_for_timeout(1800)
    pg.screenshot(path="/workspace/work/iron-sails/shots/thumb_raw.png")
    b.close()
im = Image.open("/workspace/work/iron-sails/shots/thumb_raw.png").convert("RGB")
w, h = im.size
tw = w
th = int(w * 9 / 16)
top = max(0, (h - th) // 2)
im2 = im.crop((0, top, tw, top + th)).resize((960, 540), Image.LANCZOS)
im2.save(OUT, "WEBP", quality=88, method=6)
print("thumb", im2.size, os.path.getsize(OUT) // 1024, "KB")
