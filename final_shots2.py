#!/usr/bin/env python3
"""보고용 대표 스크린샷 v2: 실제 조타 플레이 장면 + 보스 + 카드 + 조선소."""
import os, math, time
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
S = "/workspace/work/iron-sails/shots"


def play(pg, secs, w, h):
    cx, cy = w * 0.30, h * 0.62
    pg.mouse.move(cx, cy); pg.mouse.down()
    t0 = time.time()
    while time.time() - t0 < secs:
        st = pg.evaluate("IS.state()")
        if st["screen"] == "level":
            pg.mouse.up(); pg.wait_for_timeout(120)
            try:
                pg.click("#cardList .card:first-child", timeout=2500)
            except Exception:
                pass
            pg.wait_for_timeout(150)
            pg.mouse.move(cx, cy); pg.mouse.down(); continue
        if st["screen"] != "play":
            break
        en = pg.evaluate("IS.debug.enemyList()")
        p = pg.evaluate("IS.debug.pos()")
        want = p["angle"] + 0.35
        if en:
            e = en[0]; d = e["d"]
            a = math.atan2(e["y"] - p["y"], e["x"] - p["x"])
            want = a if d > 330 else (a + math.pi if d < 150 else a - math.pi / 2)
            if pg.evaluate("IS.state().ramCd") <= 0 and d < 90:
                pg.evaluate("IS.debug.ram()")
        pg.mouse.move(cx + math.cos(want) * 66, cy + math.sin(want) * 66)
        pg.wait_for_timeout(95)
    try:
        pg.mouse.up()
    except Exception:
        pass


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=3)
        pg.goto(URL); pg.wait_for_timeout(600)
        pg.evaluate("IS.debug.meta(1240); IS.debug.unlock()")
        pg.evaluate("IS.debug.start('campaign','jack')")
        pg.wait_for_timeout(300)
        play(pg, 45, 390, 844)
        pg.wait_for_timeout(400)
        st = pg.evaluate("IS.state()")
        print("배", st["ship"], "lv", st["level"], "kills", st["kills"], "gold", st["gold"], "wep", st["wep"])
        pg.screenshot(path=f"{S}/final2_play.png")
        # 보스전
        pg.evaluate("IS.debug.god(); IS.debug.boss(0)")
        pg.wait_for_timeout(4200)
        pg.screenshot(path=f"{S}/final2_boss.png")
        st = pg.evaluate("IS.state()")
        print("boss", st["boss"])
        # 레벨업
        pg.evaluate("IS.debug.xp(90)")
        pg.wait_for_timeout(500)
        pg.screenshot(path=f"{S}/final2_level.png")
        pg.close()
        # 타이틀 / 조선소
        pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=3)
        pg.goto(URL); pg.wait_for_timeout(700)
        pg.evaluate("IS.debug.meta(1240)")
        pg.wait_for_timeout(200)
        pg.screenshot(path=f"{S}/final2_title.png")
        pg.click("#btnYard"); pg.wait_for_timeout(500)
        pg.screenshot(path=f"{S}/final2_yard.png")
        pg.close()
        b.close()
    print("done")


main()
