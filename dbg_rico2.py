import os, json
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path="/workspace/.cache/chrome/chrome-linux64/chrome",args=["--no-sandbox","--mute-audio"])
    pg=b.new_page(viewport={"width":390,"height":844})
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(700)
    print(json.dumps(pg.evaluate("""()=>{
      IS.debug.start('campaign','jack');
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
      const p=S.player; p.x=0;p.y=0;p.invuln=9999; S.cam.x=0;S.cam.y=0;
      S.enemies.length=0; S.pickups.length=0; S.relics={}; G.recalc();
      const reset=(ids)=>{ S.relics={}; (ids||[]).forEach(id=>S.relics[id]=1); G.recalc(); };
      // ghost
      reset(['ghostcrew']); p.hp=p.maxHp-50; for(let i=0;i<120;i++) IS.debug.step(1);
      const afterGhost={screen:S.screen,enemies:S.enemies.length,pickups:S.pickups.length};
      // goldbullet
      reset(['goldbullet']);
      const e1=IS.debug.spawnRef('sloop',300,0); e1.spawnT=0; e1.cd=999;
      G.killEnemy(e1); S.pickups.length=0;
      IS.debug.skipLevels();
      reset(['ricochet']);
      S.enemies.length=0; S.bullets.length=0;
      const a=IS.debug.spawnRef('iron',0,140); a.cd=999; a.spawnT=0; a.hp=99999; a.maxHp=99999; a.def=Object.assign({},a.def,{spd:0});
      const bb=IS.debug.spawnRef('iron',120,150); bb.cd=999; bb.spawnT=0; bb.hp=99999; bb.maxHp=99999; bb.def=Object.assign({},bb.def,{spd:0});
      S.bullets.push({x:0,y:0,vx:0,vy:520,life:1.5,dmg:30,r:5,pierce:0,hits:0,k:'ball',trail:[],max:1.5});
      const log=[];
      for(let i=0;i<30;i++){ IS.debug.step(1); if(i%4===0||i>10&&i<18) log.push({i:i,n:S.bullets.length,y:S.bullets.length?Math.round(S.bullets[0].y):null,bc:S.bullets.length?S.bullets[0].bounced:null,ahp:Math.round(a.hp),bhp:Math.round(bb.hp),sc:S.screen,hs:+S.hitstop.toFixed(2)}); }
      return {afterGhost:afterGhost,log:log, relics:Object.keys(S.relics)};
    }"""), ensure_ascii=False))
    b.close()
