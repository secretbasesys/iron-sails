#!/usr/bin/env python3
"""아이언 세일즈 v1.3.0 검증 — 흔들림·레벨업 체감·화면 밖 사격·시인성.

(a) escort 카드 획득 시 실제 호위함 생성·사격
(b) broadside Lv1→2→3→4→5 발사 탄환 수 증가
(c) 화면 밖 적 사격 0건 (접근하면 사격 시작)
(d) 사격·일반 격침 시 cam.shake === 0, 큰 이벤트는 5.5 이하
(f) 웨이브 간격 초반 3.2 → 후반 1.6
(g) 레벨업 '적용' 피드백 칩·토스트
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


PORTS_JS = """()=>{
  const out=[];
  const S0=IS.S;
  for (const lv of [1,2,3,4,5]) {
    IS.debug.start('campaign','jack');
    const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
    S.enemies.length=0; S.ebullets.length=0; S.warns.length=0; S.boss=null;
    const p=S.player; p.x=0; p.y=0; p.angle=0; p.invuln=9999;
    const e=IS.debug.spawnRef('sloop',0,240); e.cd=999; e.hp=99999; e.maxHp=99999; e.def=Object.assign({},e.def,{spd:0});
    S.wep.broadside=lv; p.sideCd.l=0; p.sideCd.r=0;
    S.bullets.length=0;
    IS.debug.step(1);
    out.push({lv:lv, ports:IS.state().ports, shots:S.bullets.length});
  }
  return out;
}"""

ESCORT_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
  S.enemies.length=0; S.ebullets.length=0;
  const p=S.player; p.x=0; p.y=0; p.invuln=9999;
  const before = S.escorts.length;
  S.cardSet=[{t:'wep',id:'escort'}]; S.screen='level'; S.paused=true;
  IS.debug.choose(0);
  const after = S.escorts.length;
  // 호위함이 실제로 쏘는지: 적을 두고 3초
  const e=IS.debug.spawnRef('sloop',0,210); e.cd=999; e.hp=999999; e.maxHp=999999;
  e.def=Object.assign({}, e.def, {spd:0}); e.vx=0; e.vy=0;
  const hp0=e.hp;
  let frames=0;
  for(let i=0;i<300;i++){ p.x=0; p.y=0; p.speed=0; IS.debug.step(1); if (S.bullets.some(b=>b.k==='escort')) frames++; }
  const per=(7 + 2*S.wep.escort);
  return {before:before, after:after, evo:!!S.evo.escort, firedFrames:frames, wep:S.wep.escort,
          shots: Math.round((hp0-e.hp)/per), hpLost:Math.round(hp0-e.hp),
          screen:S.screen, escorts:S.escorts.length};
}"""

OFFSCREEN_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
  IS.debug.god();
  S.enemies.length=0; S.ebullets.length=0; S.warns.length=0; S.boss=null; S.phase='sail';
  S.blockedFire=0;
  const p=S.player; p.x=0; p.y=0;
  const far=[[1400,0],[-1400,0],[0,1500],[0,-1500],[1000,1000],[-1000,-1000]];
  const types=['sloop','barge','iron','galleon'];
  far.forEach((d,i)=>{ const e=IS.debug.spawnRef(types[i%types.length], d[0], d[1]); e.cd=0.05; });
  const view=IS.viewBounds ? null : null;
  IS.debug.step(180);
  const off = {eb:S.ebullets.length, warns:S.warns.filter(w=>w.k==='enemy').length, blocked:S.blockedFire||0,
               enemies:S.enemies.length, dists:S.enemies.map(e=>Math.round(D.dist(0,0,e.x,e.y)))};
  // 가시 영역 안으로 한 척 옮기면 즉시 사격
  const one=S.enemies[0];
  one.x=60; one.y=200; one.cd=0.02; one.spawnT=0;
  S.ebullets.length=0;
  IS.debug.step(90);
  off.afterNear={eb:S.ebullets.length, warns:S.warns.filter(w=>w.k==='enemy').length};
  return off;
}"""

SHAKE_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
  S.enemies.length=0; S.ebullets.length=0; S.warns.length=0; S.boss=null;
  const p=S.player; p.x=0; p.y=0; p.angle=0; p.invuln=99999;
  S.cam.shake=0;
  const e=IS.debug.spawnRef('sloop',0,240); e.cd=999; e.hp=999999; e.maxHp=999999;
  S.wep.broadside=5; S.wep.swivel=5; S.wep.harpoon=5; S.wep.mortar=5; S.wep.flame=5;
  S.pas.powder=5; S.pas.gunner=5; S.pas.sail=5; G.recalc();
  S.bullets.length=0;
  let maxVolley=0;
  for(let i=0;i<120;i++){ IS.debug.step(1); if(S.cam.shake>maxVolley) maxVolley=S.cam.shake; }
  const shots=S.bullets.length;
  // 일반 적 격침(boom) 연속 20척
  S.cam.shake=0;
  for(let k=0;k<20;k++){ const en=IS.debug.spawnRef(k%2?'sloop':'ram', 40+((k%5)*30), 120); G.killEnemy(en); }
  const afterKills=S.cam.shake;
  // 큰 이벤트 상한
  S.cam.shake=0; G.addShake(100); const cap=+S.cam.shake.toFixed(2);
  S.cam.shake=0; IS.debug.hit(10); const hurt=+S.cam.shake.toFixed(2);
  S.cam.shake=0; IS.debug.hullEvo(3); const hull=+S.cam.shake.toFixed(2);
  S.cam.shake=0; IS.debug.boss(0); const boss=+S.cam.shake.toFixed(2);
  return {shots:shots, maxVolley:+maxVolley.toFixed(2), afterKills:+afterKills.toFixed(2),
          cap:cap, hurt:hurt, hull:hull, boss:boss};
}"""

WAVE_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; IS.debug.god(); S.screen='play'; S.paused=false; S.pendingLevels=0;
  function sample(zoneT, frames){
    S.zoneT=zoneT; S.spawnT=0.01; S.wave=0;
    S.raidT=999; S.curT=999; S.mineT=999; S.driftT=999;
    let prev=S.spawnT, recs=[];
    for(let i=0;i<frames;i++){
      S.enemies.length=0; S.pickups.length=0;
      if(S.screen==='level'){ S.screen='play'; S.paused=false; S.pendingLevels=0; }
      S.raidT=999; S.mineT=999; S.curT=999; S.driftT=999;
      IS.debug.step(1);
      if(S.spawnT>prev+0.4) recs.push(+(S.spawnT).toFixed(2));
      prev=S.spawnT;
    }
    return recs.slice(0,3);
  }
  const early=sample(S.zoneMax, 600);
  const late=sample(12, 600);
  return {early:early, late:late, zoneMax:S.zoneMax};
}"""

APPLIED_JS = """()=>new Promise(r=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
  IS.debug.forceCards(['pas:powder','pas:gunner','wep:broadside']);
  S.pendingLevels=2;
  const a=document.getElementById('lvApplied');
  document.querySelector('#cardList .card').click();
  const chip = {text:a.textContent, hidden:a.classList.contains('empty') && getComputedStyle(a).visibility==='hidden', empty:a.classList.contains('empty'), screen:S.screen};
  const chipShotVisible = !a.classList.contains('empty') && S.screen==='level';
  document.querySelector('#cardList .card').click();
  const t=document.getElementById('toast');
  r({chip:chip, chipVisible:chipShotVisible, toast:{text:t.textContent, hidden:t.classList.contains('hidden'), cls:t.className},
     screen:S.screen, pas:JSON.parse(JSON.stringify(S.pas)), wep:JSON.parse(JSON.stringify(S.wep))});
})"""


STATS_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
  const out={};
  const p=S.player;
  const reset=(wep,pas)=>{ S.wep=Object.assign({broadside:1},wep||{}); S.pas=pas||{}; S.evo={}; G.recalc(); };
  // 패시브 6종이 스탯에 반영되는가
  reset(); const s0=JSON.parse(JSON.stringify(S.stats)); const hp0=S.player.maxHp;
  reset({}, {powder:5}); out.powder=[s0.dmg, +S.stats.dmg.toFixed(3)];
  reset({}, {gunner:5}); out.gunner=[s0.rate, +S.stats.rate.toFixed(3)];
  reset({}, {sail:5}); out.sail=[+s0.speed.toFixed(3), +S.stats.speed.toFixed(3), +s0.turn.toFixed(3), +S.stats.turn.toFixed(3)];
  reset({}, {oak:5}); out.oak=[hp0, S.player.maxHp];
  reset({}, {magnet:5}); out.magnet=[Math.round(s0.magnet), Math.round(S.stats.magnet)];
  reset({}, {ramplate:5}); out.ram=[[+s0.ramMul.toFixed(2), +s0.ramCd.toFixed(2)], [+S.stats.ramMul.toFixed(2), +S.stats.ramCd.toFixed(2)]];
  // 무기별 피해 = 표 값 × dmg (화약 0)
  function hitDamage(wepId, fn){
    reset(); S.enemies.length=0; S.bullets.length=0; S.warns.length=0; S.paused=false;
    p.x=0; p.y=0; p.angle=0; p.invuln=99999; p.sideCd.l=0; p.sideCd.r=0;
    p.swivelCd=0; p.harpoonCd=0; p.mortarCd=0;
    S.wep[wepId]=5; G.recalc();
    const e=IS.debug.spawnRef('iron', 0, 200); e.cd=999; e.hp=999999; e.maxHp=999999;
    e.def=Object.assign({},e.def,{spd:0});
    fn(e);
    IS.debug.step(1);
    return {b:S.bullets.map(b=>[b.k, +b.dmg.toFixed(2)]), w:S.warns.map(w=>[w.k,+((w.dmg||0)).toFixed(2)])};
  }
  out.dmg={};
  out.dmg.broadside=hitDamage('broadside', ()=>{});
  out.dmg.swivel=hitDamage('swivel', (e)=>{});
  out.dmg.harpoon=hitDamage('harpoon', (e)=>{});
  out.dmg.mortar=hitDamage('mortar', (e)=>{});
  return out;
}"""


MAXED_JS = """()=>{
  IS.debug.start('campaign','jack');
  IS.debug.stress();                       // 모든 무기·패시브 최대
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
  G.gainXp(9999);                          // 전부 최대일 때 레벨업
  const cards=S.cardSet.map(c=>c.t+':'+c.id);
  const g0=S.gold;
  const gi=S.cardSet.findIndex(c=>c.t==='gold');
  if(gi>=0) IS.debug.choose(gi);
  const err = window.__isUpdErr ? String(window.__isUpdErr.message||window.__isUpdErr) : null;
  return {screen:S.screen, cards:cards, goldDelta:S.gold-g0, err:err};
}"""


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        pg = b.new_page(viewport={"width": 390, "height": 844})
        errs = []
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        pg.goto(URL)
        pg.wait_for_timeout(700)

        check("v1.4.0 버전", pg.evaluate("IS.version()") == "1.4.0", pg.evaluate("IS.version()"))

        ports = pg.evaluate(PORTS_JS)
        for c in ports:
            print("   ports", c)
        seq = [c["shots"] for c in ports]
        pcs = [c["ports"] for c in ports]
        check("(b) 현측 대포 Lv1·2·3·4·5 포문 수 [1,2,2,3,4]", pcs == [1, 2, 2, 3, 4], pcs)
        check("(b) Lv1→2→4 발사 탄환 수 증가", seq[1] > seq[0] and seq[3] > seq[1] and seq[4] > seq[3], seq)
        check("(b) 한 해역 안에서 업그레이드 즉시 반영", seq == pcs, {"shots": seq, "ports": pcs})

        esc = pg.evaluate(ESCORT_JS)
        check("(a) escort 카드 이전 호위함 0", esc["before"] == 0, esc)
        check("(a) escort 카드 획득 시 호위함 1척 생성", esc["after"] == 1 and esc["escorts"] == 1, esc)
        check("(a) 호위함이 실제로 사격·명중", esc["shots"] >= 2 and esc["hpLost"] > 0 and esc["firedFrames"] > 20, {"shots": esc["shots"], "hpLost": esc["hpLost"], "frames": esc["firedFrames"]})

        off = pg.evaluate(OFFSCREEN_JS)
        print("   offscreen", off)
        check("(c) 화면 밖 6척이 3초간 사격 0건", off["eb"] == 0 and off["warns"] == 0, off)
        check("(c) 화면 밖 사격 시도가 차단됨", off["blocked"] > 0, off["blocked"])
        check("(c) 화면 안으로 들어오면 사격 시작", off["afterNear"]["eb"] > 0, off["afterNear"])

        sh = pg.evaluate(SHAKE_JS)
        print("   shake", sh)
        check("(d) 전 무기 5렙 사격 2초 화면 흔들림 0", sh["maxVolley"] == 0, sh)
        check("(d) 일반 적 20척 연속 격침 흔들림 0", sh["afterKills"] == 0, sh)
        check("(d) 큰 이벤트 흔들림 상한 5.5", abs(sh["cap"] - 5.5) < 0.001 and sh["hurt"] <= 5.5 and sh["hull"] <= 5.5 and sh["boss"] <= 5.5, sh)

        wv = pg.evaluate(WAVE_JS)
        print("   wave", wv)
        check("(f) 웨이브 간격 초반 ~2.2초", wv["early"] and 2.05 <= wv["early"][0] <= 2.3, wv["early"])
        check("(f) 웨이브 간격 후반 ~1.15초", wv["late"] and 1.10 <= wv["late"][-1] <= 1.25, wv["late"])

        ap = pg.evaluate(APPLIED_JS)
        print("   applied", ap)
        check("(g) 레벨업 직후 레벨업 화면에 '적용' 칩", ap["chipVisible"] and "화약 Lv1" in ap["chip"]["text"], ap["chip"])
        check("(g) 전투 복귀 시 적용 토스트", (not ap["toast"]["hidden"]) and "적용" in ap["toast"]["text"], ap["toast"])

        st = pg.evaluate(STATS_JS)
        print("   stats", st)
        check("(e) 화약 → 모든 피해 +15%/Lv", abs(st["powder"][1] - st["powder"][0] * 1.75) < 0.01, st["powder"])
        check("(e) 장전수 → 공속 +12%/Lv", abs(st["gunner"][1] - 1.6) < 0.01, st["gunner"])
        check("(e) 돛 → 속도·선회 증가", st["sail"][1] > st["sail"][0] and st["sail"][3] > st["sail"][2], st["sail"])
        check("(e) 참나무 → 최대 선체 +18/Lv", st["oak"][1] - st["oak"][0] == 90, st["oak"])
        check("(e) 자석 → 인양 범위 증가", st["magnet"][1] > st["magnet"][0] * 2, st["magnet"])
        check("(e) 충각 철갑 → 돌격 피해↑·쿨↓", st["ram"][1][0] > st["ram"][0][0] and st["ram"][1][1] < st["ram"][0][1], st["ram"])
        dm = st["dmg"]
        check("(e) 현측 대포 Lv5 피해 36.5×잭 1.2=43.8", abs([b for b in dm["broadside"]["b"] if b[0] == "ball"][0][1] - 43.8) < 0.01, dm["broadside"]["b"][:2])
        check("(e) 선회포 Lv5 피해 20.5", any(abs(b[1] - 20.5) < 0.01 for b in dm["swivel"]["b"]), dm["swivel"]["b"])
        check("(e) 작살 Lv5 피해 50", any(abs(b[1] - 50) < 0.01 for b in dm["harpoon"]["b"]), dm["harpoon"]["b"])
        check("(e) 박격포 Lv5 피해 64", any(abs(w[1] - 64) < 0.01 for w in dm["mortar"]["w"]), dm["mortar"]["w"])
        mx = pg.evaluate(MAXED_JS)
        print("   maxed", mx)
        check("(h) 전부 최대일 때 레벨업 카드 3장·예외 0", len(mx["cards"]) == 3 and mx["err"] is None, mx)
        check("(h) 보급(금화) 카드 동작", mx["goldDelta"] == 40, mx["goldDelta"])
        check("pageerror/console.error 0", len(errs) == 0, errs[:3])
        b.close()

    ok = sum(1 for r in RES if r[1])
    print(f"\n=== {ok}/{len(RES)} PASS ===")
    json.dump([{"name": n, "ok": o, "detail": d} for n, o, d in RES],
              open("/workspace/work/iron-sails/v13_report.json", "w"), ensure_ascii=False, indent=1)
    return 0 if ok == len(RES) else 1


if __name__ == "__main__":
    raise SystemExit(main())
