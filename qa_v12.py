#!/usr/bin/env python3
"""v1.2.0 회귀: 가로 레벨업 여백 압축, 보스 격노(3해역×3함장), 해역 랜드마크."""

import os, json
os.environ.setdefault("LD_LIBRARY_PATH",
                      "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
URL = "file:///workspace/downloads/iron-sails.html#qa"
SHOTS = "/workspace/work/iron-sails/shots"
RES = []


def check(name, ok, detail=""):
    RES.append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (("  " + str(detail)) if detail else ""), flush=True)


LEVEL_JS = """()=>{
 const q=(s)=>document.querySelector(s);
 const box=(e)=>{const r=e.getBoundingClientRect();return {y:r.y,h:r.height,bottom:r.bottom,x:r.x,w:r.width};};
 const cards=[...document.querySelectorAll('#cardList .card')].map(el=>{
   const r=el.getBoundingClientRect(); const ic=el.querySelector('.ic').getBoundingClientRect();
   const body=el.querySelector('.cbody').getBoundingClientRect();
   return {y:r.y,h:r.height,bottom:r.bottom,x:r.x,w:r.width,icTop:ic.top,icH:ic.height,bodyTop:body.top,bodyBottom:body.bottom};
 });
 const foot=box(q('#btnReroll')); const head=box(q('#screenLevel .sheet-head'));
 return {vw:innerWidth,vh:innerHeight,cards,foot,head,
   scroll:{w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}};
}"""


def main():
    errs = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        for w, h, tag, dpr in [(844, 390, "844x390", 2), (740, 360, "740x360", 2), (390, 844, "390x844", 3),
                               (360, 640, "360x640", 3), (1280, 800, "1280x800", 1)]:
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=dpr)
            pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)))
            pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
            pg.goto(URL); pg.wait_for_timeout(700)
            pg.evaluate("IS.debug.start('campaign','jack'); IS.debug.wep('broadside',5); IS.debug.pas('powder',2); IS.debug.wep('swivel',3)")
            pg.evaluate("IS.debug.forceCards(['wep:broadside','pas:powder','evo:broadside'])")
            pg.wait_for_timeout(350)
            L = pg.evaluate(LEVEL_JS)
            inside = all(c["y"] >= 0 and c["bottom"] <= h + 1 and c["x"] >= 0 and c["x"] + c["w"] <= w + 1 for c in L["cards"])
            nover = all(c["bottom"] <= L["foot"]["y"] + 1 for c in L["cards"])
            # 카드 안 내용이 카드 높이의 60% 이상을 차지(여백 압축)
            fills = [round((c["bodyBottom"] - c["icTop"]) / c["h"], 2) for c in L["cards"]]
            gaps = [round(c["icTop"] - c["y"], 1) for c in L["cards"]]
            check(f"{tag} 레벨 카드 3장 화면 안·버튼 비겹침", inside and nover, {"cards": L["cards"], "foot": L["foot"]})
            if w > 520:
                check(f"{tag} 레벨 카드 내용 채움 ≥ 60%", all(f >= 0.60 for f in fills), {"fill": fills, "topGap": gaps})
            else:
                check(f"{tag} 레벨 카드 3장 동일 높이·간격", len({round(c["h"]) for c in L["cards"]}) == 1, [c["h"] for c in L["cards"]])
            check(f"{tag} 레벨 화면 넘침 없음", L["scroll"]["w"] <= w + 1 and L["scroll"]["h"] <= h + 1, L["scroll"])
            if w > h and h <= 540:
                check(f"{tag} 가로 카드 높이 ≤ 245", all(c["h"] <= 245 for c in L["cards"]), [c["h"] for c in L["cards"]])
                check(f"{tag} 가로 카드 위 여백 ≤ 45", all(g <= 45 for g in gaps), gaps)
            pg.screenshot(path=f"{SHOTS}/v12_qa_level_{tag}.png")
            pg.close()

        # ---- 보스 격노: 3해역 × 3함장 ----
        pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=3)
        pg.on("pageerror", lambda e: errs.append("pageerror:" + str(e)))
        pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
        pg.goto(URL); pg.wait_for_timeout(700)
        names = ["심해의 크라켄", "철갑 화산선 바르바로사", "유령 전열함 플라이잉 호크"]
        for cap in ("jack", "lina", "bram"):
            for z in range(3):
                pg.evaluate("([c,z])=>{IS.debug.start('campaign',c); IS.debug.god(); IS.debug.wep('broadside',5); IS.debug.pas('powder',3); IS.debug.boss(z);}", [cap, z])
                pg.wait_for_timeout(300)
                st = pg.evaluate("IS.debug.state()")
                pre_rage = st["boss"]["rage"]
                pg.evaluate("IS.debug.rage()")
                pg.wait_for_timeout(120)
                st2 = pg.evaluate("IS.debug.state()")
                bossbar = pg.evaluate("()=>({rage:document.getElementById('bossbar').classList.contains('rage'),title:document.getElementById('bossTitle').textContent})")
                banner = pg.evaluate("()=>document.getElementById('banner').textContent")
                # 3초 실제 진행: 예고선·탄막이 나오는지
                pg.evaluate("IS.debug.step(180)")
                st3 = pg.evaluate("IS.debug.state()")
                kinds = st3["boss"]["warnKinds"] if st3["boss"] else []
                check(f"{cap} z{z+1} 격노 진입(HP 50%)", (not pre_rage) and st2["boss"] and st2["boss"]["rage"], st2["boss"] and st2["boss"]["hp"])
                check(f"{cap} z{z+1} 보스바 격노 표시", bossbar["rage"] and bossbar["title"].startswith("격노"), bossbar)
                check(f"{cap} z{z+1} 격노 배너", "격노" in banner, banner[:60])
                check(f"{cap} z{z+1} 격노 후 공격 패턴", st3["ebullets"] >= 0 and st3["ebullets"] + st3["warns"] > 0,
                      {"eb": st3["ebullets"], "warns": st3["warns"], "kinds": kinds[:8]})
                fc = pg.evaluate("IS.debug.frameCheck()")
                check(f"{cap} z{z+1} 격노 렌더 항등", abs(fc["a"] - 1) < 0.01 and fc["finite"] and fc["gco"] == "source-over", fc)
                if cap == "jack":
                    pg.screenshot(path=f"{SHOTS}/v12_qa_rage_z{z}.png")
        # ---- 랜드마크 ----
        pg.evaluate("IS.debug.start('campaign','jack')")
        want = [["lighthouse"], ["volcano"], ["ice"]]
        for z in range(3):
            pg.evaluate("(z)=>IS.debug.setZone(z)", z); pg.wait_for_timeout(200)
            st = pg.evaluate("IS.debug.state()")
            ok = len(st["landmarks"]) >= 2 and all(k == want[z][0] for k in st["landmarks"])
            far = all(abs(x) > 400 or abs(y) > 400 for x, y in st["landmarkPos"])
            check(f"z{z+1} 랜드마크 {want[z][0]} 배치", ok and far, {"kinds": st["landmarks"], "pos": st["landmarkPos"]})
            pos = st["landmarkPos"][0]
            pg.evaluate("([x,y])=>{IS.debug.move(x-90,y+40); const S=IS.S; S.cam.x=x-100; S.cam.y=y+40; S.paused=true;}", pos)
            pg.wait_for_timeout(300)
            fc = pg.evaluate("IS.debug.frameCheck()")
            check(f"z{z+1} 랜드마크 렌더 항등", abs(fc["a"] - 1) < 0.01 and fc["finite"] and fc["gco"] == "source-over", fc)
            pg.screenshot(path=f"{SHOTS}/v12_qa_lm_z{z}.png")
            pg.evaluate("()=>{IS.S.paused=false}")
        check("pageerror/console.error 0", len(errs) == 0, errs[:5])
        b.close()
    ok = sum(1 for r in RES if r["ok"])
    print(f"\n=== {ok}/{len(RES)} PASS ===")
    json.dump(RES, open("/workspace/work/iron-sails/probe_v12.json", "w"), ensure_ascii=False, indent=1)
    return 0 if ok == len(RES) else 1


if __name__ == "__main__":
    raise SystemExit(main())
