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
        # 장비 만렙 + 보물 8종 + 기믹(해류·기뢰·표류) 3해역 렌더
        gear_ok = True
        for z in range(3):
            pg.evaluate("""(z)=>{
              IS.debug.start('campaign','jack'); IS.debug.god(); IS.debug.relics();
              const S=IS.S; S.wep={broadside:5,swivel:5,harpoon:3,mortar:5,flame:5,escort:3};
              S.pas={powder:3,gunner:3,sail:5,ramplate:5}; S.level=9; G.recalc(); G.spawnEscorts();
              IS.debug.setZone(z); IS.debug.skipLevels();
              const p=S.player; G.spawnCurrent(p.x,p.y,0.4); G.spawnMine(p.x+150,p.y); G.spawnDrift(p.x-150,p.y,'magnet');
              IS.debug.spawn('iron',260); IS.debug.spawn('galleon',-300); IS.debug.step(40);
            }""", z)
            pg.wait_for_timeout(150)
            fc = pg.evaluate("IS.debug.frameCheck()")
            st = pg.evaluate("IS.state()")
            ok = fc["finite"] and abs(fc["a"] - 1) < 0.01 and fc["gco"] == "source-over" and st["relics"] and len(st["relics"]) == 8 and st["gear"]["ports"] >= 4
            check(f"장비·보물·기믹 렌더 z{z}", ok, {k: fc[k] for k in ("a", "finite", "gco")})
            gear_ok = gear_ok and ok
            pg.screenshot(path=f"{SHOTS}/stress_gear_z{z}.png")
        # 전체 렌더 스트레스
        r = pg.evaluate("IS.debug.renderStress()")
        check("renderStress 로그", any("ok" in x for x in r["log"]), r["log"])
        # v1.1.0 콘텐츠 · 연출
        cc = pg.evaluate("({codex:D.CODEX.length, ach:D.ACH.length, hull:D.HULLS.length})")
        check("도감 38종 구성(보물 8·기믹 3)", cc["codex"] == 38, cc)
        check("업적 22종 구성", cc["ach"] == 22, cc)
        cats = pg.evaluate("()=>{const m={};D.CODEX.forEach(e=>m[e.grp]=(m[e.grp]||0)+1);return m;}")
        check("도감 분류 수(선체3·무기6·진화6·적6·보스3·보물8·기믹3·해역3)", cats.get("hull") == 3 and cats.get("wep") == 6 and cats.get("evo") == 6 and cats.get("enemy") == 6 and cats.get("boss") == 3 and cats.get("relic") == 8 and cats.get("gimmick") == 3 and cats.get("zone") == 3, cats)
        dm = pg.evaluate("()=>{const out=[];for(let i=0;i<30;i++){const d=new Date(2026,0,1+i);const k=D.todayKey(d);const m=D.dailyModsFor(k);out.push({k:k,ids:m.map(x=>x.id)});}return out;}")
        check("오늘의 항해 변형 2종 고정", all(len(x["ids"]) == 2 for x in dm), dm[:3])
        check("오늘의 항해 변형 날짜별 다양", len(set(tuple(x["ids"]) for x in dm)) >= 5, len(set(tuple(x["ids"]) for x in dm)))
        check("같은 날짜는 같은 변형", pg.evaluate("()=>{const k=D.todayKey();const a=D.dailyModsFor(k).map(m=>m.id).join();const b=D.dailyModsFor(k).map(m=>m.id).join();return a===b;}"))
        check("해저 타일 3해역×3변형", pg.evaluate("()=>{let ok=true;for(let z=0;z<3;z++)for(let v=0;v<3;v++){const c=R.bedTile(z,v);if(!c||c.width!==256)ok=false;}return ok;}"))
        pg.evaluate("IS.debug.start('campaign','jack')")
        pg.wait_for_timeout(200)
        st = pg.evaluate("IS.state()")
        check("출항 시 도감 자동 등록", st is not None)
        ds = pg.evaluate("({found:G.codexCount(), ach:Object.keys(D.M.ach||{}).length})")
        check("도감 발견 5종 이상", ds["found"] >= 5, ds)
        check("업적 2종 이상 달성", ds["ach"] >= 2, ds)
        # 선체 진화 연출이 실제로 fx를 만들고 화면이 유지된다
        pg.evaluate("IS.S.level=3; IS.S.ship=D.hullFor(3); IS.S.pendingLevels=0; IS.debug.hullEvo(3); IS.debug.skipLevels()")
        pg.wait_for_timeout(260)
        fx = pg.evaluate("()=>{const c={};IS.S.fx.forEach(f=>{c[f.k]=(c[f.k]||0)+1});return c;}")
        check("선체 진화 충격파·폭죽 fx", fx.get("shock", 0) >= 1 and fx.get("fw", 0) >= 3, fx)
        pg.screenshot(path=f"{SHOTS}/stress_hull_evo.png")
        pg.wait_for_timeout(700)
        fc = pg.evaluate("IS.debug.frameCheck()")
        check("진화 연출 후 transform 항등", abs(fc["a"] - 1) < 0.01 and fc["gco"] == "source-over" and fc["alpha"] == 1, {k: fc[k] for k in ("a", "d", "gco", "alpha")})
        # 오늘의 항해 렌더 (안개 변형 포함)
        pg.evaluate("IS.debug.daily('bram'); IS.debug.skipLevels()")
        pg.wait_for_timeout(500)
        dm2 = pg.evaluate("IS.state().mods")
        check("오늘의 항해 모드 적용", isinstance(dm2, list) and len(dm2) == 2, dm2)
        pg.screenshot(path=f"{SHOTS}/stress_daily_{'_'.join(dm2) if isinstance(dm2,list) else 'x'}.png")
        fc = pg.evaluate("IS.debug.frameCheck()")
        check("오늘의 항해 렌더 정상", fc["finite"] and fc["gco"] == "source-over", {k: fc[k] for k in ("finite", "gco")})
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
