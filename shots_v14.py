import os
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
S="/workspace/work/iron-sails/shots"
with sync_playwright() as p:
    br=p.chromium.launch(executable_path=CHROME,headless=True)
    pg=br.new_page(viewport={"width":390,"height":844},device_scale_factor=2)
    errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("file:///workspace/downloads/iron-sails.html#qa"); pg.wait_for_timeout(900)
    # 장비 전부 장착한 전열함
    pg.evaluate("""()=>{
      IS.debug.start('campaign','jack'); IS.debug.god();
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
      S.wep={broadside:5,swivel:5,harpoon:3,mortar:5,flame:5,escort:2}; S.pas={powder:3,gunner:3,sail:4,ramplate:5}; S.level=9;
      ['steelram','goldbullet','ricochet','flametrail','ghostcrew'].forEach(id=>S.relics[id]=1);
      G.recalc(); G.spawnEscorts(); UI.syncHud(true);
      S.enemies.length=0; S.fx.length=0; S.warns.length=0;
      const pl=S.player; pl.x=0;pl.y=0;pl.angle=-Math.PI/2; pl.invuln=9999;
      S.cam.x=0; S.cam.y=0;
      const add=(t,x,y)=>{const e=IS.debug.spawnRef(t,x,y);e.cd=999;e.hp=99999;e.maxHp=99999;e.def=Object.assign({},e.def,{spd:0});};
      add('iron',-80,260); add('sloop',120,300); add('barge',-260,120);
      for(let i=0;i<10;i++) IS.debug.step(1);
      S.paused=true;
      ['banner','toast','coach'].forEach(id=>document.getElementById(id).classList.add('hidden'));
    }""")
    pg.wait_for_timeout(300); pg.screenshot(path=f"{S}/v14_gear_full.png")
    pg.evaluate("()=>{IS.S.paused=false;}")
    # 저레벨 배(비교)
    pg.evaluate("""()=>{
      IS.debug.start('campaign','jack'); IS.debug.god();
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
      S.wep={broadside:1}; S.pas={}; G.recalc(); UI.syncHud(true);
      S.enemies.length=0; S.fx.length=0;
      const pl=S.player; pl.x=0;pl.y=0;pl.angle=-Math.PI/2; pl.invuln=9999; S.cam.x=0;S.cam.y=0;
      const e=IS.debug.spawnRef('sloop',0,300); e.cd=999; e.hp=99999; e.maxHp=99999; e.def=Object.assign({},e.def,{spd:0});
      for(let i=0;i<8;i++) IS.debug.step(1);
      S.paused=true; ['banner','toast','coach'].forEach(id=>document.getElementById(id).classList.add('hidden'));
    }""")
    pg.wait_for_timeout(250); pg.screenshot(path=f"{S}/v14_gear_low.png")
    pg.evaluate("()=>{IS.S.paused=false;}")
    # 기믹: 해류 + 기뢰 + 표류 보물
    pg.evaluate("""()=>{
      IS.debug.start('campaign','jack'); IS.debug.god();
      const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
      S.wep={broadside:3,swivel:2}; S.pas={sail:1}; G.recalc();
      const p=S.player; p.x=0;p.y=0;p.angle=0; p.invuln=9999; S.cam.x=0;S.cam.y=0;
      G.spawnCurrent(-40,-40,-0.5);
      IS.debug.spawnMine(150,120); IS.debug.spawnMine(-180,-60);
      IS.debug.spawnDrift(220,-150,'gold');
      S.currents[0].x=-40; S.currents[0].y=-40;
      for(let i=0;i<45;i++) IS.debug.step(1);
      S.paused=true; ['banner','toast','coach'].forEach(id=>document.getElementById(id).classList.add('hidden'));
    }""")
    pg.wait_for_timeout(300); pg.screenshot(path=f"{S}/v14_gimmicks.png")
    print("errs",errs[:3])
    br.close()
