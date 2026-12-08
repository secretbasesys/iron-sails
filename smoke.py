#!/usr/bin/env python3
"""아이언 세일즈 스모크: 부팅→타이틀→출항→전투 렌더, 콘솔 에러 수집 + 스크린샷."""
import os, sys, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
SHOTS = "/workspace/work/iron-sails/shots"
os.makedirs(SHOTS, exist_ok=True)

def main():
    errs = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        for name, w, h, dpr in [("390", 390, 844, 2), ("1280", 1280, 800, 1)]:
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=dpr)
            pg.on("console", lambda m: errs.append(("console." + m.type, m.text)) if m.type in ("error",) else None)
            pg.on("pageerror", lambda e: errs.append(("pageerror", str(e))))
            pg.goto(URL)
            pg.wait_for_timeout(700)
            pg.screenshot(path=f"{SHOTS}/smoke_title_{name}.png")
            pg.evaluate("IS.debug.meta(500)")
            pg.evaluate("IS.debug.start('campaign','jack')")
            pg.wait_for_timeout(600)
            pg.evaluate("IS.debug.spawn('sloop',220); IS.debug.spawn('ram',280); IS.debug.spawn('barge',330)")
            pg.wait_for_timeout(1800)
            st = pg.evaluate("IS.state()")
            print(name, "state", json.dumps(st, ensure_ascii=False)[:400])
            pg.screenshot(path=f"{SHOTS}/smoke_play_{name}.png")
            pg.evaluate("IS.debug.stress()")
            pg.wait_for_timeout(1200)
            pg.screenshot(path=f"{SHOTS}/smoke_stress_{name}.png")
            upderr = pg.evaluate("window.__isUpdErr ? String(window.__isUpdErr.message||window.__isUpdErr) : null")
            rnderr = pg.evaluate("window.__isErr ? String(window.__isErr.message||window.__isErr) : null")
            print(name, "updErr", upderr, "rndErr", rnderr)
            pg.close()
        b.close()
    print("errors:", errs)

main()
