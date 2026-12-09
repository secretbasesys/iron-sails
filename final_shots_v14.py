import os, math
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
URL="file:///workspace/downloads/iron-sails.html#qa"
S="/workspace/work/iron-sails/shots"

def hide_ui(pg):
    pg.evaluate("()=>{['banner','toast','coach'].forEach(id=>document.getElementById(id).classList.add('hidden'))}")

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox","--mute-audio"])
    pg=br.new_page(viewport={"width":390,"height":844},device_scale_factor=2)
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900)
    pg.screenshot(path=f"{S}/v14_title.png")
    pg.evaluate("IS.debug.meta(900)"); pg.click("#btnStart"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{S}/v14_caps.png")
    pg.click("#capList .capcard:first-child"); pg.wait_for_timeout(500)

    # 전투: 장비 만렙 + 보물 + 해류/기뢰/표류
    pg.evaluate("""()=>{
      IS.debug.god(); IS.debug.relics(['steelram','goldbullet','ricochet','flametrail','ghostcrew']);
      const S=IS.S; S.wep={broadside:5,swivel:5,mortar:4,flame:4,harpoon:3,escort:2};
      S.pas={powder:3,gunner:3,sail:4,ramplate:5}; S.level=9; G.recalc(); G.spawnEscorts(); UI.syncHud(true);
      S.enemies.length=0; S.bullets.length=0; S.fx.length=0; S.warns.length=0;
      const p=S.player; p.x=0;p.y=0;p.angle=-Math.PI/2; p.invuln=9999; S.cam.x=0;S.cam.y=0;
      G.spawnCurrent(-120,120,-0.45); G.spawnCurrent(200,-120,0.5);
      G.spawnMine(150,-160); G.spawnMine(-190,60);
      G.spawnDrift(210,210,'gold');
      const add=(t,x,y)=>{const e=IS.debug.spawnRef(t,x,y);e.cd=999;e.hp=99999;e.maxHp=99999;e.def=Object.assign({},e.def,{spd:0});return e;};
      add('iron',-120,-260); add('sloop',110,-250); add('barge',-230,-120); add('fire',180,40);
      for(let i=0;i<40;i++) IS.debug.step(1);
      S.paused=true; ['banner','toast','coach'].forEach(id=>document.getElementById(id).classList.add('hidden'));
    }""")
    pg.wait_for_timeout(350)
    pg.screenshot(path=f"{S}/v14_play_action.png")
    pg.evaluate("()=>{IS.S.paused=false}")

    # 보물 3택
    pg.evaluate("()=>{IS.debug.skipLevels(); IS.debug.openRelic();}")
    pg.wait_for_timeout(350)
    pg.screenshot(path=f"{S}/v14_relic_choice.png")
    pg.click("#relicList .card:first-child"); pg.wait_for_timeout(300)

    # 일시정지(보유 보물 표시)
    pg.evaluate("IS.debug.skipLevels()")
    pg.click("#btnPause"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{S}/v14_pause.png")
    pg.click("#btnResume"); pg.wait_for_timeout(200)

    # 도감 보물 탭
    pg.evaluate("IS.debug.codex('relic')"); pg.wait_for_timeout(350)
    pg.screenshot(path=f"{S}/v14_codex_relic.png")
    pg.click("#screenCodex .x"); pg.wait_for_timeout(250)

    # 보스 + 기뢰 폭발 순간
    pg.evaluate("""()=>{
      IS.debug.skipLevels(); IS.debug.god(); IS.debug.boss(1);
      const S=IS.S; const b=S.boss; b.hp=b.maxHp*0.45;
      const p=S.player;
      G.spawnMine(p.x+130,p.y-60); S.mines[0].armT=0;
      for(let i=0;i<20;i++) IS.debug.step(1);
    }""")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{S}/v14_boss.png")

    # 1280 액션
    pg2=br.new_page(viewport={"width":1280,"height":800},device_scale_factor=1)
    pg2.goto(URL); pg2.wait_for_timeout(900)
    pg2.evaluate("""()=>{
      IS.debug.start('campaign','bram'); IS.debug.god(); IS.debug.relics();
      const S=IS.S; S.wep={broadside:5,swivel:5,mortar:5,flame:5,harpoon:5,escort:5};
      S.pas={powder:3,gunner:3,sail:5,ramplate:5}; S.level=10; G.recalc(); G.spawnEscorts(); UI.syncHud(true);
      const p=S.player; p.x=0;p.y=0;p.angle=-Math.PI/2; p.invuln=9999; S.cam.x=0;S.cam.y=0;
      G.spawnCurrent(-80,140,-0.3); G.spawnMine(180,120); G.spawnDrift(-220,-180,'magnet');
      const add=(t,x,y,e)=>{const en=IS.debug.spawnRef(t,x,y,e);en.cd=999;en.hp=99999;en.maxHp=99999;en.def=Object.assign({},en.def,{spd:0});return en;};
      add('iron',-140,-260,true); add('sloop',120,-300); add('galleon',-320,-60); add('fire',260,20); add('barge',40,-420);
      for(let i=0;i<36;i++) IS.debug.step(1);
      S.paused=true; ['banner','toast','coach'].forEach(id=>document.getElementById(id).classList.add('hidden'));
    }""")
    pg2.wait_for_timeout(400)
    pg2.screenshot(path=f"{S}/v14_action_1280.png")
    pg2.evaluate("()=>{IS.S.paused=false}")
    # 1280 보물 선택
    pg2.evaluate("()=>{IS.debug.skipLevels(); IS.debug.openRelic();}")
    pg2.wait_for_timeout(350)
    pg2.screenshot(path=f"{S}/v14_relic_1280.png")
    print("errs",errs[:3])
    br.close()
