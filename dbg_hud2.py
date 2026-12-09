import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/workspace/.cache/chrome/chrome-linux64/chrome",args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":390,"height":844})
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(800)
    pg.click("#btnStart"); pg.wait_for_timeout(250)
    pg.click("#capList .capcard:first-child"); pg.wait_for_timeout(400)
    pg.wait_for_timeout(1500)
    pg.evaluate("IS.debug.xp(5)"); pg.wait_for_timeout(300)
    # 레벨 화면 정리
    for _ in range(5):
        if pg.evaluate("IS.state().screen")!="level": break
        pg.click("#cardList .card:first-child"); pg.wait_for_timeout(200)
    print("pre", pg.evaluate("IS.state().screen"))
    pg.click("#btnPause"); pg.wait_for_timeout(200)
    pg.click("#btnResume"); pg.wait_for_timeout(200)
    pg.evaluate("IS.debug.openRelic()"); pg.wait_for_timeout(260)
    print("opened", pg.evaluate("({sc:IS.state().screen,cards:IS.debug.relicCards(),vis:!document.getElementById('screenRelic').classList.contains('hidden')})"))
    pg.click("#relicList .card:first-child"); pg.wait_for_timeout(300)
    print("after", pg.evaluate("({sc:IS.state().screen,relics:IS.state().relics,n:document.getElementById('relicRow').children.length,key:document.getElementById('relicRow').dataset.key,row:document.getElementById('relicRow').outerHTML.slice(0,120)})"))
    b.close()
