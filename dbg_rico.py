import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/workspace/.cache/chrome/chrome-linux64/chrome",args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":390,"height":844})
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(700)
    print(pg.evaluate("""()=>{
      IS.debug.start('campaign','jack');
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
      S.enemies.length=0; S.bullets.length=0; S.relics={ricochet:1}; G.recalc();
      const p=S.player; p.x=0;p.y=0;p.invuln=9999; S.cam.x=0;S.cam.y=0;
      const a=IS.debug.spawnRef('iron',0,140); a.cd=999; a.spawnT=0; a.hp=99999; a.maxHp=99999; a.def=Object.assign({},a.def,{spd:0});
      const b=IS.debug.spawnRef('iron',120,150); b.cd=999; b.spawnT=0; b.hp=99999; b.maxHp=99999; b.def=Object.assign({},b.def,{spd:0});
      S.bullets.push({x:0,y:0,vx:0,vy:520,life:1.5,dmg:30,r:5,pierce:0,hits:0,k:'ball',trail:[],max:1.5});
      const log=[];
      for(let i=0;i<20;i++){ IS.debug.step(1); log.push({n:S.bullets.length, y:S.bullets.length?Math.round(S.bullets[0].y):null, bounced:S.bullets.length?S.bullets[0].bounced:null, ahp:Math.round(a.hp), bhp:Math.round(b.hp), screen:S.screen, hs:S.hitstop}); }
      return {log:log.slice(0,20)};
    }"""))
    b.close()
