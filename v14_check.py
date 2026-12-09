#!/usr/bin/env python3
"""아이언 세일즈 v1.4.0 검증 — 해류·기뢰·표류 보물·해적 보물 8종·함장 개성·히트스톱·템포·장비 외형."""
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


ZONE_JS = """()=>{
  const out=[];
  for (const mode of ['campaign','daily']) {
    IS.debug.start(mode,'jack');
    for (let z=0; z<3; z++) { IS.debug.setZone(z); out.push({mode:mode, z:z, max:IS.S.zoneMax, left:Math.round(IS.S.zoneT)}); }
  }
  return out;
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
      S.raidT=999;
      IS.debug.step(1);
      if(S.spawnT>prev+0.4) recs.push(+(S.spawnT).toFixed(2));
      prev=S.spawnT;
    }
    return recs.slice(0,3);
  }
  const early=sample(S.zoneMax, 500);
  const late=sample(10, 500);
  return {early:early, late:late, zoneMax:S.zoneMax};
}"""

CURRENT_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
  S.enemies.length=0; S.ebullets.length=0; S.warns.length=0;
  const p=S.player; p.x=0;p.y=0;p.angle=0; p.invuln=9999; S.cam.x=0;S.cam.y=0;
  S.currents.length=0; S.curT=999;
  const base={speed:IS.state().curSpeed, rate:IS.state().curRate};
  G.spawnCurrent(0,0,0.6);
  const c=S.currents[0]; c.x=0; c.y=0; c.ang=0.6; c.len=520; c.wid=130; c.drift=0;
  IS.debug.step(2);
  UI.syncHud(true);
  const inCur={on:IS.state().curOn, cur:IS.state().cur, speed:IS.state().curSpeed, rate:IS.state().curRate,
               hud:!document.getElementById('curChip').classList.contains('hidden')};
  // 해류 밖으로 이동 → 버프 소멸
  p.x=3000; p.y=3000; IS.debug.step(90);
  UI.syncHud(true);
  const out={on:IS.state().curOn, speed:IS.state().curSpeed, rate:IS.state().curRate,
             hud:!document.getElementById('curChip').classList.contains('hidden')};
  // 순풍의 인장
  S.relics.windward=1; G.recalc();
  p.x=0; p.y=0; S.currents[0].x=0; S.currents[0].y=0; S.currents[0].t=0;
  IS.debug.step(2);
  const seal={speed:IS.state().curSpeed, rate:IS.state().curRate};
  return {base:base, inCur:inCur, out:out, seal:seal};
}"""

MINE_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
  S.enemies.length=0; S.ebullets.length=0; S.warns.length=0; S.mines.length=0;
  const p=S.player; p.x=0;p.y=0;p.invuln=9999; S.cam.x=0;S.cam.y=0;
  S.relics={}; G.recalc();
  const e=IS.debug.spawnRef('iron', 80, 40); e.cd=999; e.spawnT=0;
  const e2=IS.debug.spawnRef('sloop', -55, 55); e2.cd=999; e2.spawnT=0;
  const hp0=e.hp, hp20=e2.hp, php=p.hp;
  const m=IS.debug.spawnMine(0, 60); const mm=S.mines[0]; mm.armT=0;
  IS.debug.mineBoom(0);
  const after={hp:e.hp, hp0:hp0, burn:e.burn, e2hp:e2.hp, e2hp0:hp20, playerHp:p.hp, playerHp0:php,
               hitstop:IS.state().hitstop, fxSpout:IS.debug.fxCount('fx_spout')};
  // 기뢰 격침 카운트
  S.hitstop=0; S.mines.length=0;
  const low=IS.debug.spawnRef('sloop', 40, 0); low.cd=999; low.spawnT=0; low.hp=10; low.maxHp=10;
  const m2=IS.debug.spawnMine(0,0); S.mines[0].armT=0; S.mines[0].r=17;
  IS.debug.mineBoom(0);
  after.mineKills=IS.state().mineKills;
  // 화약통 명인: 반경·피해 증가
  S.relics.kegmaster=1; G.recalc(); S.mines.length=0; S.hitstop=0;
  const far=IS.debug.spawnRef('iron', 110, 0); far.cd=999; far.spawnT=0; far.hp=99999; far.maxHp=99999;
  const m3=IS.debug.spawnMine(0,0); S.mines[0].armT=0;
  IS.debug.mineBoom(0);
  after.kegFarDamage = Math.round(99999 - far.hp);
  return after;
}"""

DRIFT_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
  S.enemies.length=0; S.pickups.length=0; S.relics={}; G.recalc();
  const p=S.player; p.x=0;p.y=0;p.invuln=9999; S.cam.x=0;S.cam.y=0;
  const out={};
  p.hp = p.maxHp - 100;
  IS.debug.spawnDrift(0,0,'heal'); IS.debug.step(2); IS.debug.skipLevels();
  out.heal = Math.round(p.hp - (p.maxHp-100));
  const g0=S.gold; IS.debug.spawnDrift(0,0,'gold'); IS.debug.step(2); IS.debug.skipLevels();
  out.gold = S.gold-g0;
  p.magT=0; IS.debug.spawnDrift(0,0,'magnet'); IS.debug.step(2); IS.debug.skipLevels();
  out.magT = +p.magT.toFixed(1);
  out.magRange = Math.round(S.stats.magnet*(p.magT>0?1.9:1));
  // 가장자리 마커 (화면 밖 표류 상자)
  S.pickups.length=0;
  IS.debug.spawnDrift(p.x+2000, p.y, 'gold');
  IS.debug.step(1);
  out.drifts=S.pickups.filter(k=>k.k==='drift').length;
  return out;
}"""

RELIC_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
  const p=S.player; p.x=0;p.y=0;p.invuln=9999; S.cam.x=0;S.cam.y=0;
  S.enemies.length=0; S.pickups.length=0; S.relics={}; G.recalc();
  const out={};
  // 3택 열기
  G.openRelic();
  out.screen=S.screen; out.cards=(S.relicCards||[]).slice(); out.dupes = new Set(out.cards).size!==out.cards.length;
  out.ui = !document.getElementById('screenRelic').classList.contains('hidden');
  out.uiCards = document.querySelectorAll('#relicList .card').length;
  G.chooseRelic(0);
  UI.syncHud(true);
  out.afterScreen=S.screen; out.picked=Object.keys(S.relics); out.hudChips=document.getElementById('relicRow').children.length;
  // 8종 전부 보유 시 → 금화 보상
  Object.keys(D.RELICS).forEach(id=>S.relics[id]=1);
  const g0=S.gold; S.screen='play'; S.paused=false; G.openRelic();
  out.allGold = S.gold-g0;
  // 개별 효과
  const reset=(ids)=>{ S.relics={}; (ids||[]).forEach(id=>S.relics[id]=1); G.recalc(); };
  // 유령 선원: 재생 + 공속
  reset([]); const rate0=S.stats.rate;
  reset(['ghostcrew']); const rate1=S.stats.rate;
  p.hp = p.maxHp-50; const hp0=p.hp;
  S.enemies.length=0; for(let i=0;i<120;i++) IS.debug.step(1);
  out.ghost={rate0:+rate0.toFixed(3), rate1:+rate1.toFixed(3), regen:Math.round(p.hp-hp0)};
  // 황금 탄환: 격침 시 +1
  reset(['goldbullet']);
  const g1=S.gold; const e1=IS.debug.spawnRef('sloop', 300, 0); e1.spawnT=0; e1.cd=999;
  G.killEnemy(e1); S.pickups.length=0;
  out.goldbullet = S.gold-g1;
  // 도탄: 두 적 사이에서 첫 명중 후 탄이 살아남는가
  IS.debug.skipLevels();
  reset(['ricochet']);
  S.bullets.length=0; S.enemies.length=0;
  const a=IS.debug.spawnRef('iron', 0, 140); a.cd=999; a.spawnT=0; a.hp=99999; a.maxHp=99999; a.def=Object.assign({},a.def,{spd:0});
  const b=IS.debug.spawnRef('iron', 120, 150); b.cd=999; b.spawnT=0; b.hp=99999; b.maxHp=99999; b.def=Object.assign({},b.def,{spd:0});
  const bp0=b.hp;
  S.bullets.push({x:0,y:0,vx:0,vy:520,life:1.5,dmg:30,r:5,pierce:0,hits:0,k:'ball',trail:[],max:1.5});
  IS.debug.step(30);
  out.ricochet={bounces:IS.state().bounces, bLost:Math.round(bp0-b.hp)};
  // 번개 작살: 치명타 시 연쇄 (직접 체인 호출로 확인)
  reset(['boltchain']);
  S.enemies.length=0; const c1=IS.debug.spawnRef('iron',0,100); c1.spawnT=0; c1.hp=500; c1.maxHp=500;
  const c2=IS.debug.spawnRef('iron',0,180); c2.spawnT=0; c2.hp=500; c2.maxHp=500;
  G.chainBolt(c1, 20);
  out.bolt={c1:Math.round(c1.hp), c2:Math.round(c2.hp), fx:IS.debug.fxCount('fx_hit')};
  // 강철 뱃머리: 돌격 쿨 -30%
  reset([]); const cd0=S.stats.ramCd;
  reset(['steelram']); const cd1=S.stats.ramCd;
  out.ramCd={base:+cd0.toFixed(2), withRelic:+cd1.toFixed(2)};
  // 화염 항적: 이동 경로에 불길
  reset(['flametrail']);
  S.warns.length=0; S.enemies.length=0;
  p.x=0;p.y=0;p.angle=0;p.speed=200;
  for(let i=0;i<120;i++){ p.speed=200; IS.debug.step(1); }
  out.flameTrail={warns:S.warns.filter(w=>w.k==='magma').length};
  // 순풍의 인장
  reset(['windward']); S.currents.length=0; S.currents.push({x:0,y:0,ang:0,len:500,wid:140,t:0,life:30,drift:0,phase:0});
  p.x=0;p.y=0;p.cur=0; IS.debug.step(2);
  out.windward={speed:IS.state().curSpeed, rate:IS.state().curRate};
  return out;
}"""

CAPTAIN_JS = """()=>{
  const out={};
  function boot(cap){
    IS.debug.start('campaign',cap);
    const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
    S.enemies.length=0; S.bullets.length=0; S.warns.length=0; S.relics={}; S.mines.length=0;
    const p=S.player; p.x=0;p.y=0;p.angle=0; p.invuln=9999; S.cam.x=0;S.cam.y=0;
    return S;
  }
  // 잭: 현측 포탄이 작게 폭발 → 옆 적도 피해
  let S=boot('jack'); S.wep.broadside=3; G.recalc();
  let e1=IS.debug.spawnRef('iron',0,160); e1.cd=999; e1.spawnT=0; e1.hp=99999; e1.maxHp=99999; e1.def=Object.assign({},e1.def,{spd:0});
  let e2=IS.debug.spawnRef('iron',40,190); e2.cd=999; e2.spawnT=0; e2.hp=99999; e2.maxHp=99999; e2.def=Object.assign({},e2.def,{spd:0});
  const h20=e2.hp;
  S.bullets.length=0;
  S.bullets.push({x:0,y:120,vx:0,vy:300,life:1.2,dmg:30,r:5,pierce:0,hits:0,k:'ball',trail:[],max:1.2});
  IS.debug.step(20);
  out.jack={splash:Math.round(h20-e2.hp), dmgW:S.stats.dmgW.broadside};
  // 리나: 작살 2연발
  S=boot('lina'); S.wep.harpoon=1; G.recalc();
  const t=IS.debug.spawnRef('iron',0,200); t.cd=999; t.spawnT=0; t.hp=99999; t.maxHp=99999; t.def=Object.assign({},t.def,{spd:0});
  S.bullets.length=0; S.player.harpoonCd=0; IS.debug.step(1);
  out.lina={harpoons:S.bullets.filter(b=>b.k==='harpoon').length, speed:+S.stats.speed.toFixed(3), turn:+S.stats.turn.toFixed(3)};
  // 브람: 돌격 충격파
  S=boot('bram'); S.pas.ramplate=1; G.recalc();
  const b1=IS.debug.spawnRef('iron',100,0); b1.cd=999; b1.spawnT=0; b1.hp=99999; b1.maxHp=99999; b1.def=Object.assign({},b1.def,{spd:0});
  const b2=IS.debug.spawnRef('iron',180,0); b2.cd=999; b2.spawnT=0; b2.hp=99999; b2.maxHp=99999; b2.def=Object.assign({},b2.def,{spd:0});
  const b2hp=b2.hp; S.player.angle=0; S.player.ramCd=0;
  G.pressRam(); for(let i=0;i<16;i++) IS.debug.step(1);
  out.bram={shock:Math.round(b2hp-b2.hp), hpBonus:S.player.maxHp};
  return out;
}"""

HITSTOP_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
  S.enemies.length=0; S.hitstop=0;
  const el=IS.debug.spawnRef('sloop',200,0,true); el.spawnT=0;
  G.killEnemy(el);
  const elite={stop:IS.state().hitstop, flash:+S.hitFlash.toFixed(2), spout:IS.debug.fxCount('fx_spout')};
  // 히트스톱 동안 세계가 멈추는가 (적 위치 불변)
  S.hitstop=0.05; const e2=IS.debug.spawnRef('ram',300,0); e2.spawnT=0; e2.cd=999;
  const x0=e2.x; IS.debug.step(1); const x1=e2.x;
  let n=0; while(S.hitstop>0 && n<10){ IS.debug.step(1); n++; }
  elite.freeze = Math.abs(x1-x0)<0.001; elite.frames=n;
  // 보스
  S.boss=null; IS.debug.boss(0); S.hitstop=0;
  G.killEnemy(S.boss);
  elite.bossStop = IS.state().hitstop;
  return elite;
}"""

TEMPO_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0; IS.debug.god();
  S.enemies.length=0; S.raidT=0.02; S.raidN=0;
  IS.debug.step(2);
  const a={n:S.raidN, enemies:S.enemies.length};
  S.raidT=0.02; IS.debug.step(2);
  const b={n:S.raidN, mines:S.mines.length, currents:S.currents.length};
  S.raidT=0.02; IS.debug.step(2);
  const c={n:S.raidN};
  return {a:a,b:b,c:c};
}"""

CODEX_JS = """()=>{
  const all=D.CODEX.length;
  const relic=D.CODEX.filter(e=>e.grp==='relic').length;
  const gim=D.CODEX.filter(e=>e.grp==='gimmick').length;
  UI.openCodex('relic');
  const tabs=document.querySelectorAll('#codexTabs .tab').length;
  const rows=document.querySelectorAll('#codexBody .crow').length;
  return {all:all, relic:relic, gimmick:gim, tabs:tabs, rows:rows};
}"""

SAVE_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
  S.relics={steelram:1,goldbullet:1}; G.recalc();
  G.saveRun();
  const ok=IS.debug.resume();
  return {ok:ok, relics:Object.keys(IS.S.relics)};
}"""

GEAR_JS = """()=>{
  IS.debug.start('campaign','jack');
  const S=IS.S; S.screen='play'; S.paused=false; S.pendingLevels=0;
  S.wep={broadside:1}; S.pas={}; G.recalc(); UI.syncHud(true);
  const base={ports:IS.state().gear.ports, row:document.getElementById('relicRow').children.length};
  S.wep={broadside:5,swivel:3,mortar:2,flame:2}; S.pas={ramplate:4,sail:3}; G.recalc(); UI.syncHud(true);
  S.relics={steelram:1,goldbullet:1}; UI.syncHud(true);
  const full={ports:IS.state().gear.ports, row:document.getElementById('relicRow').children.length,
              imgs:['cannon_barrel','turret_swivel','turret_gatling','mortar_deck','flame_nozzle','ram_gold','pennant'].map(n=>!!(SP.get(n)&&SP.get(n).width))};
  return {base:base, full:full};
}"""


def main():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--mute-audio"])
        pg = b.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
        errs = []
        pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text) if m.type == "error" else None)
        pg.goto(URL)
        pg.wait_for_timeout(800)
        check("버전 1.4.0", pg.evaluate("IS.version()") == "1.4.0", pg.evaluate("IS.version()"))

        z = pg.evaluate(ZONE_JS)
        check("해역 150초 · 캠페인/오늘의 항해 공통",
              all(r["max"] == 150 and r["left"] == 150 for r in z), z)

        wv = pg.evaluate(WAVE_JS)
        check("웨이브 간격 초반 ~2.2초", wv["early"] and 2.05 <= wv["early"][0] <= 2.3, wv["early"])
        check("웨이브 간격 후반 ~1.15초", wv["late"] and 1.10 <= wv["late"][-1] <= 1.25, wv["late"])

        cu = pg.evaluate(CURRENT_JS)
        check("해류 위 이동 +35%", abs(cu["inCur"]["speed"] - 1.35) < 0.01, cu)
        check("해류 위 장전 +20%", abs(cu["inCur"]["rate"] - 1.2) < 0.01, cu)
        check("해류 HUD 칩 표시", cu["inCur"]["hud"] is True, cu["inCur"])
        check("해류 벗어나면 버프 소멸", cu["out"]["on"] is False and abs(cu["out"]["speed"] - 1) < 0.01, cu["out"])
        check("순풍의 인장 → 해류 버프 +50%", abs(cu["seal"]["speed"] - 1.525) < 0.01 and abs(cu["seal"]["rate"] - 1.3) < 0.01, cu["seal"])

        mi = pg.evaluate(MINE_JS)
        check("기뢰 폭발 → 주변 적 피해", mi["hp"] < mi["hp0"] and mi["e2hp"] < mi["e2hp0"], mi)
        check("기뢰 폭발 → 화상 부여", mi["burn"] and mi["burn"] > 0, mi["burn"])
        check("기뢰 폭발 → 플레이어 피해 0", mi["playerHp"] == mi["playerHp0"], mi)
        check("기뢰 폭발 히트스톱·물기둥", mi["hitstop"] > 0 and mi["fxSpout"] > 0, mi)
        check("기뢰로 적 격침 카운트", mi["mineKills"] >= 1, mi["mineKills"])
        check("화약통 명인 → 폭발 피해·반경 증가", mi["kegFarDamage"] > 0, mi["kegFarDamage"])

        dr = pg.evaluate(DRIFT_JS)
        check("표류 보물 수리", dr["heal"] > 0, dr["heal"])
        check("표류 보물 금화", dr["gold"] >= 70, dr["gold"])
        check("표류 보물 자석 8초", dr["magT"] > 7 and dr["magRange"] > 200, dr)
        check("표류 보물 화면 밖 마커", dr["drifts"] == 1, dr["drifts"])

        rl = pg.evaluate(RELIC_JS)
        check("보물 3택 열림 · 카드 3장", rl["screen"] == "relic" and len(rl["cards"]) == 3 and not rl["dupes"], rl["cards"])
        check("보물 3택 UI 카드 3장", rl["ui"] and rl["uiCards"] == 3, rl)
        check("보물 선택 → 적용·전투 복귀", rl["afterScreen"] == "play" and len(rl["picked"]) == 1, rl["picked"])
        check("HUD 보물 칩", rl["hudChips"] == 1, rl["hudChips"])
        check("보물 8종 전부 보유 시 금화 +80", rl["allGold"] == 80, rl["allGold"])
        check("유령 선원 → 재생·공속", rl["ghost"]["regen"] > 0 and rl["ghost"]["rate1"] > rl["ghost"]["rate0"], rl["ghost"])
        check("황금 탄환 → 격침 시 금화 +1", rl["goldbullet"] >= 1, rl["goldbullet"])
        check("도탄 포탄 → 1회 도탄", rl["ricochet"]["bounces"] >= 1 and rl["ricochet"]["bLost"] > 0, rl["ricochet"])
        check("번개 작살 → 연쇄 감전", rl["bolt"]["c2"] < 500, rl["bolt"])
        check("강철 뱃머리 → 돌격 쿨 -30%",
              abs(rl["ramCd"]["withRelic"] - rl["ramCd"]["base"] * 0.7) < 0.02, rl["ramCd"])
        check("화염 항적 → 불길 생성", rl["flameTrail"]["warns"] > 0, rl["flameTrail"])
        check("순풍의 인장 → 해류 강화", abs(rl["windward"]["speed"] - 1.525) < 0.01, rl["windward"])

        cp = pg.evaluate(CAPTAIN_JS)
        check("잭 → 현측 포격 폭발 피해", cp["jack"]["splash"] > 0, cp["jack"])
        check("리나 → 2연발 작살", cp["lina"]["harpoons"] == 2, cp["lina"])
        check("리나 → 기동·선회 상승", cp["lina"]["speed"] > 1.11 and cp["lina"]["turn"] > 1.19, cp["lina"])
        check("브람 → 돌격 충격파", cp["bram"]["shock"] > 0, cp["bram"])

        hs = pg.evaluate(HITSTOP_JS)
        check("정예 격침 40~50ms 히트스톱·플래시·물기둥",
              0.04 <= hs["stop"] <= 0.05 and hs["flash"] > 0 and hs["spout"] > 0, hs)
        check("히트스톱 동안 세계 정지", hs["freeze"] and 1 <= hs["frames"] <= 6, hs)
        check("보스 격침 히트스톱", hs["bossStop"] >= 0.06, hs["bossStop"])

        tp = pg.evaluate(TEMPO_JS)
        check("편대 러시 이벤트", tp["a"]["n"] >= 1 and tp["a"]["enemies"] >= 5, tp)
        check("기뢰/해류 이벤트", tp["b"]["n"] >= 2 and (tp["b"]["mines"] > 0 or tp["b"]["currents"] > 0), tp)

        cx = pg.evaluate(CODEX_JS)
        check("도감 38종 (보물 8 · 기믹 3 추가)", cx["all"] == 38 and cx["relic"] == 8 and cx["gimmick"] == 3, cx)
        check("도감 탭 9개 · 보물 목록 8행", cx["tabs"] == 9 and cx["rows"] == 8, cx)

        sv = pg.evaluate(SAVE_JS)
        check("이어하기에 보물 유지", sv["ok"] and "steelram" in sv["relics"], sv)

        gr = pg.evaluate(GEAR_JS)
        check("장비 레벨에 따라 현측 포문 증가", gr["base"]["ports"] == 1 and gr["full"]["ports"] == 4, gr)
        check("HUD 보물 칩 갱신", gr["full"]["row"] == 2, gr["full"])
        check("장비 스프라이트 7종 로드", all(gr["full"]["imgs"]), gr["full"]["imgs"])

        # 렌더 스트레스: 장비·기믹·보물이 전부 켜진 상태로 3해역을 그린다
        pg.evaluate("""()=>{
          IS.debug.start('campaign','jack'); IS.debug.god(); IS.debug.stress();
          IS.debug.relics();
          const S=IS.S; S.wep={broadside:5,swivel:5,harpoon:5,mortar:5,flame:5,escort:5}; G.recalc(); G.spawnEscorts();
        }""")
        ok_render = True
        detail = []
        for z in range(3):
            pg.evaluate("(z)=>IS.debug.setZone(z)", z)
            pg.evaluate("""()=>{ const p=IS.S.player; G.spawnCurrent(p.x,p.y,0.3); G.spawnMine(p.x+140,p.y); G.spawnDrift(p.x-160,p.y,'gold');
              IS.debug.spawn('iron',240); IS.debug.spawn('sloop',-240); IS.debug.step(30); }""")
            fc = pg.evaluate("IS.debug.frameCheck()")
            if not (abs(fc["a"] - 1) < 0.01 and abs(fc["d"] - 1) < 0.01 and fc["finite"] and fc["gco"] == "source-over" and fc["alpha"] == 1):
                ok_render = False
                detail.append(fc)
        check("3해역 장비·기믹 렌더 상태 정상", ok_render, detail[:1])
        pg.evaluate("IS.debug.start('campaign','jack'); IS.debug.god(); IS.debug.relics(); IS.S.wep={broadside:5,swivel:5,mortar:3,flame:3}; IS.S.pas={ramplate:4,sail:3}; G.recalc(); IS.debug.skipLevels();")
        pg.wait_for_timeout(400)
        pg.screenshot(path=f"{SHOTS}/v14_gear_final.png")
        check("pageerror/console.error 0", len(errs) == 0, errs[:3])
        b.close()
    ok = sum(1 for r in RES if r[1])
    print(f"\n=== {ok}/{len(RES)} PASS ===")
    json.dump([{"name": n, "ok": o, "detail": d} for n, o, d in RES],
              open("/workspace/work/iron-sails/v14_report.json", "w"), ensure_ascii=False, indent=1)
    return 0 if ok == len(RES) else 1


if __name__ == "__main__":
    raise SystemExit(main())
