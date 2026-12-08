#!/usr/bin/env python3
"""빠른 시각 점검: 390·1280에서 실제 입력으로 25초 플레이 + 보스 + 주요 화면 캡처."""
import os, sys, math, time, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
SHOTS = "/workspace/work/iron-sails/shots"


def play(pg, secs, w, h):
    t0 = time.time()
    cx, cy = w * 0.30, h * 0.62
    pg.mouse.move(cx, cy); pg.mouse.down()
    while time.time() - t0 < secs:
        st = pg.evaluate("IS.state()")
        if st["screen"] == "level":
            pg.mouse.up(); pg.wait_for_timeout(100)
            pg.click("#cardList .card:first-child"); pg.wait_for_timeout(120)
            pg.mouse.move(cx, cy); pg.mouse.down(); continue
        if st["screen"] != "play":
            break
        en = pg.evaluate("IS.debug.enemyList()")
        p = pg.evaluate("IS.debug.pos()")
        want = p["angle"] + 0.4
        if en:
            e = en[0]; d = e["d"]
            a = math.atan2(e["y"] - p["y"], e["x"] - p["x"])
            want = a if d > 330 else (a + math.pi if d < 160 else a - math.pi / 2)
        pg.mouse.move(cx + math.cos(want) * 66, cy + math.sin(want) * 66)
        pg.wait_for_timeout(110)
    try: pg.mouse.up()
    except Exception: pass


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        for tag, w, h, dpr in [("390", 390, 844, 3), ("1280", 1280, 800, 1), ("844x390", 844, 390, 2)]:
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=dpr)
            pg.goto(URL); pg.wait_for_timeout(500)
            pg.evaluate("IS.debug.meta(600)")
            pg.evaluate("IS.debug.start('campaign','jack')")
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{SHOTS}/v_{tag}_start.png")
            play(pg, 22, w, h)
            pg.screenshot(path=f"{SHOTS}/v_{tag}_play.png")
            st = pg.evaluate("IS.state()")
            print(tag, "after22s", st["kills"], "kills lv", st["level"], "hp", st["hp"], "enemies", st["enemies"])
            # 레벨업 화면
            pg.evaluate("IS.debug.xp(40)")
            pg.wait_for_timeout(300)
            pg.screenshot(path=f"{SHOTS}/v_{tag}_level.png")
            for _ in range(5):
                if pg.evaluate("IS.state().screen") != "level": break
                pg.click("#cardList .card:first-child"); pg.wait_for_timeout(120)
            # 보스
            pg.evaluate("IS.debug.god(); IS.debug.time(0.05)")
            pg.wait_for_timeout(3500)
            pg.screenshot(path=f"{SHOTS}/v_{tag}_boss.png")
            # 조선소
            pg.evaluate("IS.debug.sink()")
            pg.wait_for_timeout(400)
            pg.screenshot(path=f"{SHOTS}/v_{tag}_result.png")
            pg.click("#btnPort"); pg.wait_for_timeout(300)
            pg.click("#btnYard"); pg.wait_for_timeout(300)
            pg.screenshot(path=f"{SHOTS}/v_{tag}_yard.png")
            pg.close()
        b.close()

main()
