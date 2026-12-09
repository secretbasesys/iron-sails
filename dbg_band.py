import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/workspace/.cache/chrome/chrome-linux64/chrome",args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":390,"height":844},device_scale_factor=2)
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(800)
    print(pg.evaluate("""()=>{
      IS.debug.start('campaign','jack'); IS.debug.god();
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
      const p=S.player;p.x=0;p.y=0;p.angle=0;p.invuln=9999;S.cam.x=0;S.cam.y=0;
      G.spawnCurrent(0,0,0); S.currents[0].len=520; S.currents[0].wid=130; S.currents[0].drift=0;
      for(let i=0;i<60;i++) IS.debug.step(1);
      R.render();
      const cv=document.getElementById('game'); const c=cv.getContext('2d');
      const dpr=2, W=cv.width, H=cv.height;
      // 화면 중앙 부근 밴드 위 픽셀
      const px=c.getImageData(W/2, H/2 - 60, 1,1).data;
      const px2=c.getImageData(W/2, H/2 + 5, 1,1).data;
      const band=window.__bandTest||null;
      return {t:S.currents[0].t, cur:S.player.cur, px:[px[0],px[1],px[2]], px2:[px2[0],px2[1],px2[2]]};
    }"""))
    b.close()
