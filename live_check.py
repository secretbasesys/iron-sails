#!/usr/bin/env python3
"""라이브 검수: 배포된 Pages에서 실제 로드·플레이·허브 카드 확인."""
import os, math, time, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "https://secretbasesys.github.io/iron-sails/#qa"
SHOTS = "/workspace/work/iron-sails/shots"
RES = []


def check(n, ok, d=""):
    RES.append((n, bool(ok), d))
    print(("PASS " if ok else "FAIL ") + n + (("  " + str(d)) if d else ""), flush=True)


def main():
    errs = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        for tag, w, h, dpr in [("390", 390, 844, 3), ("1280", 1280, 800, 1), ("844x390", 844, 390, 2)]:
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=dpr)
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            r = pg.goto(URL, wait_until="load")
            check(f"live {tag} HTTP", r.status == 200, r.status)
            pg.wait_for_timeout(900)
            check(f"live {tag} 타이틀", pg.is_visible("#screenTitle"))
            ver = pg.evaluate("IS.version()")
            check(f"live {tag} 버전", ver == "1.4.0", ver)
            pg.click("#btnStart"); pg.wait_for_timeout(250)
            pg.click("#capList .capcard:first-child"); pg.wait_for_timeout(500)
            check(f"live {tag} 전투 진입", pg.eval_on_selector("#hud", "e=>!e.classList.contains('hidden')"))
            ps = pg.evaluate("""()=>{const im=document.getElementById('capFace');
              if(!im||!im.getAttribute('src')||!im.naturalWidth) return {ok:false};
              const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
              const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height).data;
              let lit=0;for(let i=0;i<d.length;i+=4){if(d[i+3]>0&&d[i]+d[i+1]+d[i+2]>40)lit++;}
              return {ok:lit>400,lit:lit,cap:im.dataset.cap||''};}""")
            check(f"live {tag} 함장 초상화 픽셀", ps.get("ok"), ps)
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
            # v1.4.0: 해적 보물 3택 · HUD 칩 · 기믹 렌더
            for _ in range(6):
                if pg.evaluate("IS.state().screen") != "level":
                    break
                pg.click("#cardList .card:first-child"); pg.wait_for_timeout(160)
            pg.evaluate("IS.debug.openRelic()")
            pg.wait_for_timeout(300)
            rc = pg.evaluate("IS.debug.relicCards()")
            check(f"live {tag} 해적 보물 3택", pg.evaluate("IS.state().screen") == "relic" and len(rc) == 3, rc)
            pg.screenshot(path=f"{SHOTS}/live_{tag}_relic.png")
            if rc:
                pg.click("#relicList .card:first-child"); pg.wait_for_timeout(280)
                chip = pg.evaluate("()=>({n:document.querySelectorAll('#relicRow .rchip').length, relics:Object.keys(IS.state().relics||{})})")
                check(f"live {tag} 보물 HUD 칩", chip["n"] >= 1, chip)
            pg.evaluate("()=>{const S=IS.S; G.spawnCurrent(S.player.x,S.player.y,0.3); G.spawnMine(S.player.x+150,S.player.y); G.spawnDrift(S.player.x-160,S.player.y,'gold'); IS.debug.step(6);}")
            gm = pg.evaluate("()=>({cur:IS.state().currents, mines:IS.state().mines, drifts:IS.state().drifts, curOn:IS.state().curOn})")
            check(f"live {tag} 해류·기뢰·표류 렌더", gm["cur"] >= 1 and gm["mines"] >= 1 and gm["drifts"] >= 1, gm)
            zmax = pg.evaluate("IS.state().zoneMax")
            check(f"live {tag} 해역 150초", zmax == 150, zmax)
            # 자연 플레이 레벨업은 획득 동선에 좌우되므로, 레벨업 화면 기능을 직접 확인한다
            pg.evaluate("IS.debug.xp(20)")
            pg.wait_for_timeout(400)
            check(f"live {tag} 레벨업 카드", pg.evaluate("IS.state().screen") == "level" and pg.eval_on_selector_all("#cardList .card", "e=>e.length") == 3)
            pg.screenshot(path=f"{SHOTS}/live_{tag}_level.png")
            pg.evaluate("IS.debug.skipLevels()")
            fps = pg.evaluate("""()=>new Promise(r=>{let n=0,t0=performance.now();function f(){n++;if(performance.now()-t0<1500)requestAnimationFrame(f);else r(Math.round(n/((performance.now()-t0)/1000)));}requestAnimationFrame(f);})""")
            check(f"live {tag} fps", fps >= 45, fps)
            # 도감 · 오늘의 항해 (로컬 파일 아닌 라이브에서도)
            pg.evaluate("IS.debug.skipLevels()")
            pg.evaluate("IS.debug.codex('wep')"); pg.wait_for_timeout(350)
            check(f"live {tag} 도감", pg.is_visible("#screenCodex") and pg.eval_on_selector_all("#codexTabs .tab", "e=>e.length") == 9)
            pg.screenshot(path=f"{SHOTS}/live_{tag}_codex.png")
            pg.click("#screenCodex .x"); pg.wait_for_timeout(250)
            pg.evaluate("IS.debug.skipLevels()")
            pg.evaluate("IS.debug.daily('jack')"); pg.wait_for_timeout(600)
            mods = pg.evaluate("IS.state().mods")
            check(f"live {tag} 오늘의 항해 변형 2종", isinstance(mods, list) and len(mods) == 2, mods)
            # v1.2.0: 레벨업 카드 여백·보스 격노·랜드마크
            pg.evaluate("IS.debug.skipLevels()")
            pg.evaluate("IS.debug.forceCards(['wep:broadside','pas:powder','evo:broadside'])")
            pg.wait_for_timeout(300)
            cards = pg.evaluate("IS.debug.cards()")
            pg.screenshot(path=f"{SHOTS}/live_{tag}_v12_level.png")
            if w > h and h <= 540:
                check(f"live {tag} 가로 레벨 카드 높이 ≤ 245", all(c["h"] <= 245 for c in cards), [c["h"] for c in cards])
            check(f"live {tag} 레벨 카드 3장", len(cards) == 3, cards)
            pg.evaluate("IS.debug.skipLevels()")
            st = pg.evaluate("({z:IS.debug.setZone(1)})")
            pg.evaluate("IS.debug.boss(1)")
            pg.wait_for_timeout(250)
            pg.evaluate("IS.debug.rage()")
            pg.wait_for_timeout(150)
            st = pg.evaluate("IS.debug.state()")
            bb = pg.evaluate("()=>document.getElementById('bossbar').className")
            check(f"live {tag} 보스 격노", st["boss"] and st["boss"]["rage"] and "rage" in bb, {"boss": st["boss"], "bar": bb})
            check(f"live {tag} 랜드마크", st["landmarks"] == ["volcano", "volcano", "volcano"], st["landmarks"])
            pg.screenshot(path=f"{SHOTS}/live_{tag}_v12_rage.png")
            pg.evaluate("IS.debug.skipLevels()")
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
        hs = pg.evaluate("async()=>{const r=await fetch('games.json');const d=await r.json();const g=d.games.find(x=>x.slug==='iron-sails');return g?{v:g.version,tags:g.tags}:null;}")
        check("허브 카드 v1.4.0", hs and hs.get("v") == "v1.4.0", hs)
        pg.screenshot(path=f"{SHOTS}/live_hub.png", full_page=False)
        pg.close()
        b.close()
    ok = sum(1 for r in RES if r[1])
    print(f"=== {ok}/{len(RES)} PASS ===")
    json.dump([{"name": n, "ok": o, "detail": str(d)} for n, o, d in RES], open("/workspace/work/iron-sails/live_report.json", "w"), ensure_ascii=False, indent=1)


main()
