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


PORTRAIT_JS = """()=>{const im=document.getElementById('capFace');
  if(!im) return {ok:false,why:'no img'};
  if(!im.getAttribute('src')) return {ok:false,why:'src empty'};
  if(!im.naturalWidth) return {ok:false,why:'not decoded', complete:im.complete};
  const c=document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight;
  const g=c.getContext('2d'); g.drawImage(im,0,0);
  const d=g.getImageData(0,0,c.width,c.height).data; let lit=0, cols={};
  for(let i=0;i<d.length;i+=4){ const s=d[i]+d[i+1]+d[i+2]; if(d[i+3]>0 && s>40) lit++; cols[(d[i]>>5)+'_'+(d[i+1]>>5)+'_'+(d[i+2]>>5)]=1; }
  const r=im.getBoundingClientRect();
  return {ok:lit>400, lit:lit, colors:Object.keys(cols).length, nw:im.naturalWidth, nh:im.naturalHeight,
          w:Math.round(r.width), h:Math.round(r.height), cap:im.dataset.cap||''};}"""


def overflow(pg):
    return pg.evaluate("()=>({sw:document.documentElement.scrollWidth, iw:window.innerWidth, sh:document.documentElement.scrollHeight, ih:window.innerHeight})")


def steer_to(pg, ang, w, h, hold=140):
    cx, cy = w * 0.30, h * 0.62
    pg.mouse.move(cx + math.cos(ang) * 66, cy + math.sin(ang) * 66)


def clear_levels(pg):
    """레벨업·해적 보물 화면을 실제 클릭으로 정리한다."""
    for _ in range(14):
        sc = pg.evaluate("IS.state().screen")
        if sc == "level":
            pg.click("#cardList .card:first-child")
            pg.wait_for_timeout(140)
        elif sc == "relic":
            pg.click("#relicList .card:first-child")
            pg.wait_for_timeout(140)
        else:
            break


def play(pg, secs, w, h, tag=""):
    """실제 포인터 드래그로 조타하며 싸운다. 레벨업 카드는 실제 클릭."""
    t0 = time.time()
    cx, cy = w * 0.30, h * 0.62
    pg.mouse.move(cx, cy)
    pg.mouse.down()
    frames = 0
    while time.time() - t0 < secs:
        st = pg.evaluate("IS.state()")
        if st["screen"] in ("level", "relic"):
            pg.mouse.up()
            pg.wait_for_timeout(120)
            sel = "#cardList .card:first-child" if st["screen"] == "level" else "#relicList .card:first-child"
            pg.click(sel)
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
    ps0 = pg.evaluate(PORTRAIT_JS)
    check(f"{tag} 출항 직후 함장 초상화 픽셀", ps0.get("ok"), ps0)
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
    # 돌격 (직전 격침 경험치로 레벨업 화면이 떠 있을 수 있으니 먼저 정리)
    clear_levels(pg)
    cd0 = pg.evaluate("IS.state().ramCd")
    pg.click("#btnRam")
    pg.wait_for_timeout(120)
    cd1 = pg.evaluate("IS.state().ramCd")
    check(f"{tag} 돌격 버튼", cd1 > 0.5, f"cd {cd0}->{cd1:.2f}")
    # 일시정지
    clear_levels(pg)
    pg.click("#btnPause")
    pg.wait_for_timeout(200)
    check(f"{tag} 일시정지", pg.is_visible("#screenPause"))
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_pause.png")
    pg.click("#btnResume")
    pg.wait_for_timeout(200)
    # 해적 보물 3택 (정예 상자·보스 격침에서 열린다)
    for _ in range(4):
        if pg.evaluate("IS.state().screen") == "play":
            break
        if pg.evaluate("IS.state().screen") == "level":
            pg.click("#cardList .card:first-child"); pg.wait_for_timeout(160)
        else:
            break
    pg.evaluate("IS.debug.openRelic()")
    pg.wait_for_timeout(260)
    rcards = pg.evaluate("IS.debug.relicCards()")
    check(f"{tag} 해적 보물 3택", pg.evaluate("IS.state().screen") == "relic" and len(rcards) == 3, rcards)
    rbox = pg.evaluate("""()=>Array.prototype.map.call(document.querySelectorAll('#relicList .card'), b=>{const r=b.getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)};})""")
    if w <= 520 and len(rbox) == 3:
        check(f"{tag} 보물 카드 전체 폭·세로 배치",
              all(c["w"] >= w - 30 for c in rbox) and rbox[0]["y"] + rbox[0]["h"] <= rbox[1]["y"] + 1 and rbox[1]["y"] + rbox[1]["h"] <= rbox[2]["y"] + 1, rbox)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_relic.png")
    if rcards:
        for _ in range(5):
            if pg.evaluate("IS.state().screen") != "relic":
                break
            pg.click("#relicList .card:first-child")
            pg.wait_for_timeout(200)
        sc_after = pg.evaluate("IS.state().screen")
        check(f"{tag} 보물 선택 후 전투 복귀", sc_after in ("play", "level"), sc_after)
        pg.wait_for_timeout(300)
        chip = pg.evaluate("()=>({n:document.querySelectorAll('#relicRow .rchip').length, relics:Object.keys(IS.state().relics||{}), key:document.getElementById('relicRow').dataset.key||'', screen:IS.state().screen})")
        check(f"{tag} HUD 보물 칩", chip["n"] >= 1, chip)
    stp = pg.evaluate("IS.state()")
    check(f"{tag} 계속 항해", stp["screen"] in ("play", "level") and (not stp.get("paused") or stp["screen"] == "level"), stp["screen"])
    # 새로고침 이어하기
    lvl0 = pg.evaluate("IS.state().level")
    pg.evaluate("IS.debug.save()")
    pg.reload(); pg.wait_for_timeout(800)
    check(f"{tag} 이어하기 버튼", pg.is_visible("#btnResumeRun"), pg.inner_text("#btnResumeRun"))
    pg.click("#btnResumeRun"); pg.wait_for_timeout(600)
    st2 = pg.evaluate("IS.state()")
    check(f"{tag} 새로고침 이어하기", st2["screen"] == "play" and st2["level"] >= lvl0, f"lv {lvl0}->{st2['level']}")
    # 함장 초상화 픽셀 — 이어하기 후 빈 네모 금지
    ps = pg.evaluate(PORTRAIT_JS)
    check(f"{tag} 이어하기 후 함장 초상화 픽셀", ps.get("ok"), ps)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_portrait.png")
    # 레벨업 3택 레이아웃
    pg.evaluate("IS.debug.xp(400)")
    pg.wait_for_timeout(350)
    cards = pg.evaluate("IS.debug.cards()")
    box = pg.evaluate("IS.debug.cardBox()")
    ok3 = len(cards) == 3
    check(f"{tag} 레벨업 카드 3장", ok3, cards)
    if w <= 520:
        wide = all(c["w"] >= w - 30 for c in cards)
        stacked = cards[0]["y"] + cards[0]["h"] <= cards[1]["y"] + 1 and cards[1]["y"] + cards[1]["h"] <= cards[2]["y"] + 1
        check(f"{tag} 레벨업 리스트 카드 전체 폭", wide, [c["w"] for c in cards])
        check(f"{tag} 레벨업 카드 세로 배치", stacked, cards)
    check(f"{tag} 레벨업 선체 등급 표시", pg.eval_on_selector_all("#lvHull .hs-chip", "e=>e.length") == 3)
    check(f"{tag} 레벨업 화면 넘침 없음", overflow(pg)["sw"] <= w + 1)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_level.png")
    # 진화 배지: 조건을 갖추면 금색 배지가 붙는다
    pg.evaluate("IS.debug.skipLevels()")
    pg.evaluate("IS.debug.wep('broadside',4); IS.debug.pas('powder',2); IS.debug.forceCards(['wep:broadside','pas:powder','pas:sail'])")
    pg.wait_for_timeout(300)
    badge = pg.eval_on_selector_all("#cardList .evbadge", "e=>e.map(x=>x.textContent)")
    check(f"{tag} 진화 가능 배지", any("진화" in b for b in badge), badge)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_evo_ready.png")
    pg.evaluate("IS.debug.skipLevels()")
    # 침몰 애니메이션: 격침 직후 잠시 시체가 남아 가라앉는다
    pg.evaluate("IS.debug.spawn('sloop',120); IS.debug.spawn('ram',140)")
    pg.wait_for_timeout(250)
    pg.evaluate("IS.debug.killAll()")
    sinking = pg.evaluate("IS.state().enemies")
    pg.wait_for_timeout(1400)
    cleared = pg.evaluate("()=>IS.S.enemies.filter(e=>e.dead).length")
    check(f"{tag} 침몰 연출 유지 후 제거", sinking > 0 and cleared == 0, f"{sinking}->dead={cleared}")
    pg.evaluate("IS.debug.skipLevels()")
    # 도감
    pg.evaluate("IS.debug.codex('hull')")
    pg.wait_for_timeout(300)
    check(f"{tag} 도감 열림", pg.is_visible("#screenCodex"))
    check(f"{tag} 도감 탭 9개", pg.eval_on_selector_all("#codexTabs .tab", "e=>e.length") == 9)
    check(f"{tag} 도감 선체 3종", pg.eval_on_selector_all("#codexBody .crow", "e=>e.length") == 3)
    check(f"{tag} 도감 넘침 없음", overflow(pg)["sw"] <= w + 1)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_codex.png")
    pg.click("#screenCodex .x")
    pg.wait_for_timeout(250)
    pg.evaluate("IS.debug.skipLevels()")
    # 오늘의 항해
    pg.reload(); pg.wait_for_timeout(900)
    pg.click("#btnDaily")
    pg.wait_for_timeout(250)
    check(f"{tag} 오늘의 항해 변형 안내", pg.eval_on_selector_all("#capMode .mchip", "e=>e.length") >= 3)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_daily_caps.png")
    pg.click("#capList .capcard:first-child")
    pg.wait_for_timeout(400)
    mods = pg.evaluate("IS.state().mods")
    check(f"{tag} 오늘의 항해 변형 2종 적용", len(mods) == 2, mods)
    check(f"{tag} HUD 변형 표시", pg.eval_on_selector("#modLine", "e=>!e.classList.contains('hidden')"))
    ps2 = pg.evaluate(PORTRAIT_JS)
    check(f"{tag} 오늘의 항해 초상화", ps2.get("ok"), ps2)
    pg.screenshot(path=f"{SHOTS}/e2e_{tag}_daily.png")
    clear_levels(pg)
    pg.evaluate("IS.debug.skipLevels()")
    # 보스
    clear_levels(pg)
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
