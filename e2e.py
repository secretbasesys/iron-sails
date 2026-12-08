#!/usr/bin/env python3
"""아이언 세일즈 실입력 E2E — 5해상도. 실제 마우스 드래그(플로팅 조이스틱)·버튼 클릭."""
import json, os, sys, math, time
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
SHOTS = "/workspace/work/iron-sails/shots"
os.makedirs(SHOTS, exist_ok=True)
REPORT = []


def check(name, ok, detail=""):
    REPORT.append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + ("  " + str(detail) if detail else ""), flush=True)


def overflow(pg):
    return pg.evaluate("()=>({sw:document.documentElement.scrollWidth, iw:window.innerWidth, sh:document.documentElement.scrollHeight, ih:window.innerHeight})")


def steer_to(pg, ang, w, h, hold=140):
    cx, cy = w * 0.30, h * 0.62
    pg.mouse.move(cx + math.cos(ang) * 66, cy + math.sin(ang) * 66)


def play(pg, secs, w, h, tag=""):
    """실제 포인터 드래그로 조타하며 싸운다. 레벨업 카드는 실제 클릭."""
    t0 = time.time()
    cx, cy = w * 0.30, h * 0.62
    pg.mouse.move(cx, cy)
    pg.mouse.down()
    frames = 0
    while time.time() - t0 < secs:
        st = pg.evaluate("IS.state()")
        if st["screen"] == "level":
            pg.mouse.up()
            pg.wait_for_timeout(120)
            pg.click("#cardList .card:first-child")
            pg.wait_for_timeout(150)
            pg.mouse.move(cx, cy); pg.mouse.down()
            continue
        if st["screen"] != "play":
            break
        en = pg.evaluate("IS.debug.enemyList()")
        p = pg.evaluate("IS.debug.pos()")
        want = p["angle"] + 0.4
        if en:
            e = en[0]
            d = e["d"]
            a = math.atan2(e["y"] - p["y"], e["x"] - p["x"])
            if d > 330:
                want = a
            elif d < 160:
                want = a + math.pi
            else:
                want = a - math.pi / 2
        steer_to(pg, want, w, h)
        pg.wait_for_timeout(120)
        frames += 1
    try:
        pg.mouse.up()
    except Exception:
        pass


def run(pg, w, h, tag, dpr=1):
    print(f"--- {tag} {w}x{h}", flush=True)
    pg.set_viewport_size({"width": w, "height": h})
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL)
    pg.wait_for_timeout(600)
    check(f"{tag} 타이틀 표시", pg.is_visible("#screenTitle"))
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_title.png")
    pg.evaluate("IS.debug.meta(400)")
    pg.click("#btnStart")
    pg.wait_for_timeout(250)
    check(f"{tag} 함장 선택", pg.is_visible("#screenCaps"))
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_caps.png")
    pg.click("#capList .capcard:first-child")
    pg.wait_for_timeout(400)
    check(f"{tag} 전투 진입", pg.is_visible("#hud") and pg.eval_on_selector("#hud", "e=>!e.classList.contains('hidden')"))
    # 조타
    a0 = pg.evaluate("IS.debug.pos().angle")
    pg.mouse.move(w * 0.3, h * 0.62)
    pg.mouse.down()
    pg.mouse.move(w * 0.3 + 70, h * 0.62)
    pg.wait_for_timeout(700)
    a1 = pg.evaluate("IS.debug.pos().angle")
    pg.mouse.up()
    check(f"{tag} 플로팅 조이스틱 조타", abs(a1 - a0) > 0.2, f"{a0:.2f}->{a1:.2f}")
    # 전투
    play(pg, 16, w, h, tag)
    st = pg.evaluate("IS.state()")
    check(f"{tag} 실제 입력 격침", st["kills"] >= 1, f"kills={st['kills']} lv={st['level']} hp={st['hp']}")
    check(f"{tag} 레벨업 3택 동작", st["level"] >= 2, f"lv={st['level']} picks")
    for _ in range(6):
        if pg.evaluate("IS.state().screen") != "level":
            break
        pg.click("#cardList .card:first-child")
        pg.wait_for_timeout(150)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_play.png")
    # 돌격
    cd0 = pg.evaluate("IS.state().ramCd")
    pg.click("#btnRam")
    pg.wait_for_timeout(120)
    cd1 = pg.evaluate("IS.state().ramCd")
    check(f"{tag} 돌격 버튼", cd1 > 0.5, f"cd {cd0}->{cd1:.2f}")
    # 일시정지
    pg.click("#btnPause")
    pg.wait_for_timeout(200)
    check(f"{tag} 일시정지", pg.is_visible("#screenPause"))
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_pause.png")
    pg.click("#btnResume")
    pg.wait_for_timeout(200)
    check(f"{tag} 계속 항해", pg.eval_on_selector("#hud", "e=>!e.classList.contains('hidden')"))
    # 새로고침 이어하기
    lvl0 = pg.evaluate("IS.state().level")
    pg.evaluate("IS.debug.save()")
    pg.reload(); pg.wait_for_timeout(800)
    check(f"{tag} 이어하기 버튼", pg.is_visible("#btnResumeRun"), pg.inner_text("#btnResumeRun"))
    pg.click("#btnResumeRun"); pg.wait_for_timeout(600)
    st2 = pg.evaluate("IS.state()")
    check(f"{tag} 새로고침 이어하기", st2["screen"] == "play" and st2["level"] >= lvl0, f"lv {lvl0}->{st2['level']}")
    # 보스
    pg.evaluate("IS.debug.god(); IS.debug.time(0.05)")
    pg.wait_for_timeout(1600)
    st = pg.evaluate("IS.state()")
    check(f"{tag} 보스 등장", st["boss"] is not None, st["boss"])
    check(f"{tag} 보스 HP바", pg.is_visible("#bossbar"))
    pg.wait_for_timeout(2500)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_boss.png")
    # 오버플로
    ov = overflow(pg)
    check(f"{tag} 가로 오버플로 없음", ov["sw"] <= ov["iw"] + 1, ov)
    # fps
    fps = pg.evaluate("""()=>new Promise(r=>{let n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<1500)requestAnimationFrame(f);else r(Math.round(n/((performance.now()-t0)/1000)));}requestAnimationFrame(f);})""")
    check(f"{tag} fps", fps >= 45, fps)
    check(f"{tag} 콘솔 에러 0", len(errs) == 0, errs[:3])
    pg.close()


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        for tag, w, h, dpr in [("320", 320, 568, 2), ("360", 360, 640, 2), ("390", 390, 844, 3), ("1280", 1280, 800, 1), ("844x390", 844, 390, 2)]:
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=dpr, has_touch=True)
            pg.goto(URL)
            pg.wait_for_timeout(300)
            pg.close()
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=dpr, has_touch=True)
            run(pg, w, h, tag, dpr)
        b.close()
    ok = sum(1 for r in REPORT if r["ok"])
    print(f"\n=== {ok}/{len(REPORT)} PASS ===")
    json.dump(REPORT, open("/workspace/work/iron-sails/e2e_report.json", "w"), ensure_ascii=False, indent=1)


main()
