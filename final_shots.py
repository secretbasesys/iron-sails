#!/usr/bin/env python3
"""보고용 대표 스크린샷: 타이틀·성장한 배·보스전·레벨업·조선소."""
import os, math, time
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
S = "/workspace/work/iron-sails/shots"


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=3)
        pg.goto(URL); pg.wait_for_timeout(700)
        pg.evaluate("IS.debug.meta(1240); IS.debug.unlock()")
        pg.evaluate("location.reload()")
        pg.wait_for_timeout(900)
        pg.evaluate("IS.debug.meta(1240)")
        pg.screenshot(path=f"{S}/final_title.png")
        # 성장한 전열함 + 진화 무기 + 적 함대
        pg.evaluate("IS.debug.start('campaign','jack')")
        pg.wait_for_timeout(300)
        pg.evaluate("IS.debug.god(); IS.debug.level(9); IS.debug.stress()")
        pg.evaluate("IS.debug.wep('broadside',5);IS.debug.evolve('broadside');IS.debug.evolve('escort');IS.debug.evolve('flame')")
        pg.wait_for_timeout(200)
        pg.evaluate("""()=>{const p=IS.S.player;
          for(let i=0;i<7;i++){const a=i/7*6.28; IS.debug.spawnAt(['sloop','ram','iron','barge','fire'][i%5], p.x+Math.cos(a)*230, p.y+Math.sin(a)*230);} }""")
        pg.wait_for_timeout(500)
        # 실제 드래그로 포격
        cx, cy = 120, 520
        pg.mouse.move(cx, cy); pg.mouse.down()
        ang = -0.6
        for i in range(40):
            ang += 0.03
            pg.mouse.move(cx + math.cos(ang) * 66, cy + math.sin(ang) * 66)
            pg.wait_for_timeout(55)
        pg.mouse.up()
        pg.screenshot(path=f"{S}/final_play.png")
        # 보스
        pg.evaluate("IS.debug.boss(0)")
        pg.wait_for_timeout(300)
        pg.evaluate("""()=>{const b=IS.S.boss,p=IS.S.player; b.x=p.x+180; b.y=p.y-120;}""")
        pg.wait_for_timeout(1500)
        pg.screenshot(path=f"{S}/final_boss.png")
        # 레벨업
        pg.evaluate("IS.debug.xp(60)")
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{S}/final_level.png")
        for _ in range(6):
            if pg.evaluate("IS.state().screen") != "level":
                break
            try:
                pg.click("#cardList .card:first-child", timeout=3000)
            except Exception:
                break
            pg.wait_for_timeout(200)
        # 조선소
        pg.evaluate("IS.debug.sink()")
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{S}/final_result.png")
        pg.click("#btnPort"); pg.wait_for_timeout(300)
        pg.evaluate("IS.debug.meta(1240)")
        pg.click("#btnYard"); pg.wait_for_timeout(400)
        pg.screenshot(path=f"{S}/final_yard.png")
        pg.close()
        # 데스크톱 한 장
        pg = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        pg.goto(URL); pg.wait_for_timeout(600)
        pg.evaluate("IS.debug.start('campaign','lina')")
        pg.wait_for_timeout(300)
        pg.evaluate("IS.debug.god(); IS.debug.level(9); IS.debug.stress(); IS.debug.evolve('broadside');IS.debug.evolve('swivel');IS.debug.evolve('mortar')")
        pg.wait_for_timeout(200)
        pg.evaluate("""()=>{const p=IS.S.player;
          for(let i=0;i<9;i++){const a=i/9*6.28; IS.debug.spawnAt(['sloop','ram','iron','barge','fire','galleon'][i%6], p.x+Math.cos(a)*260, p.y+Math.sin(a)*260);} }""")
        pg.wait_for_timeout(900)
        pg.screenshot(path=f"{S}/final_play_1280.png")
        pg.close()
        b.close()
    print("shots done")

main()
