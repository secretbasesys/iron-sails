#!/usr/bin/env python3
"""라이브 검수: 배포된 Pages에서 실제 로드·플레이·허브 카드 확인."""
import os, math, time, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "https://secretbasesys.github.io/iron-sails/"
SHOTS = "/workspace/work/iron-sails/shots"
RES = []


def check(n, ok, d=""):
    RES.append((n, bool(ok), d))
    print(("PASS " if ok else "FAIL ") + n + (("  " + str(d)) if d else ""), flush=True)


def main():
    errs = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        for tag, w, h, dpr in [("390", 390, 844, 3), ("1280", 1280, 800, 1)]:
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=dpr)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            r = pg.goto(URL, wait_until="load")
            check(f"live {tag} HTTP", r.status == 200, r.status)
            pg.wait_for_timeout(900)
            check(f"live {tag} 타이틀", pg.is_visible("#screenTitle"))
            ver = pg.evaluate("IS.version()")
            check(f"live {tag} 버전", ver == "1.0.0", ver)
            pg.click("#btnStart"); pg.wait_for_timeout(250)
            pg.click("#capList .capcard:first-child"); pg.wait_for_timeout(500)
            check(f"live {tag} 전투 진입", pg.eval_on_selector("#hud", "e=>!e.classList.contains('hidden')"))
            # 실제 드래그로 8초
            cx, cy = w * 0.3, h * 0.62
            pg.mouse.move(cx, cy); pg.mouse.down()
            t0 = time.time()
            ang = 0.0
            while time.time() - t0 < 16:
                # 실제 손가락처럼 조이스틱을 계속 돌리며 항해(현측 사격이 사방으로 나가게)
                ang += 0.075
                pg.mouse.move(cx + math.cos(ang) * 66, cy + math.sin(ang) * 66)
                pg.wait_for_timeout(90)
            pg.mouse.up()
            st = pg.evaluate("IS.state()")
            check(f"live {tag} 실제 격침", st["kills"] >= 1, f"kills={st['kills']} zoneT={st['zoneT']} hp={st['hp']}")
            check(f"live {tag} 레벨업", st["level"] >= 2, st["level"])
            fps = pg.evaluate("""()=>new Promise(r=>{let n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<1500)requestAnimationFrame(f);else r(Math.round(n/((performance.now()-t0)/1000)));}requestAnimationFrame(f);})""")
            check(f"live {tag} fps", fps >= 45, fps)
            check(f"live {tag} 콘솔 에러 0", len(errs) == 0, errs[:3])
            pg.screenshot(path=f"{SHOTS}/live_{tag}.png")
            pg.close()
        # 허브
        pg = b.new_page(viewport={"width": 1280, "height": 900})
        pg.goto("https://secretbasesys.github.io/", wait_until="load")
        pg.wait_for_timeout(1500)
        txt = pg.inner_text("body")
        check("허브에 아이언 세일즈 카드", "아이언 세일즈" in txt)
        check("허브 카드 링크", pg.evaluate("!!document.querySelector('a[href*=\"iron-sails\"]')"))
        pg.screenshot(path=f"{SHOTS}/live_hub.png", full_page=False)
        pg.close()
        b.close()
    ok = sum(1 for r in RES if r[1])
    print(f"=== {ok}/{len(RES)} PASS ===")
    json.dump([{"name": n, "ok": o, "detail": str(d)} for n, o, d in RES], open("/workspace/work/iron-sails/live_report.json", "w"), ensure_ascii=False, indent=1)


main()
