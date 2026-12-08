#!/usr/bin/env python3
"""렌더 스트레스: 전 무기·진화·선체 3단계·함장 3명·해역 3종·보스 3종을 실제로 돌린다.
- pageerror / console.error 0
- 매 프레임 캔버스 transform이 항등으로 돌아오는지
- 좌표·각도 isFinite
"""
import os, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
SHOTS = "/workspace/work/iron-sails/shots"
RES = []


def check(name, ok, detail=""):
    RES.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (("  " + str(detail)) if detail else ""), flush=True)


def main():
    errs = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        pg.goto(URL)
        pg.wait_for_timeout(600)
        # 무기 6종 × 레벨 5 × 진화
        weps = ["broadside", "swivel", "harpoon", "mortar", "flame", "escort"]
        for cap in ["jack", "lina", "bram"]:
            pg.evaluate("([c])=>IS.debug.start('campaign',c)", [cap])
            pg.wait_for_timeout(120)
            for z in range(3):
                pg.evaluate("(z)=>IS.debug.setZone(z)", [z])
                pg.wait_for_timeout(60)
                for w in weps:
                    for lv in (1, 3, 5):
                        pg.evaluate("([w,l])=>{IS.debug.wep(w,l);IS.debug.pas('powder',3);IS.debug.pas('gunner',3);}", [w, lv])
                    pg.evaluate("(w)=>IS.debug.evolve(w)", [w])
                    pg.wait_for_timeout(80)
                    fc = pg.evaluate("IS.debug.frameCheck()")
                    check(f"{cap} z{z} {w} evo 렌더", abs(fc["a"] - 1) < 0.01 and abs(fc["d"] - 1) < 0.01 and fc["finite"] and fc["gco"] == "source-over" and fc["alpha"] == 1, {k: fc[k] for k in ("a", "d", "finite", "alpha", "gco")})
            # 보스 3종
        for cap in ["jack", "lina", "bram"]:
            for z in range(3):
                pg.evaluate("([c,z])=>{IS.debug.start('campaign',c);IS.debug.god();IS.debug.stress();IS.debug.boss(z);}", [cap, z])
                pg.wait_for_timeout(400)
                pg.evaluate("()=>{for(let i=0;i<180;i++){try{IS.debug.frameCheck()}catch(e){window.__e=e}}}")
                fc = pg.evaluate("IS.debug.frameCheck()")
                st = pg.evaluate("IS.state()")
                check(f"{cap} {['크라켄','화산선','유령함'][z]} 보스 렌더", fc["finite"] and st["boss"] is not None, {k: fc[k] for k in ("a", "d", "finite")})
                check(f"{cap} {['크라켄','화산선','유령함'][z]} 이름", st["boss"] and st["boss"]["name"], st["boss"] and st["boss"]["name"])
                pg.screenshot(path=f"{SHOTS}/stress_boss_{z}_{cap}.png")
        # 선체 3단계
        for lvl, hull in [(1, "sloop"), (4, "brig"), (8, "galleon")]:
            pg.evaluate("IS.debug.start('campaign','jack')")
            pg.evaluate("(l)=>{IS.debug.level(l);IS.debug.wep('broadside',5);}", [lvl])
            pg.wait_for_timeout(150)
            st = pg.evaluate("IS.state()")
            check(f"선체 {hull}", st["ship"] == hull, st["ship"])
            pg.evaluate("()=>{for(let i=0;i<60;i++)IS.debug.frameCheck()}")
            pg.screenshot(path=f"{SHOTS}/stress_hull_{lvl}.png")
        # 전체 렌더 스트레스
        r = pg.evaluate("IS.debug.renderStress()")
        check("renderStress 로그", any("ok" in x for x in r["log"]), r["log"])
        # 콘솔 에러
        upd = pg.evaluate("window.__isUpdErr?String(window.__isUpdErr):null")
        rnd = pg.evaluate("window.__isErr?String(window.__isErr):null")
        uie = pg.evaluate("window.__isUiErr?String(window.__isUiErr):null")
        check("업데이트 예외 없음", upd is None, upd)
        check("렌더 예외 없음", rnd is None, rnd)
        check("UI 예외 없음", uie is None, uie)
        check("pageerror/console.error 0", len(errs) == 0, errs[:5])
        b.close()
    ok = sum(1 for r in RES if r[1])
    print(f"\n=== {ok}/{len(RES)} PASS ===")
    json.dump([{"name": n, "ok": o, "detail": str(d)} for n, o, d in RES],
              open("/workspace/work/iron-sails/render_stress.json", "w"), ensure_ascii=False, indent=1)


main()
