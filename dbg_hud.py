import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/workspace/.cache/chrome/chrome-linux64/chrome",args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":390,"height":844})
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(800)
    pg.evaluate("IS.debug.start('campaign','jack')"); pg.wait_for_timeout(200); pg.evaluate("IS.debug.openRelic()"); pg.wait_for_timeout(250)
    print("cards", pg.evaluate("IS.debug.relicCards()"), pg.evaluate("IS.state().screen"))
    pg.click("#relicList .card:first-child"); pg.wait_for_timeout(300)
    print(pg.evaluate("""()=>({screen:IS.state().screen, relics:IS.state().relics, n:document.getElementById('relicRow').children.length, key:document.getElementById('relicRow').dataset.key, w:document.getElementById('relicRow').innerHTML.slice(0,80)})"""))
    pg.wait_for_timeout(600)
    print(pg.evaluate("""()=>({n:document.getElementById('relicRow').children.length, key:document.getElementById('relicRow').dataset.key})"""))
    b.close()
