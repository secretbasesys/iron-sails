import os
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
S = "/workspace/work/iron-sails/shots"

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, headless=True)
    pg = br.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    pg.goto(URL); pg.wait_for_timeout(900)

    # 1) 화면 밖 접근 표시 + 적/아군 탄 구분
    pg.evaluate("""()=>{
      IS.debug.start('campaign','jack'); IS.debug.god();
      const S=IS.S; S.wep.broadside=4; S.wep.swivel=2; S.pas.powder=2; G.recalc();
      S.enemies.length=0; S.ebullets.length=0; S.warns.length=0;
      const p=S.player; p.x=0;p.y=0;p.angle=0;
      const add=(t,x,y,el)=>{ const e=IS.debug.spawnRef(t,x,y,el); e.cd=0.4; };
      add('fire', 0, 620); add('ram', -650, 120); add('sloop', 640, -60, true);
      S.cam.x=0; S.cam.y=0;
      for(let i=0;i<26;i++) IS.debug.step(1);
    }""")
    pg.wait_for_timeout(200)
    pg.evaluate("()=>{ IS.S.paused=true; document.getElementById('banner').classList.add('hidden'); document.getElementById('toast').classList.add('hidden'); }")
    pg.wait_for_timeout(200)
    pg.screenshot(path=f"{S}/v13_markers.png")
    pg.evaluate("()=>{ IS.S.paused=false; }")

    # 2) 보스 접근 표시
    pg.evaluate("""()=>{
      const S=IS.S; S.enemies.length=0; S.ebullets.length=0;
      IS.debug.boss(0);
      S.boss.x = S.player.x + 900; S.boss.y = S.player.y - 500;
      IS.debug.step(2); S.paused=true;
    }""")
    pg.wait_for_timeout(250)
    pg.screenshot(path=f"{S}/v13_boss_marker.png")
    pg.evaluate("()=>{ IS.S.paused=false; IS.S.boss=null; IS.debug.skipLevels(); }")

    # 3) 현측 대포 Lv1 → Lv4 포문 수 변화
    for lv in (1, 4):
        pg.evaluate("""(lv)=>{
          IS.debug.start('campaign','jack'); IS.debug.god();
          const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
          S.enemies.length=0; S.bullets.length=0; S.fx.length=0; S.warns.length=0;
          const p=S.player; p.x=0;p.y=0;p.angle=0; p.invuln=9999;
          S.cam.x=0; S.cam.y=0; S.cam.sx=0; S.cam.sy=0;
          S.wep.broadside=lv; G.recalc();
          const e=IS.debug.spawnRef('iron', 0, 250); e.cd=999; e.hp=999999; e.maxHp=999999;
          e.def=Object.assign({},e.def,{spd:0});
          p.sideCd.l=0; p.sideCd.r=0;
          for(let i=0;i<7;i++) IS.debug.step(1);
          S.paused=true;
          document.getElementById('banner').classList.add('hidden');
          document.getElementById('toast').classList.add('hidden');
          document.getElementById('coach').classList.add('hidden');
        }""", lv)
        pg.wait_for_timeout(240)
        pg.screenshot(path=f"{S}/v13_ports_lv{lv}.png")
        pg.evaluate("()=>{ IS.S.paused=false; }")

    # 4) 레벨업 '적용' 칩 + 카드 효과 문구
    pg.evaluate("""()=>{
      const S=IS.S; S.paused=false; S.enemies.length=0; S.fx.length=0;
      S.wep.broadside=2; S.pas.powder=1; S.pas.gunner=1; G.recalc();
      IS.debug.forceCards(['wep:broadside','pas:powder','wep:swivel']);
      S.pendingLevels=2;
      document.querySelector('#cardList .card').click();
    }""")
    pg.wait_for_timeout(350)
    pg.screenshot(path=f"{S}/v13_level_applied.png")

    # 5) 전투 중 실제 플레이 한 컷 (표류·사격·적탄)
    pg.evaluate("""()=>{
      document.querySelector('#cardList .card').click();
      IS.debug.start('campaign','jack'); IS.debug.god();
      const S=IS.S; S.wep.broadside=4; S.wep.swivel=3; S.wep.flame=2; S.pas.powder=2; S.pas.gunner=2; G.recalc();
      for(let i=0;i<10;i++) IS.debug.spawnRef('sloop', Math.cos(i)*260, Math.sin(i)*260);
      for(let i=0;i<3;i++) IS.debug.spawnRef('barge', Math.cos(i*2)*380, Math.sin(i*2)*380);
      IS.debug.spawnRef('ram', 180, 240); IS.debug.spawnRef('fire', -220, -120);
      IS.debug.input(1, 0.3);
      for(let i=0;i<150;i++) IS.debug.step(1);
      S.pendingLevels=0; S.screen='play'; S.paused=true;
      UI.showScreen('play');
      R.render();
      document.getElementById('banner').classList.add('hidden');
      document.getElementById('toast').classList.add('hidden');
      document.getElementById('coach').classList.add('hidden');
    }""")
    pg.wait_for_timeout(250)
    print("play shot state", pg.evaluate("()=>[IS.state().screen, document.getElementById('screenLevel').className, document.getElementById('dock').className]"))
    pg.screenshot(path=f"{S}/v13_play2.png")

    br.close()
print("shots done")
