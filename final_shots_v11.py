#!/usr/bin/env python3
"""v1.1.0 대표 스크린샷 — 실제 조타/전투 장면 + 진화 연출 + 도감/오늘의 항해."""
import os, time, math
os.environ.setdefault("LD_LIBRARY_PATH","/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright
CHROME="/workspace/.cache/chrome/chrome-linux64/chrome"
URL="file:///workspace/downloads/iron-sails.html#qa"
S="/workspace/work/iron-sails/shots"

def play(pg, secs, w, h, pick=1):
    cx, cy = w*0.30, h*0.62
    pg.mouse.move(cx,cy); pg.mouse.down(); t0=time.time()
    while time.time()-t0 < secs:
        st=pg.evaluate("IS.state()")
        if st["screen"]=="level":
            pg.mouse.up(); pg.wait_for_timeout(120)
            try: pg.click(f"#cardList .card:nth-child({pick})", timeout=2500)
            except Exception: pass
            pg.wait_for_timeout(150); pg.mouse.move(cx,cy); pg.mouse.down(); continue
        if st["screen"]!="play": break
        en=pg.evaluate("IS.debug.enemyList()"); p=pg.evaluate("IS.debug.pos()")
        want=p["angle"]+0.4
        if en:
            e=en[0]; d=e["d"]; a=math.atan2(e["y"]-p["y"], e["x"]-p["x"])
            want = a if d>330 else (a+math.pi if d<150 else a-math.pi/2)
            if pg.evaluate("IS.state().ramCd")<=0 and d<95: pg.evaluate("IS.debug.ram()")
        pg.mouse.move(cx+math.cos(want)*66, cy+math.sin(want)*66); pg.wait_for_timeout(95)
    try: pg.mouse.up()
    except Exception: pass

def clean(pg):
    pg.evaluate("IS.S.pendingLevels=0; IS.S.screen='play'; IS.S.paused=false; UI.showScreen('play'); UI.syncHud(true)")

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=CHROME,args=["--no-sandbox","--mute-audio"])
    # ---------- 390x844 ----------
    pg=b.new_page(viewport={"width":390,"height":844},device_scale_factor=3)
    pg.goto(URL); pg.wait_for_timeout(700)
    pg.evaluate("IS.debug.meta(1480); IS.debug.unlock()")
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{S}/v11_title.png")
    pg.evaluate("IS.debug.start('campaign','jack')"); pg.wait_for_timeout(300)
    play(pg, 52, 390, 844)
    clean(pg); pg.wait_for_timeout(300)
    pg.evaluate("IS.S.paused=true")
    pg.screenshot(path=f"{S}/v11_play.png")
    st=pg.evaluate("IS.state()")
    print("play:", {k:st[k] for k in ("level","shipName","kills","gold")})
    pg.evaluate("IS.S.paused=false")
    # 레벨업 카드 (진화 가능 배지 포함)
    pg.evaluate("IS.debug.wep('broadside',4); IS.debug.pas('powder',2); IS.debug.wep('swivel',3); IS.debug.wep('harpoon',2)")
    pg.evaluate("IS.debug.forceCards(['wep:broadside','pas:gunner','evo:broadside'])")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{S}/v11_level.png")
    print("level cards:", pg.evaluate("IS.debug.cards()"))
    pg.evaluate("IS.debug.choose(2)"); pg.wait_for_timeout(250)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_weapon_evo.png"); pg.evaluate("IS.S.paused=false")
    clean(pg); pg.wait_for_timeout(700)
    # 선체 진화 연출
    pg.evaluate("IS.S.level=3; IS.S.ship=D.hullFor(3); IS.S.pendingLevels=0")
    pg.evaluate("IS.debug.hullEvo(3)"); clean(pg)
    pg.wait_for_timeout(620)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_hull_evo.png"); pg.evaluate("IS.S.paused=false")
    clean(pg); pg.wait_for_timeout(500)
    # 보스전
    pg.evaluate("IS.debug.god(); IS.debug.boss(0)"); pg.wait_for_timeout(2000)
    clean(pg); pg.wait_for_timeout(900)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_boss.png"); pg.evaluate("IS.S.paused=false"); clean(pg)
    # 격침(침몰) 장면
    for i in range(6): pg.evaluate(f"IS.debug.spawn('sloop',{120+i*32})")
    pg.wait_for_timeout(600)
    pg.evaluate("IS.debug.killAll()"); pg.wait_for_timeout(330)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_sink.png"); pg.evaluate("IS.S.paused=false")
    clean(pg); pg.wait_for_timeout(900)
    # 해역 2·3
    pg.evaluate("IS.debug.setZone(1)"); pg.wait_for_timeout(1200); clean(pg); pg.wait_for_timeout(700)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_sea_volcano.png"); pg.evaluate("IS.S.paused=false")
    pg.evaluate("IS.debug.setZone(2)"); pg.wait_for_timeout(1200); clean(pg); pg.wait_for_timeout(700)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_sea_frozen.png"); pg.evaluate("IS.S.paused=false")
    # 도감 · 업적
    pg.evaluate("IS.debug.codex('wep')"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{S}/v11_codex.png")
    pg.evaluate("IS.debug.codex('ach')"); pg.wait_for_timeout(350)
    pg.screenshot(path=f"{S}/v11_ach.png")
    pg.click("#screenCodex .x"); pg.wait_for_timeout(300)
    # 오늘의 항해
    pg.reload(); pg.wait_for_timeout(900)
    pg.evaluate("IS.debug.meta(1480); IS.debug.unlock()")
    pg.click("#btnDaily"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{S}/v11_daily_caps.png")
    pg.click("#capList .capcard:nth-child(2)"); pg.wait_for_timeout(700)
    play(pg, 22, 390, 844); clean(pg); pg.wait_for_timeout(500)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_daily.png"); pg.evaluate("IS.S.paused=false")
    print("daily:", pg.evaluate("IS.state()")["mods"])
    pg.close()

    # ---------- 1280x800 ----------
    pg=b.new_page(viewport={"width":1280,"height":800},device_scale_factor=1)
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.evaluate("IS.debug.meta(3000); IS.debug.unlock()")
    pg.evaluate("IS.debug.start('campaign','lina')"); pg.wait_for_timeout(300)
    play(pg, 35, 1280, 800); clean(pg); pg.wait_for_timeout(400)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_1280_play.png"); pg.evaluate("IS.S.paused=false")
    pg.evaluate("IS.debug.wep('harpoon',4); IS.debug.pas('sail',2); IS.debug.wep('broadside',3)")
    pg.evaluate("IS.debug.forceCards(['wep:harpoon','pas:sail','wep:broadside'])")
    pg.wait_for_timeout(400); pg.screenshot(path=f"{S}/v11_1280_level.png")
    pg.evaluate("IS.debug.choose(0)"); clean(pg)
    pg.evaluate("IS.debug.codex('enemy')"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{S}/v11_1280_codex.png")
    pg.close()

    # ---------- 844x390 ----------
    pg=b.new_page(viewport={"width":844,"height":390},device_scale_factor=2)
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.evaluate("IS.debug.meta(900); IS.debug.unlock()")
    pg.evaluate("IS.debug.start('campaign','bram')"); pg.wait_for_timeout(300)
    play(pg, 26, 844, 390); clean(pg); pg.wait_for_timeout(400)
    pg.evaluate("IS.S.paused=true"); pg.screenshot(path=f"{S}/v11_844x390_play.png"); pg.evaluate("IS.S.paused=false")
    pg.evaluate("IS.debug.forceCards(['pas:powder','wep:flame','pas:gunner'])")
    pg.wait_for_timeout(400); pg.screenshot(path=f"{S}/v11_844x390_level.png")
    pg.close()

    # ---------- 320x568 ----------
    pg=b.new_page(viewport={"width":320,"height":568},device_scale_factor=2)
    pg.goto(URL); pg.wait_for_timeout(800)
    pg.evaluate("IS.debug.meta(600); IS.debug.unlock()")
    pg.wait_for_timeout(250); pg.screenshot(path=f"{S}/v11_320_title.png")
    pg.evaluate("IS.debug.start('campaign','jack')"); pg.wait_for_timeout(400)
    clean(pg)
    pg.evaluate("IS.debug.wep('broadside',4); IS.debug.pas('powder',2)")
    pg.evaluate("IS.debug.forceCards(['wep:broadside','pas:powder','pas:oak'])")
    pg.wait_for_timeout(400); pg.screenshot(path=f"{S}/v11_320_level.png")
    pg.close()
    b.close()
print("done")
