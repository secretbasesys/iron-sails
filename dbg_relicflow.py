import os, time
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/workspace/.cache/chrome/chrome-linux64/chrome",args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":360,"height":640})
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(800)
    pg.evaluate("IS.debug.start('campaign','jack')")
    # 강제로 정예 상자 획득 상황 → 보물 화면
    print(pg.evaluate("""()=>{
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
      const p=S.player; p.x=0;p.y=0; S.cam.x=0;S.cam.y=0;
      S.pickups.push({x:0,y:0,v:10,xp:1,k:'chest',vx:0,vy:0,life:20,t:0});
      IS.debug.step(2);
      return {screen:S.screen, pending:S.pendingRelic, lvScreen:S.screen};
    }"""))
    pg.wait_for_timeout(300)
    print("visible relic:", pg.is_visible("#screenRelic"), "level:", pg.is_visible("#screenLevel"), "screen:", pg.evaluate("IS.state().screen"))
    # 레벨 카드 먼저 뜬 경우 처리
    if pg.evaluate("IS.state().screen")=="level":
        pg.click("#cardList .card:first-child"); pg.wait_for_timeout(300)
        print("after level click:", pg.evaluate("IS.state().screen"), pg.is_visible("#screenRelic"))
    print("cards:", pg.evaluate("document.querySelectorAll('#relicList .card').length"))
    b.close()
