/* ===================================================================
   IRON SAILS — game.js
   시뮬레이션: 조타·자동 현측 사격·적 함대·보스·레벨업·해역·조선소
   =================================================================== */
'use strict';

var G = (function () {
  var TAU = Math.PI * 2;
  var clamp = D.clamp, lerp = D.lerp, rand = D.rand, angDiff = D.angDiff, dist = D.dist;
  var S = null;
  var meta = null;
  var listeners = {};

  function on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  function emit(ev, a) { (listeners[ev] || []).forEach(function (f) { try { f(a); } catch (e) { } }); }

  /* ---------------- 상태 ---------------- */
  function blank() {
    return {
      screen: 'title', mode: 'campaign', captain: 'jack', zone: 0, zoneT: 0, zoneLen: 240,
      phase: 'sail', boss: null, pendingBoss: 0,
      player: null, enemies: [], bullets: [], ebullets: [], pickups: [], fx: [], escorts: [],
      warns: [], rocks: [], wep: {}, pas: {}, evo: {},
      currents: [], mines: [], relics: {}, relicCards: [], hitstop: 0, hitFlash: 0,
      mineKills: 0, curT: 9, mineT: 7, driftT: 14, raidT: 34, raidN: 0,
      relicPicked: 0, pendingRelic: 0,
      level: 1, xp: 0, xpNeed: 5, gold: 0, kills: 0, elapsed: 0, runTime: 0,
      cam: { x: 0, y: 0, shake: 0, sx: 0, sy: 0, zoom: 1 },
      input: { dx: 0, dy: 0, active: false, ram: false },
      spawnT: 0, wave: 0, firstBossSeen: false,
      pendingLevels: 0, cardSet: [], rerolled: 0, paused: false,
      stats: null, ship: null, hintT: 9, coach: {}, lastHull: 0,
      dmgFlash: 0, healFlash: 0, endless: 0, blockedFire: 0, lastWep: '',
      mods: null, dailyKey: '', evoFx: 0, goldFx: 0, decor: [], ambient: [], landmarks: []
    };
  }

  function newState() { S = blank(); return S; }

  /* ---------------- 파생 수치 ---------------- */
  function yardLv(id) { return (meta.up && meta.up[id]) || 0; }
  function capPerk(key) { var c = D.CAPTAINS[S.captain]; return (c && c.perk && c.perk[key]) || 0; }

  function recalc() {
    var p = S.player; if (!p) return;
    var hull = D.hullFor(S.level);
    var s = {};
    s.dmg = 1 + 0.15 * (S.pas.powder || 0) + 0.04 * yardLv('powder') + (hull.dmg || 0);
    s.rate = 1 + 0.12 * (S.pas.gunner || 0) + 0.03 * yardLv('gunner');
    s.speed = 1 + 0.07 * (S.pas.sail || 0) + 0.02 * yardLv('sail');
    s.turn = 1 + 0.08 * (S.pas.sail || 0);
    s.hpBonus = 18 * (S.pas.oak || 0) + 14 * yardLv('hull');
    s.magnet = 138 * (1 + 0.35 * (S.pas.magnet || 0)) * (1 + 0.20 * yardLv('magnet'));
    s.ramMul = (1 + 0.4 * (S.pas.ramplate || 0));
    s.ramCd = 4.4 * (1 - 0.08 * (S.pas.ramplate || 0));
    if (S.captain === 'jack') { s.dmgW = { broadside: 1.2 }; s.portSplash = 1; }
    if (S.captain === 'lina') { s.speed *= 1.12; s.turn *= 1.2; s.dmgW = { harpoon: 1.2 }; s.twinHarpoon = 1; }
    if (S.captain === 'bram') { s.hpBonus += 30; s.ramMul *= 1.5; s.ramShock = 1; }
    /* 해적 보물 효과 */
    var rl = S.relics || {};
    if (rl.ghostcrew) { s.rate *= 1.08; s.regen = (s.regen || 0) + 1.2; }
    if (rl.steelram) { s.ramCd *= 0.7; s.ramShock = 1; }
    if (rl.kegmaster) { s.mineDmg = 1.6; s.mineR = 1.25; }
    if (S.mods && S.mods.tailwind) s.speed *= 1.25;
    if (S.mods && S.mods.gale) s.turn *= 0.9;
    if (S.mods && S.mods.treasure) S.goldMul = 2; else S.goldMul = 1;
    var prevMax = p.baseMax;
    var base = 152 + hull.hp + s.hpBonus;
    p.maxHp = Math.round(base);
    if (prevMax && p.maxHp > prevMax) p.hp += (p.maxHp - prevMax);
    p.baseMax = p.maxHp;
    p.hp = Math.min(p.hp, p.maxHp);
    S.stats = s;
    S.ship = hull;
    var want = hull.sprite;
    if (p.sprite !== want) {
      p.sprite = want;
      p.r = 16 + hull.w * 0.10;
    }
  }

  function dmgMul(wid) {
    var s = S.stats || { dmg: 1 };
    var m = s.dmg;
    if (s.dmgW && s.dmgW[wid]) m *= s.dmgW[wid];
    return m;
  }

  /* 순풍 해류 위에 있으면 장전 +20%(인장 보유 시 +30%), 이동 +35%(+52.5%) */
  function onCurrent() { return !!(S.player && S.player.cur > 0); }
  function rateMul() {
    var r = (S.stats && S.stats.rate) || 1;
    if (onCurrent()) r *= 1 + (S.relics.windward ? 0.30 : 0.20);
    return r;
  }
  function speedMul() {
    return onCurrent() ? 1 + (S.relics.windward ? 0.525 : 0.35) : 1;
  }

  /* ---------------- 마이크로 히트스톱 ---------------- */
  function hitStop(t) { S.hitstop = Math.max(S.hitstop || 0, t); }

  /* ---------------- 순풍 해류 ---------------- */
  function spawnCurrent(x, y, ang) {
    var p = S.player; if (!p) return null;
    if (x == null) {
      var a = rand(0, TAU), d = rand(220, 560);
      x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d;
      ang = rand(0, TAU);
    }
    var c = { x: x, y: y, ang: ang, len: rand(360, 520), wid: rand(96, 130), t: 0, life: 26, drift: rand(14, 26), phase: rand(0, 6) };
    S.currents.push(c);
    return c;
  }
  function updateCurrents(dt) {
    var p = S.player;
    S.curT -= dt;
    if (S.curT <= 0) {
      S.curT = (S.relics.windward ? 8.5 : 11.5) * rand(0.85, 1.15);
      if (S.currents.length < 3) spawnCurrent();
    }
    p.cur = Math.max(0, p.cur - dt);
    for (var i = S.currents.length - 1; i >= 0; i--) {
      var c = S.currents[i];
      c.t += dt;
      c.x += Math.cos(c.ang) * c.drift * dt;
      c.y += Math.sin(c.ang) * c.drift * dt;
      if (c.t > c.life) { S.currents.splice(i, 1); continue; }
      var dx = p.x - c.x, dy = p.y - c.y;
      var along = dx * Math.cos(c.ang) + dy * Math.sin(c.ang);
      var perp = -dx * Math.sin(c.ang) + dy * Math.cos(c.ang);
      if (Math.abs(along) < c.len * 0.5 && Math.abs(perp) < c.wid * 0.34) {
        if (p.cur <= 0) emit('current', c);
        p.cur = 0.7;
        p.curFx = (p.curFx || 0) - dt;
        if (p.curFx <= 0) {
          p.curFx = 0.09;
          for (var k = 0; k < 3; k++) {
            var sa = c.ang + rand(-0.5, 0.5);
            S.fx.push({ x: p.x + rand(-p.r, p.r), y: p.y + rand(-p.r, p.r), vx: Math.cos(sa) * rand(90, 200), vy: Math.sin(sa) * rand(90, 200), life: rand(.3, .55), max: .55, r: rand(2, 4), c: '#eafcff', k: 'foam' });
          }
        }
      }
      if (p.cur > 0 && Math.random() < dt * 6) {
        S.fx.push({ x: p.x + Math.cos(p.angle + Math.PI) * p.r, y: p.y + Math.sin(p.angle + Math.PI) * p.r, vx: Math.cos(c.ang) * 60, vy: Math.sin(c.ang) * 60, life: .5, max: .5, r: 3, c: '#dff8ff', k: 'foam' });
      }
    }
  }

  /* ---------------- 해상 기뢰 · 화약통 ---------------- */
  function spawnMine(x, y) {
    var p = S.player; if (!p) return null;
    if (x == null) {
      var a = rand(0, TAU), d = rand(300, 620);
      x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d;
    }
    var m = {
      x: x, y: y, r: Math.random() < 0.25 ? 20 : 17, kind: Math.random() < 0.28 ? 'barrel' : 'mine',
      t: rand(0, 6), vx: rand(-8, 8), vy: rand(-8, 8), dead: false, fuse: 0, armT: 0.45
    };
    S.mines.push(m);
    return m;
  }
  function updateMines(dt) {
    var p = S.player;
    S.mineT -= dt;
    if (S.mineT <= 0) {
      S.mineT = (S.relics.kegmaster ? 3.6 : 7.0) * rand(0.85, 1.2);
      if (S.mines.length < 9) spawnMine();
    }
    for (var i = S.mines.length - 1; i >= 0; i--) {
      var m = S.mines[i];
      if (m.dead) { S.mines.splice(i, 1); continue; }
      m.t += dt;
      m.armT = Math.max(0, m.armT - dt);
      m.x += m.vx * dt; m.y += m.vy * dt;
      m.vx *= (1 - dt * 0.3); m.vy *= (1 - dt * 0.3);
      // 화면에서 너무 멀어진 기뢰는 회수
      if (dist(m.x, m.y, p.x, p.y) > 1600) { S.mines.splice(i, 1); continue; }
      if (m.fuse > 0) {
        m.fuse -= dt;
        if (m.fuse <= 0) explodeMine(m, 'chain');
      }
    }
  }
  function explodeMine(m, cause) {
    if (!m || m.dead) return;
    m.dead = true;
    var keg = !!S.relics.kegmaster;
    var rad = m.r * (keg ? 7.6 : 6.0);
    var dmg = (74 + S.zone * 18) * (keg ? 1.6 : 1);
    var list = S.enemies.concat(S.boss ? [S.boss] : []);
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (!e || e.dead) continue;
      var d = dist(m.x, m.y, e.x, e.y);
      if (d > rad + e.r) continue;
      var f = 1 - 0.4 * Math.min(1, d / rad);
      hurtEnemy(e, dmg * f, { burn: true, wep: 'mine', mine: true });
    }
    // 연쇄 폭발: 반경 안의 다른 기뢰도 잠시 뒤 터진다
    for (var j = 0; j < S.mines.length; j++) {
      var o = S.mines[j];
      if (o === m || o.dead || o.fuse > 0) continue;
      if (dist(o.x, o.y, m.x, m.y) < rad * 0.9) o.fuse = 0.10 + rand(0, 0.06);
    }
    S.fx.push({ x: m.x, y: m.y, life: .75, max: .75, k: 'img', spr: 'fx_spout', r: rad * 0.44, blend: true, rot: rand(0, 6) });
    S.fx.push({ x: m.x, y: m.y, life: .55, max: .55, k: 'img', spr: 'fx_boom', r: rad * 0.6, blend: true, rot: rand(0, 6) });
    S.fx.push({ x: m.x, y: m.y, life: .6, max: .6, r: rad, k: 'ring', c: '#ffd9a8' });
    S.fx.push({ x: m.x, y: m.y, life: .85, max: .85, r: rad * 0.7, k: 'sinkring', c: '#eafcff' });
    for (var k = 0; k < 14; k++) {
      var a = rand(0, TAU), sp = rand(60, 280);
      S.fx.push({ x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(.35, .8), max: .8, r: rand(2, 5), c: k % 3 ? '#ffd166' : '#ff7a3d', k: 'spark', big: k % 5 === 0 });
    }
    hitStop(0.05);
    S.hitFlash = Math.max(S.hitFlash, 0.10);
    addShake(1.2);
    A.boom(); if (A.splash) A.splash();
    emit('mineboom', m);
  }

  /* ---------------- 표류 보물 상자 ---------------- */
  function spawnDrift(x, y, variant) {
    var p = S.player; if (!p) return null;
    if (x == null) {
      var a = rand(0, TAU), d = rand(340, 700);
      x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d;
    }
    var vars = ['heal', 'magnet', 'gold'];
    var k = {
      x: x, y: y, vx: rand(-14, 14), vy: rand(-14, 14), k: 'drift',
      variant: variant || vars[(Math.random() * 3) | 0], life: 34, t: 0, v: 0, xp: 0
    };
    S.pickups.push(k);
    return k;
  }
  function takeDrift(k) {
    var p = S.player;
    if (k.variant === 'heal') {
      p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.35));
      floatText(k.x, k.y, '선체 수리', '#8ef0b0');
      toast('표류 보급 — 선체 35% 수리', 'good', 2.2);
    } else if (k.variant === 'magnet') {
      p.magT = 8;
      for (var i = 0; i < S.pickups.length; i++) { var q = S.pickups[i]; if (q.k === 'coin' || q.k === 'heal') q.t = Math.max(q.t, 3.3); }
      S.gold += 15;
      floatText(k.x, k.y, '자석 흡수', '#ff8fb1');
      toast('표류 보급 — 금화 자석 8초 · +15 금화', 'good', 2.2);
    } else {
      S.gold += 70; gainXp(12);
      floatText(k.x, k.y, '+70 금화', '#ffd166');
      toast('표류 보급 — 금화 +70', 'good', 2.2);
    }
    boom(k.x, k.y, 34, false);
    S.fx.push({ x: k.x, y: k.y, life: .5, max: .5, k: 'img', spr: 'fx_hit', r: 22, blend: true });
    A.coin();
  }

  /* ---------------- 해적 편대 러시 (템포) ---------------- */
  function raidEvent() {
    if (S.phase !== 'sail') return;
    S.raidN++;
    var kind = S.raidN % 2 === 1 ? 'fleet' : (Math.random() < 0.5 ? 'mine' : 'current');
    var p = S.player;
    if (kind === 'fleet') {
      var n = 5 + Math.min(4, S.zone);
      for (var i = 0; i < n; i++) {
        var a = (i / n) * TAU + rand(-0.2, 0.2), d = rand(480, 700);
        var e = spawnEnemy(pickType(), p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, i === 0);
        e.spawnT = 0.5;
      }
      banner('해적 편대!', n + '척이 사방에서 몰려옵니다');
    } else if (kind === 'mine') {
      for (var j = 0; j < 4; j++) {
        var ma = rand(0, TAU), md = rand(260, 460);
        spawnMine(p.x + Math.cos(ma) * md, p.y + Math.sin(ma) * md);
      }
      banner('기뢰 지대!', '포탄이나 돌격으로 터뜨려 적함을 쓸어버리세요');
    } else {
      spawnCurrent(p.x + rand(-260, 260), p.y + rand(-260, 260), rand(0, TAU));
      spawnCurrent();
      banner('순풍 해류!', '밝은 물결을 타면 빨라집니다');
    }
    emit('raid', { kind: kind, n: S.raidN });
  }

  /* ---------------- 해적 보물 선택 ---------------- */
  function relicChoices() {
    var pool = Object.keys(D.RELICS).filter(function (id) { return !S.relics[id]; });
    var out = [];
    while (out.length < 3 && pool.length) {
      var i = (Math.random() * pool.length) | 0;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }
  function openRelic() {
    if (S.screen !== 'play') { S.pendingRelic = (S.pendingRelic || 0) + 1; return false; }
    if (Object.keys(S.relics).length >= Object.keys(D.RELICS).length) {
      S.gold += 80;
      toast('보물을 모두 모았습니다 — 금화 +80', 'good', 2.4);
      return false;
    }
    S.relicCards = relicChoices();
    if (!S.relicCards.length) return false;
    S.paused = true;
    S.screen = 'relic';
    A.level();
    emit('relic', { cards: S.relicCards });
    return true;
  }
  function chooseRelic(i) {
    var id = S.relicCards[i];
    if (!id) return false;
    S.relics[id] = 1;
    S.relicPicked = (S.relicPicked || 0) + 1;
    recalc();
    markCodex('relic', id);
    (meta.stat.relicSet = meta.stat.relicSet || {})[id] = 1;
    checkAch();
    var r = D.RELICS[id];
    S.fx.push({ x: S.player.x, y: S.player.y, life: .7, max: .7, k: 'shock', c: r.color });
    for (var k = 0; k < 12; k++) {
      var a = rand(0, TAU), sp = rand(50, 150);
      S.fx.push({ x: S.player.x, y: S.player.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(.3, .6), max: .6, r: rand(2, 4), c: r.color, k: 'spark' });
    }
    A.evo();
    S.relicCards = [];
    S.screen = 'play';
    S.paused = false;
    emit('resume');
    toast('해적 보물 — ' + r.name + ' 획득', 'good', 2.6);
    saveRun();
    if (S.pendingRelic > 0) { S.pendingRelic--; openRelic(); }
    return true;
  }

  /* ---------------- 도감 · 업적 ---------------- */
  function markCodex(grp, id) {
    if (!meta) meta = D.M;
    meta.stat = meta.stat || D.freshMeta().stat;
    var key = grp + ':' + id;
    if (meta.stat.codex[key]) return false;
    meta.stat.codex[key] = 1;
    var ent = null;
    for (var i = 0; i < D.CODEX.length; i++) if (D.CODEX[i].grp === grp && D.CODEX[i].id === id) ent = D.CODEX[i];
    D.saveMeta();
    if (ent) emit('codex', ent);
    return true;
  }
  function codexCount() { return Object.keys((meta && meta.stat && meta.stat.codex) || {}).length; }

  function achValue(kind) {
    var st = meta.stat || {};
    switch (kind) {
      case 'runs': return st.runs || 0;
      case 'kills': return (st.kills || 0) + (S && S.screen === 'play' ? S.kills : 0);
      case 'zone': return Math.max(meta.best.zone || 0, S && S.screen === 'play' ? S.zone + 1 : 0);
      case 'bosses': case 'bossSet': return Object.keys(st.bossKills || {}).length;
      case 'clears': return st.clears || 0;
      case 'endless': return meta.endless ? 1 : 0;
      case 'maxLv': return Math.max(st.maxLv || 1, S && S.screen === 'play' ? S.level : 0);
      case 'hull': return Math.max(st.hullMax || 1, S && S.ship ? D.HULLS.indexOf(S.ship) + 1 : 0);
      case 'evos': return Object.keys(st.evos || {}).length;
      case 'evoSet': return Object.keys(st.evoSet || {}).length;
      case 'relics': return S && S.screen === 'play' ? Object.keys(S.relics || {}).length : 0;
      case 'mineKills': return (st.mineKills || 0) + (S && S.screen === 'play' ? (S.mineKills || 0) : 0);
      case 'gold': return Math.max(st.goldBest || 0, S && S.screen === 'play' ? S.gold : 0);
      case 'dailies': return st.dailies || 0;
      case 'caps': return Object.keys(meta.caps || {}).filter(function (k) { return meta.caps[k]; }).length;
      case 'yards': return st.yards || 0;
      case 'codex': return codexCount();
      default: return 0;
    }
  }

  function checkAch() {
    if (!meta) return [];
    meta.ach = meta.ach || {};
    var out = [];
    for (var i = 0; i < D.ACH.length; i++) {
      var a = D.ACH[i];
      if (meta.ach[a.id]) continue;
      if (achValue(a.kind) >= a.n) {
        meta.ach[a.id] = 1;
        out.push(a);
      }
    }
    if (out.length) {
      D.saveMeta();
      emit('ach', out);
    }
    return out;
  }

  function recordRun() {
    if (!meta || !S) return;
    meta.stat.kills = (meta.stat.kills || 0) + Math.max(0, S.kills);
    meta.stat.mineKills = (meta.stat.mineKills || 0) + Math.max(0, S.mineKills || 0);
    meta.stat.maxLv = Math.max(meta.stat.maxLv || 1, S.level);
    meta.stat.goldBest = Math.max(meta.stat.goldBest || 0, Math.round(S.gold));
    if (S.ship) meta.stat.hullMax = Math.max(meta.stat.hullMax || 1, D.HULLS.indexOf(S.ship) + 1);
    if (S.mode === 'daily') {
      var b = meta.daily.best;
      var cand = { zone: Math.min(3, S.zone + 1), time: Math.floor(S.runTime), kills: S.kills, gold: Math.round(S.gold) };
      if (!b || cand.zone > b.zone || (cand.zone === b.zone && cand.time > b.time)) meta.daily.best = cand;
    }
    D.saveMeta();
    checkAch();
  }

  /* ---------------- 시작 ---------------- */
  function startRun(mode, captain, dailyKey, silent) {
    newState();
    meta = D.M;
    S.mode = mode || 'campaign';
    S.captain = captain || 'jack';
    S.endless = mode === 'endless';
    S.dailyKey = '';
    S.mods = null;
    if (S.mode === 'daily') {
      S.dailyKey = dailyKey || D.todayKey();
      var mlist = D.dailyModsFor(S.dailyKey), mm = {};
      mlist.forEach(function (m) { mm[m.id] = 1; });
      S.mods = mm;
      if (!silent) {
        meta.stat.dailies = (meta.stat.dailies || 0) + 1;
        if (meta.daily.key !== S.dailyKey) { meta.daily.key = S.dailyKey; meta.daily.best = null; meta.daily.runs = 0; }
        meta.daily.runs = (meta.daily.runs || 0) + 1;
        D.saveMeta();
      }
    }
    if (!silent) meta.stat.runs = (meta.stat.runs || 0) + 1;
    S.screen = 'play';
    var c = D.CAPTAINS[S.captain];
    var hull = D.hullFor(1 + yardLv('level'));
    var lvl = 1 + yardLv('level');
    S.level = lvl;
    S.player = {
      x: 0, y: 0, angle: -Math.PI / 2, speed: 0, vx: 0, vy: 0,
      hp: 140, baseMax: 0, maxHp: 140, r: 22,
      sideCd: { l: 0, r: 0 }, invuln: 1.0, ramCd: 0, ramT: 0, ramDir: 0,
      hurtT: 0, sprite: hull.sprite, bob: Math.random() * 10, trail: [], wakeT: 0,
      recoil: 0, muzzle: [], burnTick: 0, cur: 0, magT: 0, trailT: 0,
      mortarKick: 0, swivelKick: 0, ramShockDone: false
    };
    S.cam.x = 0; S.cam.y = 0;
    // 시작 무기
    var st = c ? c.start : 'broadside';
    if (st === 'ram') { S.wep.broadside = 1; S.pas.ramplate = 1; }
    else if (st === 'harpoon') { S.wep.harpoon = 1; S.wep.broadside = 1; }
    else { S.wep.broadside = 1; }
    if (yardLv('escort')) S.wep.escort = 1;
    S.gold = 25 * yardLv('start');
    recalc();
    S.player.hp = S.player.maxHp;
    spawnEscorts();
    markCodex('hull', hull.id);
    Object.keys(S.wep).forEach(function (w) { markCodex('wep', w); });
    initZone(0);
    checkAch();
    emit('state');
    return S;
  }

  function initZone(zi) {
    S.zone = zi;
    var z = D.ZONES[zi % D.ZONES.length];
    S.zoneDef = z;
    S.zoneT = z.time * (S.endless && zi >= 3 ? 0.7 : 1);
    S.zoneLen = S.zoneT;
    S.zoneMax = z.time;
    S.phase = 'sail';
    S.boss = null;
    S.pendingBoss = 0;
    S.enemies.length = 0; S.ebullets.length = 0; S.warns.length = 0; S.bullets.length = 0;
    S.currents.length = 0; S.mines.length = 0;
    S.curT = 8; S.mineT = 8; S.driftT = 14; S.raidT = 34; S.raidN = 0;
    S.spawnT = 0.35; S.wave = 0;
    genRocks();
    genDecor();
    genLandmarks();
    genAmbient();
    markCodex('zone', z.id);
    var pp = S.player;
    if (pp) {
      for (var q = 0; q < 4; q++) {
        var qa = rand(0, TAU), qd = rand(250, 360);
        var qe = spawnEnemy(q < 3 ? 'sloop' : 'ram', pp.x + Math.cos(qa) * qd, pp.y + Math.sin(qa) * qd, false);
        qe.spawnT = 0.25;
      }
    }
    A.setMood('sail');
    banner(z.name, (zi % 3 + 1) + '해역 · ' + z.en);
    toast(z.desc, 'good', 3.4);
    if (S.player) { S.player.invuln = Math.max(S.player.invuln, 1.4); }
    emit('zone', z);
  }

  function genRocks() {
    S.rocks.length = 0;
    var zdef = D.ZONES[S.zone % 3];
    var seed = (S.zone + 1) * 9173;
    var rnd = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(seed);
    var n = 17;
    for (var i = 0; i < n; i++) {
      var a = rnd() * TAU, r = 380 + rnd() * 2100;
      S.rocks.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r,
        r: 26 + rnd() * 34, rot: rnd() * TAU,
        kind: S.zone % 3 === 2 ? (rnd() < 0.5 ? 'ice' : 'rock') : 'rock',
        seed: rnd() * 100
      });
    }
  }

  /* 장식용 난파선·암초 실루엣 — 충돌 판정 없음, 시야를 가리지 않게 아래쪽에 깔린다 */
  function genDecor() {
    S.decor.length = 0;
    var rnd = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })((S.zone + 1) * 3571 + (S.dailyKey ? D.hashStr(S.dailyKey) % 977 : 0));
    var kinds = ['wreck', 'reef', 'wreck', 'reef', 'wreck'];
    for (var i = 0; i < 8; i++) {
      var a = rnd() * TAU, r = 260 + rnd() * 1500;
      S.decor.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r,
        kind: S.zone % 3 === 2 ? (rnd() < 0.45 ? 'wreck' : 'reef') : kinds[(rnd() * kinds.length) | 0],
        s: 0.75 + rnd() * 0.7, rot: rnd() * TAU, seed: rnd() * 100
      });
    }
  }

  /* 해역 랜드마크: 등대 암초·화산 연무·유빙 군락 — 판정 없음, 낮은 대비로 시야를 가리지 않는다 */
  function genLandmarks() {
    S.landmarks.length = 0;
    var zi = S.zone % 3;
    var rnd = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })((S.zone + 1) * 6131 + 77);
    var kind = zi === 0 ? 'lighthouse' : zi === 1 ? 'volcano' : 'ice';
    var n = zi === 0 ? 2 : zi === 1 ? 3 : 3;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * TAU + rnd() * 0.9, r = 760 + rnd() * 1700;
      S.landmarks.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, kind: kind, s: (kind === 'volcano' ? 0.9 + rnd() * 0.3 : kind === 'ice' ? 1.05 + rnd() * 0.45 : 1.2 + rnd() * 0.45), rot: rnd() * TAU, seed: rnd() * 100 });
    }
  }

  /* 떠다니는 기포·부유물 — 화면 근처에서만 유지 */
  function genAmbient() {
    S.ambient.length = 0;
    for (var i = 0; i < 26; i++) {
      S.ambient.push({
        x: Math.cos(i * 2.4) * 520 + rand(-260, 260), y: Math.sin(i * 3.1) * 520 + rand(-260, 260),
        vx: rand(-9, 9), vy: rand(-16, -4), r: rand(1.4, 3.4), t: rand(0, 9), k: S.zone % 3 === 2 ? 'snow' : (i % 3 === 0 ? 'weed' : 'bubble')
      });
    }
  }

  function spawnEscorts() {
    S.escorts.length = 0;
    if (!S.wep.escort) return;
    var n = S.evo.escort ? 2 : 1;
    for (var i = 0; i < n; i++) {
      S.escorts.push({
        x: S.player.x + Math.cos(i * Math.PI) * 90, y: S.player.y + Math.sin(i * Math.PI) * 90,
        angle: 0, cd: 1.2 + i * 0.4, side: i ? -1 : 1, orbit: i * Math.PI, phase: rand(0, 6)
      });
    }
  }

  /* ---------------- 입력 ---------------- */
  function setInput(dx, dy, active) {
    S.input.dx = dx; S.input.dy = dy; S.input.active = !!active;
  }
  function pressRam() {
    var p = S.player;
    if (!p || S.screen !== 'play' || S.phase === 'clear') return;
    if (p.ramCd > 0) return;
    p.ramCd = (S.stats ? S.stats.ramCd : 4.4);
    p.ramT = 0.42;
    for (var ri = 0; ri < S.enemies.length; ri++) S.enemies[ri].ramHit = false;
    if (S.boss) S.boss.ramHit = false;
    p.ramDir = p.angle;
    p.ramShockDone = false;
    p.invuln = Math.max(p.invuln, 0.5);
    p.speed = Math.max(p.speed, 330);
    A.ram();
    addShake(1.2);
    for (var i = 0; i < 14; i++) {
      var a = p.angle + Math.PI + rand(-0.6, 0.6);
      S.fx.push({ x: p.x + Math.cos(p.angle) * 24, y: p.y + Math.sin(p.angle) * 24, vx: Math.cos(a) * rand(60, 200), vy: Math.sin(a) * rand(60, 200), life: .5, max: .5, r: rand(2, 5), c: '#dff9ff', k: 'foam' });
    }
    emit('ram');
  }

  /* ---------------- 유틸 ---------------- */
  /* 화면 흔들림은 큰 사건에만, 짧게. 사격·격침 같은 반복 이벤트는 흔들지 않는다. */
  var SHAKE_MAX = 5.5;
  function addShake(v) {
    if (!S || !(v > 0)) return;
    S.cam.shake = Math.min(SHAKE_MAX, S.cam.shake + v);
  }

  /* 지금 화면에 보이는 월드 영역. marginPx 만큼 안쪽으로 좁혀 판정한다. */
  function viewBounds(marginPx) {
    var vw = (window.R && R.W) || window.innerWidth || 390;
    var vh = (window.R && R.H) || window.innerHeight || 844;
    var sc = (window.R && R.scale) || 1;
    var m = (marginPx == null ? 16 : marginPx) / sc;
    var c = S.cam;
    var hw = Math.max(40, vw / (2 * sc) - m), hh = Math.max(40, vh / (2 * sc) - m);
    return { x0: c.x - hw, x1: c.x + hw, y0: c.y - hh, y1: c.y + hh };
  }
  function onScreen(x, y, marginPx) {
    var b = viewBounds(marginPx);
    return x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  }

  /* 선체 진화: 화면 중앙 황금 배너 + 충격미 + 팽죽/축포 */
  function hullCelebrate(hull) {
    var p = S.player;
    S.evoFx = 1.7;
    for (var i = 0; i < 3; i++) {
      S.fx.push({ x: p.x, y: p.y, life: 1.0 + i * 0.22, max: 1.0 + i * 0.22, r: 40 + i * 26, k: 'shock', c: i === 0 ? '#fff3c4' : '#ffe08a', wait: i * 0.14 });
    }
    for (var wave = 0; wave < 2; wave++) {
      for (var s2 = 0; s2 < 12; s2++) {
        var a = rand(0, TAU), sp = rand(150, 400);
        S.fx.push({
          x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
          life: rand(.8, 1.3), max: 1.3, r: rand(2.5, 5.5),
          c: s2 % 3 === 0 ? '#fff6dc' : (s2 % 3 === 1 ? '#ffd166' : '#ffb066'),
          k: 'spark', big: s2 % 3 === 0, wait: wave * 0.14 + rand(0, .06)
        });
      }
    }
    for (var f = 0; f < 5; f++) {
      var fa = rand(0, TAU), fr = rand(50, 160);
      S.fx.push({
        x: p.x + Math.cos(fa) * fr, y: p.y + Math.sin(fa) * fr - 8,
        life: 1.2, max: 1.2, r: rand(24, 36), k: 'fw',
        c: ['#ffd166', '#ff8f7a', '#8ce0ff', '#8ef0b0', '#ffe08a', '#b7a6ff', '#ffd166', '#8ce0ff'][f], wait: 0.24 + f * 0.14
      });
    }
    addShake(5.0);
    A.evo();
    if (A.salute) A.salute();
    banner(hull.name + ' 진화!', '선체가 커지고 포문이 ' + hull.ports + '문으로 늘었습니다');
  }

  function evoCelebrate(name) {
    var p = S.player;
    S.evoFx = Math.max(S.evoFx, 0.9);
    S.fx.push({ x: p.x, y: p.y, life: .8, max: .8, r: 54, k: 'shock', c: '#fff3c4' });
    for (var f = 0; f < 3; f++) {
      var fa = rand(0, TAU), fr = rand(30, 90);
      S.fx.push({ x: p.x + Math.cos(fa) * fr, y: p.y + Math.sin(fa) * fr, life: 1.05, max: 1.05, r: rand(20, 30), k: 'fw', c: ['#ffd166', '#8ce0ff', '#ff8f7a'][f], wait: 0.1 + f * 0.16 });
    }
    addShake(4.0);
    if (A.salute) A.salute();
    banner(name, '진화 완료 — 무기가 새로워졌습니다');
  }
  function banner(text, small) { emit('banner', { text: text, small: small || '' }); }
  function toast(text, cls, dur) { emit('toast', { text: text, cls: cls || '', dur: dur || 2.2 }); }
  function coach(key, text, dur) {
    if (S.coach[key]) return;
    S.coach[key] = 1;
    emit('coach', { text: text, dur: dur || 4 });
  }
  function floatText(x, y, txt, c) {
    S.fx.push({ x: x, y: y - 10, vx: rand(-8, 8), vy: -42, life: .8, max: .8, text: txt, c: c || '#fff', k: 'text' });
  }

  function nearestEnemy(x, y, maxD, minD) {
    var best = null, bd = maxD == null ? 1e9 : maxD;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      var d = dist(x, y, e.x, e.y);
      if (d < bd && d > (minD || 0)) { bd = d; best = e; }
    }
    if (S.boss && !S.boss.dead) {
      var db = dist(x, y, S.boss.x, S.boss.y) - S.boss.r * 0.5;
      if (db < bd) { best = S.boss; }
    }
    return best;
  }

  /* ---------------- 피해 ---------------- */
  /* 무기별 명중 파편 — 같은 피해라도 맞는 느낌이 다르게 */
  var HIT_R = { ball: 13, hellfire: 18, swivel: 9, gatling: 8, harpoon: 14, mortar: 20, flame: 8, escort: 8, mine: 30 };
  function hurtEnemy(e, dmg, opts) {
    if (!e || e.dead) return;
    opts = opts || {};
    var crit = !opts.nocrit && Math.random() < 0.12;
    var d = dmg * (crit ? 1.8 : 1);
    e.hp -= d;
    e.hitT = 0.12;
    var wk = opts.wep || 'ball';
    if (crit) floatText(e.x, e.y, Math.round(d) + '!', '#ffe08a');
    if (opts.burn) e.burn = Math.max(e.burn || 0, 2.2);
    if (opts.slow) e.slow = Math.max(e.slow || 0, 1.2);
    if (e.hp <= 0) { killEnemy(e, opts); return; }
    S.fx.push({ x: e.x + rand(-7, 7), y: e.y + rand(-7, 7), life: .18, max: .18, k: 'img', spr: 'fx_hit', r: (HIT_R[wk] || 12) * (crit ? 1.5 : 1), blend: true, rot: rand(0, 6) });
    if (crit && S.relics.boltchain && !opts.mine) chainBolt(e, d * 0.45);
    if (A.hitW) A.hitW(wk); else A.hit();
  }

  /* 번개 작살: 치명타 지점에서 가까운 적 2척으로 감전 */
  function chainBolt(from, dmg) {
    var cand = S.enemies.concat(S.boss ? [S.boss] : []);
    var seen = [from], cur = from;
    for (var n = 0; n < 2; n++) {
      var best = null, bd = 210;
      for (var i = 0; i < cand.length; i++) {
        var e = cand[i];
        if (!e || e.dead || seen.indexOf(e) >= 0) continue;
        var d = dist(cur.x, cur.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) break;
      S.fx.push({ x: cur.x, y: cur.y, x2: best.x, y2: best.y, life: .2, max: .2, k: 'bolt', c: '#8ce0ff' });
      hurtEnemy(best, dmg, { nocrit: true, wep: 'harpoon' });
      seen.push(best); cur = best;
    }
    if (A.warn) A.warn();
  }

  /* 잭의 현측 포격: 착탄점 주변에 작은 폭발 (진화 포탄은 더 크게) */
  function splashHit(x, y, r, dmg, except) {
    var list = S.enemies.concat(S.boss ? [S.boss] : []);
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.dead || e === except) continue;
      if (dist(x, y, e.x, e.y) < r + e.r) hurtEnemy(e, dmg, { nocrit: true, wep: 'mortar' });
    }
    S.fx.push({ x: x, y: y, life: .4, max: .4, k: 'img', spr: 'fx_boom', r: r * 0.9, blend: true, rot: rand(0, 6) });
  }

  function killEnemy(e, opts) {
    if (e.dead) return;
    e.dead = true;
    var isBoss = (e === S.boss);
    if (!isBoss) { S.kills++; if (S.kills % 20 === 0) checkAch(); }
    var g = Math.round(((e.def && e.def.gold) || (isBoss ? 60 : 8)) * (e.elite ? 2.6 : 1) * (S.endless && S.zone > 2 ? 1.3 : 1) * (S.goldMul || 1));
    if (S.relics.goldbullet && !isBoss) { S.gold += 1; g += 1; }
    if (opts && opts.mine) S.mineKills = (S.mineKills || 0) + 1;
    var xp = ((e.def && e.def.xp) || (isBoss ? 20 : 2)) * (e.elite ? 2.5 : 1);
    // 금화 조각 + 경험치 구슬
    var pieces = Math.min(5, 1 + Math.floor(g / 7));
    for (var i = 0; i < pieces; i++) {
      var a = rand(0, TAU), sp = rand(30, 110);
      S.pickups.push({ x: e.x + rand(-8, 8), y: e.y + rand(-8, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, k: 'coin', v: Math.max(1, Math.round(g / pieces)), xp: xp / pieces, life: 18, t: rand(0, 6) });
    }
    if (!isBoss && Math.random() < 0.055) S.pickups.push({ x: e.x + rand(-10, 10), y: e.y + rand(-10, 10), vx: 0, vy: 0, k: 'heal', v: 0, xp: 0, life: 14, t: 0 });
    if (e.elite) {
      S.pickups.push({ x: e.x, y: e.y, vx: 0, vy: 0, k: 'chest', v: Math.round(g * 1.2), xp: 6, life: 30, t: 0 });
    }
    // 폭발 연출 + 침몰: 기울며 물거품 속으로 가라앉는다
    boom(e.x, e.y, e.def ? e.def.w * 0.35 : 20, e.kind === 'fire');
    // 정예·보스 격침은 흔들지 않고 히트스톱·히트 플래시·물기둥으로 손맛을 낸다
    if (isBoss) {
      hitStop(0.075); S.hitFlash = Math.max(S.hitFlash, 0.16);
      S.fx.push({ x: e.x, y: e.y, life: 1.0, max: 1.0, k: 'img', spr: 'fx_spout', r: 130, blend: true, rot: rand(0, 6) });
      S.fx.push({ x: e.x, y: e.y, life: .9, max: .9, r: 90, k: 'shock', c: '#fff3c4' });
      addShake(5.5);
      A.boom();
    } else if (e.elite) {
      hitStop(0.045); S.hitFlash = Math.max(S.hitFlash, 0.10);
      S.fx.push({ x: e.x, y: e.y, life: .8, max: .8, k: 'img', spr: 'fx_spout', r: 62, blend: true, rot: rand(0, 6) });
      S.fx.push({ x: e.x, y: e.y, life: .5, max: .5, r: 46, k: 'shock', c: '#ffe08a' });
    }
    e.sinkT = 1.25;
    e.sinkDur = 1.25;
    e.sinkDir = Math.random() < 0.5 ? -1 : 1;
    var bw2 = (e.def ? e.def.w : 40) * 0.34;
    S.fx.push({ x: e.x, y: e.y, life: .8, max: .8, r: bw2, k: 'sinkring', c: '#dff8ff' });
    for (var bj = 0; bj < 6; bj++) {
      var bb = rand(0, TAU);
      S.fx.push({ x: e.x + Math.cos(bb) * bw2 * 0.8, y: e.y + Math.sin(bb) * bw2 * 0.6, vx: Math.cos(bb) * rand(8, 34), vy: Math.sin(bb) * rand(4, 18) - 6, life: rand(.6, 1.2), max: 1.2, r: rand(2, 4), c: '#eafcff', k: 'foam' });
    }
    for (var j = 0; j < 4; j++) {
      var aa = rand(0, TAU);
      S.fx.push({ x: e.x, y: e.y, vx: Math.cos(aa) * rand(20, 90), vy: Math.sin(aa) * rand(20, 90), life: rand(.4, .9), max: .9, r: rand(2, 4), c: '#d8b184', k: 'wood', rot: rand(0, 6) });
    }
    if (S.boss === e) onBossDown();
  }

  function boom(x, y, r, fire) {
    // 격침·폭발은 매번 일어나므로 화면을 흔들지 않는다. 연출은 링·파편으로만.
    S.fx.push({ x: x, y: y, life: .45, max: .45, r: r, k: 'ring', c: fire ? '#ffb066' : '#fff3c4' });
    S.fx.push({ x: x, y: y, life: .6, max: .6, r: r * .8, k: 'ring', c: '#bff6ff' });
    for (var i = 0; i < 8; i++) {
      var a = rand(0, TAU), sp = rand(40, 180);
      S.fx.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(.3, .7), max: .7, r: rand(2, 6), c: fire ? (i % 2 ? '#ff7a3d' : '#ffd166') : (i % 2 ? '#f6fbff' : '#9adcf0'), k: 'spark' });
    }
  }

  function hurtPlayer(dmg, src) {
    var p = S.player;
    if (!p || p.invuln > 0 || S.screen !== 'play') return;
    if (p.ramT > 0) return;
    p.hp -= dmg;
    p.hurtT = 0.28;
    p.invuln = 0.55;
    S.dmgFlash = 0.25;
    addShake(4.2);
    A.hurt();
    if (p.hp <= 0) { p.hp = 0; sink(); }
  }

  function sink() {
    if (S.screen === 'result') return;
    S.screen = 'result';
    clearRun();
    var earned = Math.round(S.gold + (S.zone) * 40);
    meta.gold += earned;
    meta.best.runs++;
    meta.best.zone = Math.max(meta.best.zone, Math.min(3, S.zone + 1));
    meta.best.time = Math.max(meta.best.time, Math.floor(S.runTime));
    meta.best.kills = Math.max(meta.best.kills, S.kills);
    if (S.zone >= 3) meta.endless = true;
    recordRun();
    D.saveMeta();
    A.boom();
    A.setMood('port');
    for (var i = 0; i < 30; i++) {
      var a = rand(0, TAU), sp = rand(30, 180);
      S.fx.push({ x: S.player.x, y: S.player.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(.5, 1.2), max: 1.2, r: rand(2, 6), c: '#cfe9f7', k: 'spark' });
    }
    emit('sink', { earned: earned, zone: S.zone, time: S.runTime, kills: S.kills, level: S.level });
  }

  function onBossDown() {
    var b = S.boss;
    boom(b.x, b.y, 90, b.kind === 'volcano');
    addShake(5.5);
    A.boom(); A.win();
    S.phase = 'clear';
    var reward = D.ZONES[S.zone % 3].reward + Math.round(S.zone * 40);
    S.gold += Math.round(reward / 3);
    var zclear = S.zone + 1;
    meta.best.boss = Math.max(meta.best.boss, Math.min(3, zclear));
    if (zclear >= 3) meta.endless = true;
    meta.stat.bossKills = meta.stat.bossKills || {};
    meta.stat.bossKills[S.zone % 3] = 1;
    meta.stat.clears = (meta.stat.clears || 0) + 1;
    D.saveMeta();
    checkAch();
    S.lastBossTime = Math.round(S.runTime - (S.bossStart || S.runTime));
    if (S.bossLog && S.bossLog.length) S.bossLog[S.bossLog.length - 1].dur = S.lastBossTime;
    banner('해역 돌파!', D.ZONES[S.zone % 3].name + '의 주인을 격침했습니다');
    S.pendingBoss = 3.6;
    for (var i = 0; i < 20; i++) {
      var a = rand(0, TAU), r = rand(30, 130);
      S.pickups.push({ x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r, vx: 0, vy: 0, k: 'coin', v: 8, xp: 6, life: 40, t: rand(0, 6) });
    }
    S.pickups.push({ x: b.x, y: b.y, vx: 0, vy: 0, k: 'chest', v: 70, xp: 14, life: 60, t: 0, noRelic: true });
    openRelic();
    emit('bossdown', b);
  }

  /* ---------------- 적 생성 ---------------- */
  function spawnEnemy(type, x, y, elite) {
    var def = D.ENEMIES[type] || D.ENEMIES.sloop;
    var zscale = 1 + S.zone * 0.6 + (S.endless && S.zone > 2 ? (S.zone - 2) * 0.2 : 0);
    var e = {
      type: type, def: def, x: x, y: y, angle: rand(0, TAU), speed: 0,
      hp: def.hp * zscale * (elite ? 2.4 : 1), maxHp: def.hp * zscale * (elite ? 2.4 : 1),
      r: def.r * (elite ? 1.35 : 1), w: def.w * (elite ? 1.3 : 1), kind: def.kind, elite: !!elite,
      cd: rand(0.8, 2.2), state: 'approach', stateT: 0, hitT: 0, burn: 0, slow: 0, dead: false,
      sinkT: 0, wander: rand(-1, 1), tint: S.zone % 3 === 2 ? '#a9f4ff' : null, spawnT: 0.5,
      targetAngle: rand(0, TAU), chargeT: 0, ink: 0
    };
    S.enemies.push(e);
    markCodex('enemy', type);
    return e;
  }

  function pickType() {
    var z = D.ZONES[S.zone % 3];
    var list = z.enemies;
    if (S.mods && S.mods.iron && Math.random() < 0.38) return S.zone === 0 ? 'barge' : 'iron';
    return list[(Math.random() * list.length) | 0];
  }

  function spawnWave() {
    var z = D.ZONES[S.zone % 3];
    var t = S.zoneT / S.zoneMax;
    var p = S.player;
    var n = 2 + Math.floor((1 - t) * 2.5) + Math.floor(S.zone * 0.5);
    if (S.mods && S.mods.swarm) n = Math.round(n * 1.5);
    var cap = 26 + S.zone * 5 + (S.mods && S.mods.swarm ? 10 : 0);
    for (var i = 0; i < n && S.enemies.length < cap; i++) {
      var a = rand(0, TAU), r = rand(520, 760);
      var e = spawnEnemy(pickType(), p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, false);
      e.spawnT = 0.6;
    }
    S.wave++;
    // 정예
    if (S.wave % 4 === 0 && S.enemies.length < cap) {
      var aa = rand(0, TAU);
      var el = spawnEnemy(pickType(), p.x + Math.cos(aa) * 720, p.y + Math.sin(aa) * 720, true);
      el.spawnT = 0.6;
    }
    if (S.wave === 3) emit('wavepulse');
  }

  function spawnBoss() {
    var z = D.ZONES[S.zone % 3];
    var def = D.BOSSES[z.boss];
    var p = S.player;
    var a = rand(0, TAU);
    var b = {
      type: z.boss, def: def, x: p.x + Math.cos(a) * 330, y: p.y + Math.sin(a) * 330,
      angle: Math.atan2(p.y - (p.y + Math.sin(a) * 520), p.x - (p.x + Math.cos(a) * 520)),
      hp: def.hp * (1 + S.zone * (S.endless ? 0.7 : 0.25)), maxHp: def.hp * (1 + S.zone * (S.endless ? 0.7 : 0.25)),
      r: def.r, w: def.w, kind: def.kind, dead: false, hitT: 0, atk: 2.2, atkI: 0,
      state: 'idle', stateT: 0, dashN: 0, burn: 0, slow: 0, sinkT: 0, elite: false,
      targetAngle: 0, telegraph: [], tint: null, rage: false, rageT: 0, ink2: 0, volley2: 0, frost2: 0, frost2Was: 0
    };
    S.boss = b;
    markCodex('boss', z.boss);
    S.phase = 'boss';
    S.bossStart = S.runTime;
    (S.bossLog = S.bossLog || []).push({ zone: S.zone, t: S.runTime });
    S.enemies.length = 0;
    A.setMood('boss'); A.boss();
    banner(def.name, def.title + ' · 보스전');
    addShake(5.5);
    emit('boss', b);
    return b;
  }

  /* ---------------- 무기 ---------------- */
  /* 현측 포문 수: 현측 대포 레벨이 오를 때마다 바로 늘어난다.
     Lv1 1문 → Lv2 2문 → Lv3 2문(사거리·탄속↑) → Lv4 3문 → Lv5 4문, 큰 선체는 +1~2문. */
  function broadsidePorts(lv) {
    lv = lv == null ? (S.wep.broadside || 0) : lv;
    if (!lv) return 0;
    var base = lv >= 5 ? 4 : lv === 4 ? 3 : lv === 3 ? 2 : lv === 2 ? 2 : 1;
    var hull = D.hullFor(S.level);
    var bonus = Math.max(0, (hull.ports || 1) - 1);
    return Math.max(1, Math.min(6, base + bonus));
  }

  function weaponVolley(side) {
    var p = S.player;
    var lv = S.wep.broadside || 0;
    if (!lv) return;
    var ports = broadsidePorts(lv);
    var sideAng = p.angle + side * Math.PI / 2;
    var range = 470 + (lv >= 3 ? 30 : 0) + (lv >= 5 ? 30 : 0);
    // 사거리·각도 안에 적이 있는가
    var target = null, bd = 1e9;
    var cand = S.enemies.concat(S.boss ? [S.boss] : []);
    for (var i = 0; i < cand.length; i++) {
      var e = cand[i]; if (!e || e.dead) continue;
      var d = dist(p.x, p.y, e.x, e.y);
      if (d > range) continue;
      var ang = Math.atan2(e.y - p.y, e.x - p.x);
      if (Math.abs(angDiff(sideAng, ang)) > 0.95) continue;
      if (d < bd) { bd = d; target = e; }
    }
    if (!target) return;
    var pw = S.pas.powder || 0;
    var dmg = (14 + 4.5 * lv) * dmgMul('broadside');
    var hell = !!S.evo.broadside;
    // 이동하는 적을 미리 겨냥한다 — 배운 만큼 포탄이 실제로 꽂히는 게 보이도록
    var lead = (bd / 560) * 0.8;
    var aimX = target.x + (target.vx || 0) * lead, aimY = target.y + (target.vy || 0) * lead;
    p.sideCd[side > 0 ? 'r' : 'l'] = Math.max(0.34, (1.25 - 0.06 * lv) / rateMul());
    for (var k = 0; k < ports; k++) {
      (function (k) {
        var off = (ports === 1) ? 0 : (-1 + 2 * k / (ports - 1)) * (p.r * 0.7);
        var px = p.x + Math.cos(sideAng) * (p.r * 0.92) + Math.cos(p.angle) * off;
        var py = p.y + Math.sin(sideAng) * (p.r * 0.92) + Math.sin(p.angle) * off;
        var ang = Math.atan2(aimY - py, aimX - px) + rand(-0.06, 0.06);
        var sp = 560 + (lv >= 3 ? 40 : 0);
        S.bullets.push({
          x: px, y: py, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1.5,
          dmg: dmg, r: (hell ? 7 : 5) + pw * 0.5, pierce: 0, hits: 0, k: hell ? 'hellfire' : 'ball', trail: [], max: 1.5
        });
        S.fx.push({ x: px, y: py, life: .2, max: .2, k: 'img', spr: 'fx_muzzle', r: 10 + pw * 1.1, blend: false, rot: sideAng });
      })(k);
    }
    // 반동
    p.speed *= 0.86;
    p.recoil = 0.18;
    A.cannon(ports >= 3);
    // 포구 연기: 예전엔 포문마다 쌓여 시야를 가렸다 — 일제당 한 줄기로 정돈
    S.fx.push({
      x: p.x + Math.cos(sideAng) * (p.r + 6), y: p.y + Math.sin(sideAng) * (p.r + 6),
      vx: Math.cos(sideAng) * 70, vy: Math.sin(sideAng) * 70, life: .45, max: .45, r: 7 + pw, k: 'smoke', c: '#cfd8dd'
    });
    // 포구 섬광
    for (var m = 0; m < 2; m++) {
      S.fx.push({ x: p.x + Math.cos(sideAng) * (p.r + 6), y: p.y + Math.sin(sideAng) * (p.r + 6), vx: Math.cos(sideAng) * rand(80, 180), vy: Math.sin(sideAng) * rand(80, 180), life: .2, max: .2, r: rand(3, 6), c: '#ffd166', k: 'spark' });
    }
  }

  function swivelFire() {
    var p = S.player, lv = S.wep.swivel || 0;
    if (!lv) return;
    var t = nearestEnemy(p.x, p.y, 380);
    if (!t) return;
    var pw = S.pas.powder || 0;
    p.swivelCd = Math.max(0.12, (0.66 - 0.05 * lv) / rateMul());
    var n = S.evo.swivel ? 2 : 1 + Math.floor((lv - 1) / 2);
    var tlead = (dist(p.x, p.y, t.x, t.y) / 640) * 0.5;
    var tx2 = t.x + (t.vx || 0) * tlead, ty2 = t.y + (t.vy || 0) * tlead;
    p.swivelKick = 0.14;
    S.fx.push({ x: p.x + Math.cos(Math.atan2(ty2 - p.y, tx2 - p.x)) * 18, y: p.y + Math.sin(Math.atan2(ty2 - p.y, tx2 - p.x)) * 18, life: .16, max: .16, k: 'img', spr: 'fx_muzzle', r: S.evo.swivel ? 15 : 11, blend: true, rot: Math.atan2(ty2 - p.y, tx2 - p.x) });
    for (var i = 0; i < n; i++) {
      var ang = Math.atan2(ty2 - p.y, tx2 - p.x) + (n > 1 ? (i - (n - 1) / 2) * 0.12 : 0) + rand(-0.04, 0.04);
      var sp = 640;
      S.bullets.push({
        x: p.x + Math.cos(ang) * 20, y: p.y + Math.sin(ang) * 20, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
        life: 1.3, dmg: (8 + 2.5 * lv) * dmgMul('swivel'), r: 4 + pw * 0.4, pierce: 0, hits: 0, k: S.evo.swivel ? 'gatling' : 'swivel', homing: 0.06, target: t, trail: [], max: 1.3
      });
    }
    A.cannon(false);
  }

  function harpoonFire() {
    var p = S.player, lv = S.wep.harpoon || 0;
    if (!lv) return;
    var t = nearestEnemy(p.x, p.y, 460);
    if (!t) return;
    var pw = S.pas.powder || 0;
    p.harpoonCd = Math.max(0.8, (2.05 - 0.12 * lv) / rateMul());
    var ang = Math.atan2(t.y - p.y, t.x - p.x);
    var twin = !!(S.stats && S.stats.twinHarpoon);
    var shots = twin ? [-0.075, 0.075] : [0];
    for (var h = 0; h < shots.length; h++) {
      var ha = ang + shots[h];
      S.bullets.push({
        x: p.x + Math.cos(ha) * 22, y: p.y + Math.sin(ha) * 22, vx: Math.cos(ha) * 520, vy: Math.sin(ha) * 520,
        life: 1.4, dmg: (20 + 6 * lv) * dmgMul('harpoon') * (twin ? 0.72 : 1), r: 6 + pw * 0.4, pierce: S.evo.harpoon ? 3 : 1, hits: 0,
        k: 'harpoon', chain: S.evo.harpoon ? 5 : 2 + Math.floor(lv / 2), target: t, trail: [], max: 1.4, ang: ha
      });
    }
    S.fx.push({ x: p.x + Math.cos(ang) * 20, y: p.y + Math.sin(ang) * 20, life: .16, max: .16, k: 'img', spr: 'fx_muzzle', r: 10, blend: true, rot: ang });
    A.cannon(false);
  }

  function mortarFire() {
    var p = S.player, lv = S.wep.mortar || 0;
    if (!lv) return;
    var t = nearestEnemy(p.x, p.y, 640);
    if (!t) return;
    p.mortarCd = Math.max(1.1, (2.6 - 0.14 * lv) / rateMul());
    var d = dist(p.x, p.y, t.x, t.y);
    var tx = t.x + (t.vx || 0) * 0.4, ty = t.y + (t.vy || 0) * 0.4;
    S.warns.push({
      x: tx, y: ty, r: 64 + 8 * lv, t: 0.95, max: 0.95, k: 'mortar',
      dmg: (24 + 8 * lv) * dmgMul('mortar'), pull: !!S.evo.mortar
    });
    p.mortarKick = 0.22;
    S.fx.push({ x: p.x, y: p.y, life: .28, max: .28, k: 'img', spr: 'fx_muzzle', r: 20, blend: true, rot: p.angle - Math.PI / 2 });
    S.fx.push({ x: p.x, y: p.y, life: .5, max: .5, k: 'img', spr: 'fx_boom', r: 18, blend: true, rot: rand(0, 6) });
    A.cannon(false);
  }

  function flameTick(dt) {
    var p = S.player, lv = S.wep.flame || 0;
    if (!lv) return;
    p.flameCd = (p.flameCd || 0) - dt;
    var len = 118 + 14 * lv, half = 0.55;
    if (p.flameCd <= 0) {
      p.flameCd = 0.2 / rateMul();
      var dmg = (4 + 1.6 * lv) * dmgMul('flame');
      var cand = S.enemies.concat(S.boss ? [S.boss] : []);
      for (var i = 0; i < cand.length; i++) {
        var e = cand[i]; if (!e || e.dead || e.spawnT > 0) continue;
        var d = dist(p.x, p.y, e.x, e.y);
        if (d > len + e.r) continue;
        var ang = Math.atan2(e.y - p.y, e.x - p.x);
        if (Math.abs(angDiff(p.angle, ang)) > half) continue;
        hurtEnemy(e, dmg, { burn: true, nocrit: true });
      }
      // 불꽃 파티클
      for (var k = 0; k < 4; k++) {
        var a2 = p.angle + rand(-half, half);
        S.fx.push({ x: p.x + Math.cos(a2) * 26, y: p.y + Math.sin(a2) * 26, vx: Math.cos(a2) * rand(130, 230), vy: Math.sin(a2) * rand(130, 230), life: .3, max: .3, r: rand(4, 9), c: Math.random() < .5 ? '#ff7a3d' : '#ffd166', k: 'fire' });
      }
    }
    if (S.evo.flame) {
      p.magmaT = (p.magmaT || 0) + dt;
      if (p.magmaT > 0.35) {
        p.magmaT = 0;
        S.warns.push({ x: p.x - Math.cos(p.angle) * 26, y: p.y - Math.sin(p.angle) * 26, r: 34, t: 3.2, max: 3.2, k: 'magma', dmg: (5 + lv) * dmgMul('flame'), tick: 0, friendly: true, permanent: true });
      }
    }
  }

  function escortTick(dt) {
    if (!S.wep.escort) return;
    var p = S.player;
    for (var i = 0; i < S.escorts.length; i++) {
      var s = S.escorts[i];
      s.orbit += dt * 0.45 * (i % 2 ? -1 : 1);
      var tx = p.x + Math.cos(s.orbit + p.angle) * 74, ty = p.y + Math.sin(s.orbit + p.angle) * 74;
      s.x = lerp(s.x, tx, Math.min(1, dt * 3.2));
      s.y = lerp(s.y, ty, Math.min(1, dt * 3.2));
      s.angle = Math.atan2(p.y - s.y, p.x - s.x) * 0.2 + (p.angle);
      s.cd -= dt;
      if (s.cd <= 0) {
        var t = nearestEnemy(s.x, s.y, 340);
        if (t) {
          s.cd = Math.max(0.35, (1.05 - (S.wep.escort - 1) * 0.1) / rateMul());
          var sd = dist(s.x, s.y, t.x, t.y), slead = (sd / 520) * 0.9;
          var ang = Math.atan2(t.y + (t.vy || 0) * slead - s.y, t.x + (t.vx || 0) * slead - s.x);
          S.bullets.push({ x: s.x, y: s.y, vx: Math.cos(ang) * 520, vy: Math.sin(ang) * 520, life: 1.1, dmg: (7 + 2 * S.wep.escort) * dmgMul('escort'), r: 4, pierce: 0, hits: 0, k: 'escort', trail: [], max: 1.1 });
          A.cannon(false);
        } else s.cd = 0.3;
      }
    }
  }

  /* ---------------- 레벨업 ---------------- */
  function xpNeed(lv) { return Math.round(3 + lv * 3.2 + Math.pow(lv, 1.4)); }

  function gainXp(v) {
    S.xp += v;
    while (S.xp >= S.xpNeed) {
      S.xp -= S.xpNeed;
      S.level++;
      S.xpNeed = xpNeed(S.level);
      S.pendingLevels++;
      var newHull = D.hullFor(S.level);
      if (newHull !== S.ship) {
        recalc();
        S.player.hp = Math.min(S.player.maxHp, S.player.hp + 30);
        hullCelebrate(newHull);
        markCodex('hull', newHull.id);
        meta.stat.hullMax = Math.max(meta.stat.hullMax || 1, D.HULLS.indexOf(newHull) + 1);
        checkAch();
      }
      if (meta && S.level > (meta.stat.maxLv || 0)) meta.stat.maxLv = S.level;
      if (S.level === 10 || S.level === 16) checkAch();
    }
    if (S.pendingLevels > 0 && S.screen === 'play') openLevel();
  }

  function evoReady(wid) {
    var w = D.WEAPONS[wid];
    if (!w || S.evo[wid]) return false;
    if ((S.wep[wid] || 0) < w.max) return false;
    return (S.pas[w.evoPassive] || 0) >= 2;
  }

  function buildCards() {
    var pool = [];
    Object.keys(D.WEAPONS).forEach(function (id) {
      if (evoReady(id)) {
        pool.push({ t: 'evo', id: id, weight: 6 });
      } else if ((S.wep[id] || 0) > 0 && (S.wep[id] || 0) < D.WEAPONS[id].max) {
        pool.push({ t: 'wep', id: id, weight: 5 });
      } else if (!S.wep[id]) {
        pool.push({ t: 'wep', id: id, weight: 2 });
      }
    });
    Object.keys(D.PASSIVES).forEach(function (id) {
      if ((S.pas[id] || 0) < D.PASSIVES[id].max) pool.push({ t: 'pas', id: id, weight: (S.pas[id] || 0) > 0 ? 4 : 2.2 });
    });
    // 가중 추첨 3장
    var out = [], guard = 0;
    var wsum = function (arr) { return arr.reduce(function (a, b) { return a + b.weight; }, 0); };
    while (out.length < 3 && pool.length && guard++ < 80) {
      var w = wsum(pool);
      var r = Math.random() * w, acc = 0, sel = pool[0];
      for (var i = 0; i < pool.length; i++) { acc += pool[i].weight; if (r <= acc) { sel = pool[i]; break; } }
      if (!sel) break;
      var key = sel.t + sel.id;
      if (!out.some(function (o) { return o.t + o.id === key; })) out.push(sel);
    }
    // 모든 무기·패시브가 최대치면 보급 카드로 채운다 (예전엔 빈 카드로 예외 → 레벨업 화면이 멈췄다)
    if (!out.length) out.push({ t: 'heal', id: 'heal' });
    while (out.length < 3) out.push({ t: 'gold', id: 'gold' });
    // 체력이 낮으면 수리 카드
    if (S.player.hp < S.player.maxHp * 0.45) out[2] = { t: 'heal', id: 'heal' };
    S.cardSet = out;
    return out;
  }

  function openLevel() {
    S.screen = 'level';
    S.paused = true;
    A.level();
    try {
      buildCards();
    } catch (e) {
      S.cardSet = [{ t: 'heal', id: 'heal' }];
    }
    emit('level', { level: S.level, cards: S.cardSet });
  }

  /* 카드를 고를 때 실제로 무엇이 달라지는지 — 카드 미리보기와 적용 토스트가 같은 문장을 쓴다 */
  function weaponSummary(id, lv) {
    if (id === 'broadside') return '포문 ' + broadsidePorts(lv) + '문';
    if (id === 'swivel') return (S.evo.swivel ? 2 : 1 + Math.floor((lv - 1) / 2)) + '연장 연사';
    if (id === 'harpoon') return '연쇄 ' + (S.evo.harpoon ? 5 : 2 + Math.floor(lv / 2)) + '척';
    if (id === 'mortar') return '폭발 반경 ' + Math.round(64 + 8 * lv);
    if (id === 'flame') return '사거리 ' + (118 + 14 * lv);
    if (id === 'escort') return (S.evo.escort ? 2 : 1) + '척 출항';
    return '';
  }
  function cardSummary(c) {
    if (c.t === 'wep') return D.WEAPONS[c.id].name + ' Lv' + ((S.wep[c.id] || 0) + 1) + ' · ' + effectText(c);
    if (c.t === 'pas') return D.PASSIVES[c.id].name + ' Lv' + ((S.pas[c.id] || 0) + 1) + ' · ' + effectText(c);
    if (c.t === 'evo') return '진화 — ' + effectText(c);
    if (c.t === 'gold') return '금화 +40';
    return '선체 수리 +45%';
  }
  function effectText(c) {
    if (c.t === 'wep') return weaponSummary(c.id, (S.wep[c.id] || 0) + 1);
    if (c.t === 'pas') {
      var n = (S.pas[c.id] || 0) + 1;
      var eff = {
        powder: '모든 피해 +' + (15 * n) + '%',
        gunner: '공속 +' + (12 * n) + '%',
        sail: '속도 +' + (7 * n) + '% · 선회 +' + (8 * n) + '%',
        oak: '최대 선체 +' + (18 * n),
        magnet: '인양 범위 ' + Math.round(138 * (1 + 0.35 * n)),
        ramplate: '돌격 피해 +' + (40 * n) + '%'
      };
      return eff[c.id] || '';
    }
    if (c.t === 'evo') return D.EVOLUTIONS[D.WEAPONS[c.id].evo].name;
    if (c.t === 'gold') return '금화 +40';
    return '선체 45% 회복';
  }

  /* 레벨업 선택 직후: 배 주변에 짧은 적용 링·불티 + 화면 상단 "적용" 칩 */
  function applyFeedback(c, summary) {
    emit('applied', summary);
    var p = S.player;
    if (!p) return;
    var col = c.t === 'wep' ? (D.WEAPONS[c.id] || {}).color : c.t === 'pas' ? (D.PASSIVES[c.id] || {}).color : '#8ef0b0';
    col = col || '#ffd166';
    S.fx.push({ x: p.x, y: p.y, life: .55, max: .55, r: 40, k: 'shock', c: col });
    for (var i = 0; i < 10; i++) {
      var a = rand(0, TAU), sp = rand(40, 130);
      S.fx.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(.25, .5), max: .5, r: rand(2, 4), c: col, k: 'spark' });
    }
    var label = c.t === 'wep' ? D.WEAPONS[c.id].name + ' Lv' + (S.wep[c.id] || 1)
      : c.t === 'pas' ? D.PASSIVES[c.id].name + ' Lv' + (S.pas[c.id] || 1) : '적용';
    floatText(p.x, p.y - 30, label, col);
  }

  function chooseCard(idx) {
    var c = S.cardSet[idx];
    if (!c) return false;
    var summary = cardSummary(c);
    if (c.t === 'wep') {
      S.wep[c.id] = (S.wep[c.id] || 0) + 1;
      // 버그 수정: 호위 슬루프를 처음 배울 때(c.t === 'wep') 배가 아예 나오지 않았다
      if (c.id === 'escort' && (!S.escorts || !S.escorts.length)) spawnEscorts();
    } else if (c.t === 'pas') {
      S.pas[c.id] = (S.pas[c.id] || 0) + 1;
      recalc();
    } else if (c.t === 'evo') {
      S.evo[c.id] = 1;
      S.wep[c.id] = D.WEAPONS[c.id].max;
      if (c.id === 'escort') spawnEscorts();
      markCodex('evo', D.WEAPONS[c.id].evo);
      markCodex('wep', c.id);
      meta.stat.evos = meta.stat.evos || {};
      meta.stat.evoSet = meta.stat.evoSet || {};
      meta.stat.evos[c.id] = 1;
      meta.stat.evoSet[c.id] = 1;
      evoCelebrate(D.EVOLUTIONS[D.WEAPONS[c.id].evo].name);
      checkAch();
    } else if (c.t === 'heal') {
      S.player.hp = Math.min(S.player.maxHp, S.player.hp + Math.round(S.player.maxHp * 0.45));
      A.coin();
    } else if (c.t === 'gold') {
      S.gold += 40;
      A.coin();
    }
    if (c.t === 'wep') markCodex('wep', c.id);
    recalc();
    applyFeedback(c, summary);
    if (c.t === 'wep' && evoReady(c.id)) toast(D.WEAPONS[c.id].name + ' 최대 — 대응 패시브 보유 중!', 'good', 3);
    S.pendingLevels--;
    saveRun();
    if (S.pendingLevels > 0) { buildCards(); return true; }
    S.pendingLevels = 0;
    S.screen = 'play';
    S.paused = false;
    emit('resume');
    toast(summary + ' 적용', 'good', 2.6);
    if (S.pendingRelic > 0) { S.pendingRelic--; openRelic(); }
    return true;
  }

  function reroll() {
    if (S.gold < 20) return false;
    if (S.rerolled >= 4) return false;
    S.gold -= 20; S.rerolled++;
    buildCards();
    emit('level', { level: S.level, cards: S.cardSet });
    return true;
  }

  /* ---------------- 업데이트 ---------------- */
  function update(dt) {
    if (!S) return;
    if (S.screen !== 'play') {
      // 결과 화면에서도 fx는 조금씩
      if (S.screen === 'result') { stepFx(dt); }
      return;
    }
    if (S.paused) return;
    // 마이크로 히트스톱: 정예·보스 격침 순간 40~70ms 만 세계가 멈춘다 (렌더는 계속)
    if (S.hitstop > 0) { S.hitstop = Math.max(0, S.hitstop - dt); return; }
    S.elapsed += dt;
    S.runTime += dt;
    var p = S.player;
    if (!p) return;

    /* --- 조타 --- */
    var input = S.input;
    var maxSpd = (176 + S.zone * 2) * (S.stats ? S.stats.speed : 1) * speedMul();
    var turnRate = 2.5 * (S.stats ? S.stats.turn : 1);
    if (input.active && (input.dx || input.dy)) {
      var want = Math.atan2(input.dy, input.dx);
      var diff = angDiff(p.angle, want);
      var turn = clamp(diff, -turnRate * dt, turnRate * dt);
      p.angle += turn;
      // 너무 반대로 틀면 속도가 줄어드는 돛 배 느낌
      var align = Math.cos(angDiff(p.angle, want));
      var tgt = maxSpd * (0.55 + 0.45 * Math.max(0, align));
      p.speed = lerp(p.speed, tgt, Math.min(1, dt * 2.0));
    } else {
      p.speed = lerp(p.speed, maxSpd * 0.42, Math.min(1, dt * 1.1));
    }
    if (p.ramT > 0) {
      p.ramT -= dt;
      p.angle = p.ramDir;
      p.speed = Math.max(p.speed, 420);
      ramHitCheck();
    }
    p.speed = clamp(p.speed, 0, 480);
    p.x += Math.cos(p.angle) * p.speed * dt;
    p.y += Math.sin(p.angle) * p.speed * dt;
    // 돌진 무적/쿨
    p.invuln = Math.max(0, p.invuln - dt);
    p.hurtT = Math.max(0, p.hurtT - dt);
    p.ramCd = Math.max(0, p.ramCd - dt);
    p.recoil = Math.max(0, p.recoil - dt);
    S.dmgFlash = Math.max(0, S.dmgFlash - dt);
    S.hitFlash = Math.max(0, (S.hitFlash || 0) - dt);
    p.magT = Math.max(0, (p.magT || 0) - dt);
    p.mortarKick = Math.max(0, (p.mortarKick || 0) - dt);
    p.swivelKick = Math.max(0, (p.swivelKick || 0) - dt);
    // 참나무 회복
    if (S.pas.oak) p.hp = Math.min(p.maxHp, p.hp + 0.4 * S.pas.oak * dt);
    if (S.stats && S.stats.regen) p.hp = Math.min(p.maxHp, p.hp + S.stats.regen * dt);
    // 화염 항적 보물: 지나간 자리에 불길이 남는다
    if (S.relics.flametrail && p.speed > 40) {
      p.trailT += dt;
      if (p.trailT > 0.5) {
        p.trailT = 0;
        S.warns.push({ x: p.x - Math.cos(p.angle) * 30, y: p.y - Math.sin(p.angle) * 30, r: 30, t: 2.6, max: 2.6, k: 'magma', dmg: (6 + S.zone * 2), tick: 0, friendly: true, permanent: true });
      }
    }
    // 항적
    p.wakeT -= dt;
    if (p.wakeT <= 0 && p.speed > 20) {
      p.wakeT = 0.05;
      var back = p.angle + Math.PI;
      S.fx.push({ x: p.x + Math.cos(back) * p.r * 0.8, y: p.y + Math.sin(back) * p.r * 0.8, vx: Math.cos(back) * 12, vy: Math.sin(back) * 12, life: 1.3, max: 1.3, r: p.r * 0.5, c: '#e8fbff', k: 'wake', ang: p.angle });
    }
    // 이물 물보라
    p.bowT = (p.bowT || 0) - dt;
    if (p.bowT <= 0 && p.speed > 100) {
      p.bowT = 0.08;
      var k2 = p.speed / 300;
      for (var bside = -1; bside <= 1; bside += 2) {
        var ba = p.angle + bside * 0.5;
        S.fx.push({ x: p.x + Math.cos(p.angle) * p.r * 0.9 + Math.cos(ba) * p.r * 0.3, y: p.y + Math.sin(p.angle) * p.r * 0.9 + Math.sin(ba) * p.r * 0.3, vx: Math.cos(ba) * 40 * k2, vy: Math.sin(ba) * 40 * k2, life: .45, max: .45, r: 2 + 2 * k2, c: '#f2feff', k: 'foam' });
      }
    }

    /* --- 무기 --- */
    if (S.wep.broadside) {
      p.sideCd.l -= dt; p.sideCd.r -= dt;
      if (p.sideCd.l <= 0) weaponVolley(-1);
      if (p.sideCd.r <= 0) weaponVolley(1);
    }
    if (S.wep.swivel) { p.swivelCd = (p.swivelCd || 0) - dt; if (p.swivelCd <= 0) swivelFire(); }
    if (S.wep.harpoon) { p.harpoonCd = (p.harpoonCd || 0) - dt; if (p.harpoonCd <= 0) harpoonFire(); }
    if (S.wep.mortar) { p.mortarCd = (p.mortarCd || 0) - dt; if (p.mortarCd <= 0) mortarFire(); }
    if (S.wep.flame) flameTick(dt);
    escortTick(dt);

    /* --- 해역 진행 --- */
    if (S.phase === 'sail') {
      S.zoneT -= dt;
      // 해역 초반 안내
      if (S.hintT > 0) {
        S.hintT -= dt;
        if (S.hintT <= 5.4) coach('steer', '화면 아무 곳이나 끌어 항해 · 좌우 현측 자동 사격');
        if (S.hintT <= 1.5) coach('ram', '오른쪽 아래 [돌격] — 무적 돌진으로 들이받으세요');
      }
      S.spawnT -= dt;
      // 루즈함 해소: 초반 2.2초 → 후반 1.15초로 조여 빈틈없이 몰아친다
      var waveGap = Math.max(1.15, 1.15 + (S.zoneT / S.zoneMax) * 1.05);
      // 35~40초마다 편대 러시 · 기뢰 · 해류 이벤트
      S.raidT -= dt;
      if (S.raidT <= 0) {
        S.raidT = rand(35, 40);
        raidEvent();
      }
      if (S.spawnT <= 0) { spawnWave(); S.spawnT = waveGap; }
      if (S.zoneT <= 0) {
        S.zoneT = 0;
        spawnBoss();
      }
    } else if (S.phase === 'clear') {
      S.pendingBoss -= dt;
      if (S.pendingBoss <= 0) {
        S.zone++;
        if (S.mode !== 'endless' && S.zone >= 3) {
          // 캐мпе인 완주
          S.gold += 200;
          meta.gold += Math.round(S.gold);
          meta.best.zone = Math.max(meta.best.zone, 3);
          meta.best.time = Math.max(meta.best.time, Math.floor(S.runTime));
          meta.best.kills = Math.max(meta.best.kills, S.kills);
          meta.best.runs++;
          meta.endless = true;
          recordRun();
          D.saveMeta();
          clearRun();
          S.screen = 'result';
          emit('victory', { zone: S.zone, time: S.runTime, kills: S.kills, level: S.level, earned: Math.round(S.gold) });
          return;
        }
        initZone(S.zone);
        S.player.hp = Math.min(S.player.maxHp, S.player.hp + S.player.maxHp * 0.25);
        saveRun();
      }
    }

    /* --- 적 --- */
    updateCurrents(dt);
    updateMines(dt);
    S.driftT -= dt;
    if (S.driftT <= 0) {
      S.driftT = rand(16, 22);
      var drifts = S.pickups.filter(function (k) { return k.k === 'drift'; }).length;
      if (drifts < 2) spawnDrift();
    }
    updateEnemies(dt);
    updateBoss(dt);
    updateWarns(dt);
    updateBullets(dt);
    updateEBullets(dt);
    updatePickups(dt);
    stepFx(dt);

    /* --- 바위 충돌 --- */
    for (var ri = 0; ri < S.rocks.length; ri++) {
      var rk = S.rocks[ri];
      var dd = dist(p.x, p.y, rk.x, rk.y);
      var rr = rk.r * 0.72 + p.r * 0.8;
      if (dd < rr && dd > 0.01) {
        var nx = (p.x - rk.x) / dd, ny = (p.y - rk.y) / dd;
        p.x = rk.x + nx * rr; p.y = rk.y + ny * rr;
        p.speed *= 0.72;
        if (p.ramT > 0) { /* 돌진 중엔 그냥 밀림 */ }
      }
    }

    /* --- 카메라 --- */
    var cam = S.cam;
    var lead = 30;
    var tx = p.x + Math.cos(p.angle) * lead + (p.vx || 0) * 0.1;
    var ty = p.y + Math.sin(p.angle) * lead;
    cam.x = lerp(cam.x, tx, Math.min(1, dt * 5.2));
    cam.y = lerp(cam.y, ty, Math.min(1, dt * 5.2));
    cam.shake = Math.max(0, cam.shake - dt * 36);
    var sh = cam.shake;
    cam.sx = rand(-sh, sh) * 0.4; cam.sy = rand(-sh, sh) * 0.4;

    /* --- 떠다니는 기포·부유물 --- */
    for (var ai = 0; ai < S.ambient.length; ai++) {
      var am = S.ambient[ai];
      am.x += am.vx * dt; am.y += am.vy * dt; am.t += dt;
      var ddx = am.x - p.x, ddy = am.y - p.y;
      if (ddx > 620) am.x -= 1240; else if (ddx < -620) am.x += 1240;
      if (ddy > 640) am.y -= 1280; else if (ddy < -640) am.y += 1280;
    }
    if (S.evoFx > 0) S.evoFx = Math.max(0, S.evoFx - dt);
    if (S.goldFx > 0) S.goldFx = Math.max(0, S.goldFx - dt);

    /* --- 진행 --- */
    if (S.player.hp <= 0 && S.screen === 'play') sink();
    sanitize();
    emit('tick');
  }

  /* 매 프레임 좌표·각도·체력이 유한한지 확인한다.
     예외나 극단값이 transform/좌표에 누적되어 화면이 회오리치는 것을 원천 차단. */
  function sanitize() {
    var p = S.player;
    if (!p) return;
    if (!isFinite(p.x) || !isFinite(p.y)) { p.x = S.cam.x || 0; p.y = S.cam.y || 0; }
    if (!isFinite(p.angle)) p.angle = 0;
    if (!isFinite(p.speed)) p.speed = 0;
    if (!isFinite(p.vx)) p.vx = 0;
    if (!isFinite(p.vy)) p.vy = 0;
    if (!isFinite(p.hp)) p.hp = p.maxHp || 100;
    p.speed = clamp(p.speed, -600, 600);
    if (!isFinite(S.cam.x)) S.cam.x = p.x;
    if (!isFinite(S.cam.y)) S.cam.y = p.y;
    if (!isFinite(S.cam.shake)) S.cam.shake = 0;
    for (var i = S.enemies.length - 1; i >= 0; i--) {
      var e = S.enemies[i];
      if (!e || !isFinite(e.x) || !isFinite(e.y) || !isFinite(e.hp)) { S.enemies.splice(i, 1); continue; }
      if (!isFinite(e.angle)) e.angle = 0;
    }
    if (S.boss) {
      var b = S.boss;
      if (!isFinite(b.x) || !isFinite(b.y)) { b.x = p.x; b.y = p.y; }
      if (!isFinite(b.hp)) b.hp = 1;
      if (!isFinite(b.angle)) b.angle = 0;
    }
    for (var j = S.bullets.length - 1; j >= 0; j--) {
      var bu = S.bullets[j];
      if (!isFinite(bu.x) || !isFinite(bu.y) || !isFinite(bu.vx) || !isFinite(bu.vy)) S.bullets.splice(j, 1);
    }
    for (var k = S.ebullets.length - 1; k >= 0; k--) {
      var eb = S.ebullets[k];
      if (!isFinite(eb.x) || !isFinite(eb.y)) S.ebullets.splice(k, 1);
    }
    for (var q = S.pickups.length - 1; q >= 0; q--) {
      var pk = S.pickups[q];
      if (!isFinite(pk.x) || !isFinite(pk.y)) S.pickups.splice(q, 1);
    }
    if (!isFinite(S.gold)) S.gold = 0;
    if (!isFinite(S.xp)) S.xp = 0;
  }

  function ramHitCheck() {
    var p = S.player;
    var dmg = 34 * (S.stats ? S.stats.ramMul : 1) * (1 + S.zone * 0.15);
    var cand = S.enemies.concat(S.boss ? [S.boss] : []);
    for (var i = 0; i < cand.length; i++) {
      var e = cand[i];
      if (!e || e.dead || e.spawnT > 0) continue;
      if (e.ramHit) continue;
      var d = dist(p.x, p.y, e.x, e.y);
      if (d < p.r + e.r) {
        e.ramHit = true;
        hurtEnemy(e, dmg, { wep: 'ball' });
        boom((p.x + e.x) / 2, (p.y + e.y) / 2, 26, false);
        // 튕겨나감
        var ang = Math.atan2(e.y - p.y, e.x - p.x);
        e.vx = Math.cos(ang) * 220; e.vy = Math.sin(ang) * 220;
        e.stun = 0.6;
        addShake(1.5);
        A.boom();
        if (S.stats && S.stats.ramShock && !p.ramShockDone) { p.ramShockDone = true; ramShockwave(dmg); }
      }
    }
    // 돌격으로 기뢰·화약통을 건드리면 큰 폭발
    for (var mi = 0; mi < S.mines.length; mi++) {
      var mm = S.mines[mi];
      if (!mm || mm.dead) continue;
      if (dist(p.x, p.y, mm.x, mm.y) < p.r + mm.r + 4) explodeMine(mm, 'ram');
    }
  }

  /* 충격파: 뱃머리 앞 반경의 적을 밀어내며 피해 (브람 특성·강철 뱃머리) */
  function ramShockwave(dmg) {
    var p = S.player;
    var fx = p.x + Math.cos(p.angle) * (p.r + 10), fy = p.y + Math.sin(p.angle) * (p.r + 10);
    var rad = 118;
    var list = S.enemies.concat(S.boss ? [S.boss] : []);
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.dead) continue;
      if (dist(fx, fy, e.x, e.y) > rad + e.r) continue;
      hurtEnemy(e, dmg * 0.55, { wep: 'mortar' });
      var a = Math.atan2(e.y - fy, e.x - fx);
      e.vx = (e.vx || 0) + Math.cos(a) * 180; e.vy = (e.vy || 0) + Math.sin(a) * 180;
      e.stun = Math.max(e.stun || 0, 0.35);
    }
    S.fx.push({ x: fx, y: fy, life: .5, max: .5, r: rad, k: 'shock', c: '#cfe9f7' });
    S.fx.push({ x: fx, y: fy, life: .45, max: .45, k: 'img', spr: 'fx_spout', r: 66, blend: true, rot: p.angle });
    A.boom();
  }

  function updateEnemies(dt) {
    var p = S.player;
    for (var i = S.enemies.length - 1; i >= 0; i--) {
      var e = S.enemies[i];
      if (e.dead) {
        e.sinkT -= dt;
        if (e.sinkT <= 0) S.enemies.splice(i, 1);
        continue;
      }
      if (e.spawnT > 0) { e.spawnT -= dt; continue; }
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.stun > 0) e.stun -= dt;
      if (e.burn > 0) {
        e.burn -= dt;
        e.hp -= 4 * dt;
        if (Math.random() < dt * 8) S.fx.push({ x: e.x + rand(-10, 10), y: e.y + rand(-10, 10), vx: 0, vy: -30, life: .4, max: .4, r: rand(2, 4), c: '#ffab4d', k: 'fire' });
        if (e.hp <= 0) { killEnemy(e); continue; }
      }
      var d = dist(e.x, e.y, p.x, p.y);
      var ang = Math.atan2(p.y - e.y, p.x - e.x);
      var spd = e.def.spd * (e.slow > 0 ? 0.45 : 1) * (1 + S.zone * 0.02) * (S.mods && S.mods.gale ? 1.12 : 1);
      if (e.slow > 0) e.slow -= dt;
      if (e.stun > 0) spd = 0;

      if (e.kind === 'ram' || e.kind === 'fire') {
        e.angle = ang;
        var boost = e.kind === 'ram' ? (d < 340 ? 1.55 : 1) : (d < 220 ? 1.3 : 1);
        e.x += Math.cos(ang) * spd * boost * dt;
        e.y += Math.sin(ang) * spd * boost * dt;
        if (d < p.r + e.r * 0.9) {
          if (e.kind === 'fire') { e.explode = 0.25; }
          hurtPlayer(e.kind === 'fire' ? 13 : 8, e);
          if (e.kind === 'ram') { e.stun = 0.8; e.x -= Math.cos(ang) * 20; e.y -= Math.sin(ang) * 20; }
          if (e.kind === 'fire') { killEnemy(e); boom(e.x, e.y, 70, true); continue; }
        }
        if (e.kind === 'fire' && d < 70) {
          e.fuse = (e.fuse || 0) + dt;
          if (e.fuse > 0.9 && !e.exploded) { e.exploded = true; boom(e.x, e.y, 76, true); if (dist(e.x, e.y, p.x, p.y) < 90) hurtPlayer(12, e); killEnemy(e); continue; }
        }
        continue;
      }

      // 범선형: 거리 유지하며 측면을 맞춘다 (화면 밖이면 먼저 가시 영역으로 접근)
      var keep = e.kind === 'bomb' ? 380 : e.kind === 'barrage' ? 470 : e.kind === 'volley' ? 300 : 320;
      var inView = onScreen(e.x, e.y, 8);
      var radial = !inView ? 1 : d > keep + 40 ? 1 : d < keep - 60 ? -0.8 : 0;
      var strafe = Math.sin(S.elapsed * 0.5 + e.wander * 6) * 0.7;
      var mvAng = ang + (radial >= 0 ? 0 : Math.PI) * Math.abs(radial) * 0 + Math.PI * (radial < 0 ? 1 : 0);
      var vx = Math.cos(mvAng) * spd * Math.abs(radial) + Math.cos(ang + Math.PI / 2) * spd * strafe;
      var vy = Math.sin(mvAng) * spd * Math.abs(radial) + Math.sin(ang + Math.PI / 2) * spd * strafe;
      if (e.vx) { e.vx = lerp(e.vx, vx, dt * 3); e.vy = lerp(e.vy, vy, dt * 3); }
      else { e.vx = vx; e.vy = vy; }
      e.x += e.vx * dt; e.y += e.vy * dt;
      // 측면을 향해 선회
      e.angle = ang + (e.wander > 0 ? 1 : -1) * Math.PI / 2;

      e.cd -= dt;
      if (e.cd <= 0) {
        e.cd = (e.kind === 'barrage' ? 2.8 : e.kind === 'volley' ? 2.2 : e.kind === 'bomb' ? 2.4 : 1.9) * rand(.85, 1.2) / (1 + S.zone * 0.05);
        enemyFire(e, d);
      }
    }
  }

  function enemyFire(e, d) {
    // 화면 밖에서 날아오는 사격 차단: 가시 영역 안쪽 16px에 들어온 뒤에만 쏜다
    if (!onScreen(e.x, e.y, 16)) { S.blockedFire = (S.blockedFire || 0) + 1; return; }
    var p = S.player;
    var ang = Math.atan2(p.y - e.y, p.x - e.x);
    if (e.kind === 'bomb') {
      S.warns.push({ x: p.x + rand(-30, 30), y: p.y + rand(-30, 30), r: 46, t: 1.15, max: 1.15, k: 'enemy', dmg: 11 });
      return;
    }
    if (e.kind === 'barrage') {
      for (var i = 0; i < 3; i++) {
        var a = ang + rand(-0.5, 0.5);
        S.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, life: 3.4, dmg: 10, r: 6, k: 'shell', rot: 0 });
      }
      S.warns.push({ x: p.x, y: p.y, r: 52, t: 1.3, max: 1.3, k: 'enemy', dmg: 12 });
      return;
    }
    if (e.kind === 'volley') {
      for (var j = -1; j <= 1; j++) {
        var a2 = ang + j * 0.16;
        S.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a2) * 260, vy: Math.sin(a2) * 260, life: 2.4, dmg: 7, r: 5, k: 'shot', rot: 0 });
      }
      return;
    }
    // sloop: 현측 예고 사격
    var side = Math.random() < .5 ? 1 : -1;
    var sa = e.angle + side * Math.PI / 2;
    S.warns.push({ x: e.x + Math.cos(sa) * 120, y: e.y + Math.sin(sa) * 120, r: 40, t: 0.75, max: 0.75, k: 'enemy', dmg: 8, line: sa });
    S.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(sa) * 230, vy: Math.sin(sa) * 230, life: 2, dmg: 6, r: 5, k: 'shot', rot: 0 });
  }

  /* ---------------- 보스 ---------------- */
  var RAGE_TELL = {
    kraken: '촉수 4갈래 · 먹물 두 겹',
    volcano: '3줄 예고 → 9발 일제 · 화산탄 6발 · 용암 항적',
    ghost: '4연속 돌진 · 빙결 탄막 두 겹'
  };

  /* 격노: 선체 HP 50%에서 한 번. 포효·충격파·불티와 함께 공격이 거세진다 */
  function enterRage(b) {
    b.rage = true; b.rageT = 0;
    b.atk = Math.min(b.atk, 0.45);
    var c = (b.def && b.def.color) || '#ff6b57';
    for (var i = 0; i < 3; i++) S.fx.push({ x: b.x, y: b.y, life: .85 + i * .22, max: .85 + i * .22, r: 64 + i * 48, k: 'shock', c: i === 0 ? '#fff4d6' : c });
    for (var k = 0; k < 30; k++) {
      var a = rand(0, TAU), sp = rand(90, 330);
      S.fx.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(.5, 1.1), max: 1.1, r: rand(2, 5), c: k % 3 ? c : '#fff3c4', k: 'spark', big: k % 5 === 0 });
    }
    for (var j = 0; j < 10; j++) {
      var fa = rand(0, TAU), fr = rand(40, 150);
      S.fx.push({ x: b.x + Math.cos(fa) * fr, y: b.y + Math.sin(fa) * fr, life: 1.1, max: 1.1, r: rand(22, 34), k: 'fw', c: c, wait: rand(0, .2) });
    }
    addShake(5.5);
    A.rage();
    banner(b.def.name, '격노 — ' + (RAGE_TELL[b.kind] || '공격이 거세진다'));
    emit('bossrage', b);
  }

  /* 화산선 현측 일제: n발을 배 길이 방향으로 늘어놓아 부채꼴로 뿌린다 */
  function bossVolley(b, sa, n, speed, dmg) {
    for (var m = 0; m < n; m++) {
      var o = (m - (n - 1) / 2) * 26;
      var bx = b.x + Math.cos(b.angle) * o + Math.cos(sa) * 40;
      var by = b.y + Math.sin(b.angle) * o + Math.sin(sa) * 40;
      S.ebullets.push({ x: bx, y: by, vx: Math.cos(sa) * speed, vy: Math.sin(sa) * speed, life: 1.9, dmg: dmg, r: 7, k: 'lava', rot: 0 });
    }
  }

  function updateBoss(dt) {
    var b = S.boss;
    if (!b) return;
    if (b.dead) { b.sinkT -= dt; return; }
    var p = S.player;
    b.hitT = Math.max(0, b.hitT - dt);
    if (b.burn > 0) { b.burn -= dt; b.hp -= 6 * dt; if (b.hp <= 0) { killEnemy(b); return; } }
    if (!b.rage && b.hp <= b.maxHp * 0.5) enterRage(b);
    if (b.rage) {
      b.rageT += dt;
      b.emberT = (b.emberT || 0) - dt;
      if (b.emberT <= 0) {
        b.emberT = 0.09;
        var ea = rand(0, TAU), er = rand(b.r * 0.7, b.r * 1.4);
        S.fx.push({ x: b.x + Math.cos(ea) * er, y: b.y + Math.sin(ea) * er * .7, vx: Math.cos(ea) * rand(6, 26), vy: rand(-42, -14), life: rand(.5, 1.0), max: 1.0, r: rand(1.6, 3.2), c: (b.def && b.def.color) || '#ff7a4d', k: 'spark' });
      }
    }
    var rage = !!b.rage;
    var d = dist(b.x, b.y, p.x, p.y);
    var ang = Math.atan2(p.y - b.y, p.x - b.x);

    if (b.kind === 'kraken') {
      b.stateT += dt;
      var want = 250;
      var sp = b.def.spd * (rage ? 1.18 : 1) * (d > want + 30 ? 1.5 : d < want - 40 ? -0.6 : 0);
      b.x += Math.cos(ang) * sp * dt; b.y += Math.sin(ang) * sp * dt;
      b.angle = ang;
      b.atk -= dt;
      if (b.ink2 > 0) {
        b.ink2 -= dt;
        if (b.ink2 <= 0) {
          for (var i2 = 0; i2 < 12; i2++) {
            var a2 = i2 / 12 * TAU + 0.26;
            S.ebullets.push({ x: b.x, y: b.y, vx: Math.cos(a2) * 118, vy: Math.sin(a2) * 118, life: 3.8, dmg: 12, r: 11, k: 'ink', rot: 0 });
          }
          A.splash();
        }
      }
      if (b.atk <= 0) {
        b.atk = rage ? 2.0 : 3.0;
        b.atkI = (b.atkI + 1) % 3;
        if (b.atkI === 0) {
          // 촉수 내려찍기: 격노 시 4갈래
          var nT = rage ? 4 : 3;
          var mid = Math.floor((nT - 1) / 2);
          for (var i = 0; i < nT; i++) {
            var a = ang + Math.PI + (i - (nT - 1) / 2) * (rage ? 0.48 : 0.7);
            S.warns.push({ x: p.x + Math.cos(a) * (i === mid ? 0 : 95), y: p.y + Math.sin(a) * (i === mid ? 0 : 95), r: rage ? 58 : 54, t: rage ? 1.05 : 1.25, max: rage ? 1.05 : 1.25, k: 'tentacle', dmg: rage ? 22 : 20 });
          }
          A.warn();
        } else if (b.atkI === 1) {
          // 먹물 탄막: 격노 시 18발 + 반 박자 뒤 느린 큰 먹물 12발
          var nInk = rage ? 18 : 16;
          for (var j = 0; j < nInk; j++) {
            var aa = j / nInk * TAU + rand(-0.1, 0.1);
            S.ebullets.push({ x: b.x, y: b.y, vx: Math.cos(aa) * (rage ? 175 : 155), vy: Math.sin(aa) * (rage ? 175 : 155), life: 3.6, dmg: 11, r: 8, k: 'ink', rot: 0 });
          }
          if (rage) b.ink2 = 0.42;
          A.boss();
        } else {
          // 소환
          var nS = rage ? 3 : 2;
          for (var k = 0; k < nS; k++) {
            var a3 = rand(0, TAU);
            var e = spawnEnemy('sloop', b.x + Math.cos(a3) * 120, b.y + Math.sin(a3) * 120, false);
            e.spawnT = 0.9;
          }
        }
      }
    } else if (b.kind === 'volcano') {
      b.stateT += dt;
      b.angle = lerp(b.angle, b.angle + angDiff(b.angle, ang), Math.min(1, dt * (rage ? 1.5 : 1.2)));
      var sp2 = b.def.spd * (rage ? 1.15 : 1) * (d > 290 ? 1.3 : d < 220 ? -0.5 : 0);
      b.x += Math.cos(ang) * sp2 * dt; b.y += Math.sin(ang) * sp2 * dt;
      // 격노 2차 일제 (같은 현측에서 반 박자 뒤)
      if (b.volley2 > 0) {
        b.volley2 -= dt;
        if (b.volley2 <= 0) {
          bossVolley(b, b.volleyAng, 9, 360, 14);
          A.cannon(true); addShake(8);
        }
      }
      b.atk -= dt;
      if (b.atk <= 0) {
        b.atk = rage ? 1.85 : 2.7;
        b.atkI = (b.atkI + 1) % 3;
        if (b.atkI === 0) {
          // 현측 일제 사격 예고선 3줄 → 9발(격노) / 7발
          var sa = b.angle + (Math.random() < .5 ? 1 : -1) * Math.PI / 2;
          for (var q = -1; q <= 1; q++) {
            var oa = sa + q * 0.2;
            S.warns.push({ x: b.x + Math.cos(oa) * 220, y: b.y + Math.sin(oa) * 220, r: 120, t: rage ? 0.95 : 1.1, max: rage ? 0.95 : 1.1, k: 'beam', dmg: 18, ang: oa, len: 520 });
          }
          bossVolley(b, sa, rage ? 9 : 7, rage ? 360 : 330, rage ? 14 : 13);
          if (rage) { b.volleyAng = sa; b.volley2 = 0.38; }
          A.cannon(true); addShake(10);
        } else if (b.atkI === 1) {
          // 화산탄 비: 격노 시 6발
          var nM = rage ? 6 : 4;
          for (var n = 0; n < nM; n++) {
            S.warns.push({ x: p.x + rand(-180, 180), y: p.y + rand(-180, 180), r: 52, t: rage ? 1.35 : 1.5, max: rage ? 1.35 : 1.5, k: 'meteor', dmg: 17 });
          }
          A.warn();
        } else {
          // 돌진
          b.dashN = 1; b.state = 'charge'; b.stateT = 0; b.chargeAng = ang; b.magT = 0;
          A.warn();
        }
      }
      if (b.state === 'charge') {
        b.stateT += dt;
        if (b.stateT < 0.7) {
          // 예고선: 돌진 방향을 붉게 미리 긋는다
          if (!b.chargeWarn) { b.chargeWarn = 1; S.warns.push({ x: b.x + Math.cos(b.chargeAng) * 210, y: b.y + Math.sin(b.chargeAng) * 210, r: 44, t: 0.7, max: 0.7, k: 'beam', dmg: 0, ang: b.chargeAng, len: 460 }); }
        } else {
          b.x += Math.cos(b.chargeAng) * 330 * dt;
          b.y += Math.sin(b.chargeAng) * 330 * dt;
          if (d < b.r + p.r + 6) hurtPlayer(rage ? 26 : 22, b);
          if (rage) {
            b.magT -= dt;
            if (b.magT <= 0) { b.magT = 0.11; S.warns.push({ x: b.x, y: b.y, r: 30, t: 1.5, max: 1.5, k: 'magma', dmg: 7 }); }
          }
          if (b.stateT > 1.5) { b.state = 'idle'; b.chargeWarn = 0; }
        }
      }
    } else if (b.kind === 'ghost') {
      b.atk -= dt;
      if (b.frost2 > 0) {
        b.frost2 -= dt;
        if (b.frost2 <= 0) b.frost2 = 0;
      }
      if (b.frost2Was > 0 && b.frost2 <= 0) {
        b.frost2Was = 0;
        for (var rf = 0; rf < 16; rf++) {
          var af = rf / 16 * TAU + 0.12;
          S.ebullets.push({ x: b.x + Math.cos(af) * 30, y: b.y + Math.sin(af) * 30, vx: Math.cos(af) * 205, vy: Math.sin(af) * 205, life: 3, dmg: 10, r: 7, k: 'frost', rot: 0, slow: true });
        }
        A.boss();
      }
      if (b.state === 'wind') {
        b.stateT += dt;
        if (b.dashN <= 0) b.dashN = rage ? 4 : 3;
        // 예고선은 조준하면서 플레이어를 따라온다
        b.angle = lerp(b.angle, b.angle + angDiff(b.angle, ang), Math.min(1, dt * (rage ? 5 : 4)));
        var w = b.dashWarn;
        if (w) {
          w.t = Math.max(0.05, 0.7 - b.stateT);
          var aim = Math.atan2(p.y - b.y, p.x - b.x);
          w.x = b.x + Math.cos(aim) * Math.min(240, Math.max(90, dist(b.x, b.y, p.x, p.y)));
          w.y = b.y + Math.sin(aim) * Math.min(240, Math.max(90, dist(b.x, b.y, p.x, p.y)));
        }
        if (b.stateT >= 0.7) {
          b.state = 'dash'; b.stateT = 0;
          b.dashAng = Math.atan2(p.y - b.y, p.x - b.x);
          if (b.dashWarn) { b.dashWarn.dead = true; b.dashWarn = null; }
          A.warn();
        }
      } else if (b.state === 'dash') {
        b.stateT += dt;
        b.x += Math.cos(b.dashAng) * (rage ? 520 : 470) * dt;
        b.y += Math.sin(b.dashAng) * (rage ? 520 : 470) * dt;
        // 유령 잔상
        if ((b.trailT = (b.trailT || 0) + dt) > 0.05) {
          b.trailT = 0;
          S.fx.push({ x: b.x, y: b.y, life: .32, max: .32, r: b.w * 0.16, k: 'smoke', c: '#7bffd8' });
        }
        if (dist(b.x, b.y, p.x, p.y) < b.r + p.r + 4) hurtPlayer(rage ? 19 : 16, b);
        if (b.stateT > 0.36) {
          b.dashN--;
          b.stateT = 0;
          if (b.dashN > 0) {
            // 다음 돌진 예고: 3(격노 4)연속 리듬이 읽히게 매번 새 예고선
            b.state = 'wind';
            b.dashWarn = { x: p.x, y: p.y, r: 70, t: 0.7, max: 0.7, k: 'dashline', dmg: 0, ax: b.x, ay: b.y };
            S.warns.push(b.dashWarn);
            A.warn();
          } else b.state = 'idle';
        }
      } else {
        var sp3 = b.def.spd * (rage ? 1.15 : 1) * (d > 320 ? 1.2 : 0.2);
        b.x += Math.cos(ang) * sp3 * dt; b.y += Math.sin(ang) * sp3 * dt;
        b.angle = lerp(b.angle, b.angle + angDiff(b.angle, ang), dt * (rage ? 1.4 : 1));
        if (b.atk <= 0) {
          b.atk = rage ? 2.2 : 3.1;
          b.atkI = (b.atkI + 1) % 2;
          if (b.atkI === 0) {
            b.state = 'wind'; b.stateT = 0; b.dashN = rage ? 4 : 3; b.dashAng = ang;
            b.dashWarn = { x: p.x, y: p.y, r: 70, t: 0.7, max: 0.7, k: 'dashline', dmg: 0, ax: b.x, ay: b.y };
            S.warns.push(b.dashWarn);
            A.warn();
          } else {
            // 빙결 포격 링: 격노 시 12발 + 0.3초 뒤 16발 두 겹
            for (var r2 = 0; r2 < (rage ? 12 : 12); r2++) {
              var aa2 = r2 / 12 * TAU + (rage ? 0.15 : 0);
              S.ebullets.push({ x: b.x + Math.cos(aa2) * 30, y: b.y + Math.sin(aa2) * 30, vx: Math.cos(aa2) * 190, vy: Math.sin(aa2) * 190, life: 3, dmg: 10, r: 7, k: 'frost', rot: 0, slow: true });
            }
            if (rage) { b.frost2 = 0.3; b.frost2Was = 1; }
            A.boss();
          }
        }
      }
    }
  }

  /* ---------------- 예고 공격 ---------------- */
  function updateWarns(dt) {
    var p = S.player;
    for (var i = S.warns.length - 1; i >= 0; i--) {
      var w = S.warns[i];
      if (w.permanent) {
        w.t -= dt;
        w.tick -= dt;
        if (w.tick <= 0) {
          w.tick = 0.5;
          var cand = S.enemies.concat(S.boss ? [S.boss] : []);
          for (var j = 0; j < cand.length; j++) {
            var e = cand[j];
            if (!e || e.dead) continue;
            if (dist(w.x, w.y, e.x, e.y) < w.r) hurtEnemy(e, w.dmg, { burn: true, nocrit: true });
          }
        }
        if (w.t <= 0) S.warns.splice(i, 1);
        continue;
      }
      w.t -= dt;
      if (w.t <= 0) {
        // 폭발
        if (w.k === 'dashline') {
          S.warns.splice(i, 1); continue;
        }
        if (w.k === 'beam') {
          // 직선 판정
          if (w.dmg > 0 && p && pointInBeam(w, p.x, p.y, 26)) hurtPlayer(w.dmg, null);
          for (var k = 0; k < 8; k++) {
            var dd = k * 70;
            S.fx.push({ x: w.x + Math.cos(w.ang) * (dd - 200), y: w.y + Math.sin(w.ang) * (dd - 200), vx: 0, vy: 0, life: .3, max: .3, r: 12, c: '#ffb066', k: 'spark' });
          }
          boom(w.x, w.y, 40, true);
          S.warns.splice(i, 1); continue;
        }
        var r = w.r;
        if (p && dist(w.x, w.y, p.x, p.y) < r + p.r * 0.7) {
          if (w.k !== 'magma') hurtPlayer(w.dmg || 12, null);
        }
        if (w.k === 'magma') {
          S.warns.splice(i, 1); continue;
        }
        if (w.pull) {
          var lst = S.enemies.concat(S.boss ? [S.boss] : []);
          for (var t2 = 0; t2 < lst.length; t2++) {
            var e2 = lst[t2];
            if (!e2 || e2.dead) continue;
            var d2 = dist(w.x, w.y, e2.x, e2.y);
            if (d2 < 190) {
              var a2 = Math.atan2(w.y - e2.y, w.x - e2.x);
              e2.x += Math.cos(a2) * Math.min(d2, 60);
              e2.y += Math.sin(a2) * Math.min(d2, 60);
            }
            if (d2 < r + e2.r) hurtEnemy(e2, w.dmg, {});
          }
        } else if (w.k !== 'enemy' && w.k !== 'tentacle' && w.k !== 'meteor') {
          var lst2 = S.enemies.concat(S.boss ? [S.boss] : []);
          for (var t3 = 0; t3 < lst2.length; t3++) {
            var e3 = lst2[t3];
            if (!e3 || e3.dead) continue;
            if (dist(w.x, w.y, e3.x, e3.y) < r + e3.r) hurtEnemy(e3, w.dmg, {});
          }
        }
        boom(w.x, w.y, r * 0.8, w.k === 'meteor' || w.k === 'beam');
        A.boom(); if (w.k === 'beam' || w.k === 'meteor') addShake(2.0);
        S.warns.splice(i, 1);
      }
    }
  }

  function pointInBeam(w, x, y, half) {
    var dx = x - w.x, dy = y - w.y;
    var along = dx * Math.cos(w.ang) + dy * Math.sin(w.ang);
    if (along < -260 || along > 260) return false;
    var perp = Math.abs(-dx * Math.sin(w.ang) + dy * Math.cos(w.ang));
    return perp < half;
  }

  /* ---------------- 탄 ---------------- */
  function updateBullets(dt) {
    for (var i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      b.life -= dt;
      if (b.homing && b.target && !b.target.dead) {
        var want = Math.atan2(b.target.y - b.y, b.target.x - b.x);
        var cur = Math.atan2(b.vy, b.vx);
        var na = cur + clamp(angDiff(cur, want), -b.homing * 8 * dt, b.homing * 8 * dt);
        var sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
      if (b.trail) { b.trail.push([b.x, b.y]); if (b.trail.length > 6) b.trail.shift(); }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0) { S.bullets.splice(i, 1); continue; }
      var cand = S.enemies.concat(S.boss ? [S.boss] : []);
      var hit = false;
      for (var j = 0; j < cand.length; j++) {
        var e = cand[j];
        if (!e || e.dead || e.spawnT > 0) continue;
        if (b.hitSet && b.hitSet.indexOf(e) >= 0) continue;
        if (dist(b.x, b.y, e.x, e.y) < b.r + e.r) {
          hurtEnemy(e, b.dmg, { burn: b.k === 'hellfire', wep: b.k });
          if (b.k === 'hellfire') boom(b.x, b.y, 46, true);
          // 잭의 특성: 현측 포탄은 작게 터진다 (진화 포탄은 범위 +10%) — 주변 적에게 파편 피해
          if (S.stats && S.stats.portSplash && (b.k === 'ball' || b.k === 'hellfire')) {
            splashHit(b.x, b.y, (b.k === 'hellfire' ? 62 : 42) * 1.1, b.dmg * 0.35, e);
          }
          // 도탄 포탄: 한 번 튕겨 가장 가까운 다른 적에게 60% 피해
          if (S.relics.ricochet && !b.bounced && b.k !== 'harpoon' && b.k !== 'flame') {
            var rb = null, rd = 320;
            for (var rq = 0; rq < cand.length; rq++) {
              var re = cand[rq];
              if (!re || re.dead || re === e || re.spawnT > 0) continue;
              var rdd = dist(b.x, b.y, re.x, re.y);
              if (rdd < rd) { rd = rdd; rb = re; }
            }
            if (rb) {
              b.bounced = 1;
              S.bounceN = (S.bounceN || 0) + 1;
              b.dmg *= 0.6;
              // 방금 맞힌 적은 다시 맞지 않게 기록을 유지한다
              b.hitSet = b.hitSet || [];
              if (b.hitSet.indexOf(e) < 0) b.hitSet.push(e);
              var rba = Math.atan2(rb.y - b.y, rb.x - b.x);
              var rsp = Math.max(360, Math.sqrt(b.vx * b.vx + b.vy * b.vy) * 0.9);
              b.vx = Math.cos(rba) * rsp; b.vy = Math.sin(rba) * rsp;
              b.life = Math.max(b.life, 0.5);
              S.fx.push({ x: b.x, y: b.y, life: .2, max: .2, k: 'img', spr: 'fx_hit', r: 16, blend: true });
              continue;
            }
          }
          if (b.k === 'harpoon') {
            // 연쇄 번개
            var chain = b.chain || 2;
            var from = e;
            var seen = [e];
            for (var c = 0; c < chain; c++) {
              var best = null, bd = 200;
              for (var q = 0; q < cand.length; q++) {
                var e2 = cand[q];
                if (!e2 || e2.dead || seen.indexOf(e2) >= 0) continue;
                var d2 = dist(from.x, from.y, e2.x, e2.y);
                if (d2 < bd) { bd = d2; best = e2; }
              }
              if (!best) break;
              S.fx.push({ x: from.x, y: from.y, x2: best.x, y2: best.y, life: .18, max: .18, k: 'bolt', c: '#b9a6ff' });
              hurtEnemy(best, b.dmg * 0.55, { nocrit: true, slow: true });
              seen.push(best); from = best;
            }
            A.warn();
          }
          if (b.k === 'gatling') boom(b.x, b.y, 12, false);
          b.hits++;
          b.hitSet = b.hitSet || []; b.hitSet.push(e);
          if (b.pierce && b.hits <= b.pierce) continue;
          hit = true; break;
        }
      }
      if (hit) {
        S.fx.push({ x: b.x, y: b.y, life: .25, max: .25, r: b.r * 2.4, k: 'spark', c: '#fff3c4' });
        S.bullets.splice(i, 1);
        continue;
      }
      // 기뢰·화약통: 포탄이 건드리면 큰 폭발 (플레이어는 안전)
      var mineHit = false;
      for (var mi = 0; mi < S.mines.length; mi++) {
        var mm = S.mines[mi];
        if (!mm || mm.dead || mm.armT > 0) continue;
        if (dist(b.x, b.y, mm.x, mm.y) < b.r + mm.r) { explodeMine(mm, 'shot'); mineHit = true; break; }
      }
      if (mineHit) { S.bullets.splice(i, 1); continue; }
      // 바위에 막힘
      for (var ri = 0; ri < S.rocks.length; ri++) {
        var rk = S.rocks[ri];
        if (dist(b.x, b.y, rk.x, rk.y) < rk.r * 0.6) { hit = true; break; }
      }
      if (hit) { S.fx.push({ x: b.x, y: b.y, life: .3, max: .3, r: 8, k: 'spark', c: '#cfe9f7' }); S.bullets.splice(i, 1); }
    }
  }

  function updateEBullets(dt) {
    var p = S.player;
    for (var i = S.ebullets.length - 1; i >= 0; i--) {
      var b = S.ebullets[i];
      b.life -= dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0) { S.ebullets.splice(i, 1); continue; }
      if (p && dist(b.x, b.y, p.x, p.y) < b.r + p.r * 0.72) {
        if (p.ramT > 0 || p.invuln > 0) continue;
        hurtPlayer(b.dmg, null);
        boom(b.x, b.y, 18, b.k === 'lava');
        S.ebullets.splice(i, 1);
      }
    }
  }

  function updatePickups(dt) {
    var p = S.player;
    var mag = (S.stats ? S.stats.magnet : 90) * (p.magT > 0 ? 1.9 : 1);
    for (var i = S.pickups.length - 1; i >= 0; i--) {
      var k = S.pickups[i];
      k.life -= dt;
      k.t += dt;
      if (k.k === 'drift') {
        k.x += (k.vx || 0) * dt; k.y += (k.vy || 0) * dt;
        if (dist(k.x, k.y, p.x, p.y) < p.r + 26) { takeDrift(k); S.pickups.splice(i, 1); continue; }
        if (k.life <= 0) S.pickups.splice(i, 1);
        continue;
      }
      var d = dist(k.x, k.y, p.x, p.y);
      if (k.k === 'chest' && d < p.r + 24) {
        S.gold += k.v;
        gainXp(k.xp);
        boom(k.x, k.y, 30, false);
        A.coin(); A.coin();
        floatText(k.x, k.y, '+' + k.v + ' 금화', '#ffd166');
        S.pickups.splice(i, 1);
        if (!k.noRelic) openRelic();
        continue;
      }
      if (d < mag || k.t > 3.2) {
        var a = Math.atan2(p.y - k.y, p.x - k.x);
        var pull = k.t > 3.2 ? Math.min(190, 90 + k.t * 12) : 260 + (mag - d) * 3;
        k.vx = lerp(k.vx || 0, Math.cos(a) * pull, dt * 6);
        k.vy = lerp(k.vy || 0, Math.sin(a) * pull, dt * 6);
        k.pull = true;
        k.trail = k.trail || [];
        k.trail.push([k.x, k.y]);
        if (k.trail.length > 7) k.trail.shift();
      } else { k.pull = false; if (k.trail) k.trail.shift();
        k.vx *= (1 - dt * 1.4); k.vy *= (1 - dt * 1.4);
      }
      k.x += (k.vx || 0) * dt; k.y += (k.vy || 0) * dt;
      if (d < p.r + 12) {
        if (k.k === 'heal') {
          p.hp = Math.min(p.maxHp, p.hp + 26);
          floatText(k.x, k.y, '+26 수리', '#8ef0b0');
          A.coin();
          S.pickups.splice(i, 1);
          continue;
        }
        S.gold += k.v;
        gainXp(k.xp || 1);
        A.coin();
        S.pickups.splice(i, 1);
        continue;
      }
      if (k.life <= 0) S.pickups.splice(i, 1);
    }
  }

  function stepFx(dt) {
    // 연출 파티클이 폭주해도 프레임이 무너지지 않게 상한을 둔다 (오래된 것부터 버린다)
    if (S.fx.length > 320) S.fx.splice(0, S.fx.length - 320);
    for (var i = S.fx.length - 1; i >= 0; i--) {
      var f = S.fx[i];
      if (f.wait > 0) { f.wait -= dt; continue; }
      f.life -= dt;
      if (f.life <= 0) { S.fx.splice(i, 1); continue; }
      if (f.vx) f.x += f.vx * dt;
      if (f.vy) f.y += f.vy * dt;
      if (f.vx) { f.vx *= (1 - dt * 1.6); f.vy *= (1 - dt * 1.6); }
    }
  }

  /* ---------------- 항해 저장/이어하기 ---------------- */
  function saveRun() {
    if (!S || !S.player || S.screen === 'result' || S.screen === 'title') return;
    try {
      localStorage.setItem(D.RUN_KEY, JSON.stringify({
        v: D.VERSION, mode: S.mode, captain: S.captain, zone: S.zone, zoneT: Math.max(1, S.zoneT),
        level: S.level, xp: S.xp, gold: S.gold, kills: S.kills, runTime: S.runTime,
        hp: Math.round(S.player.hp), maxHp: S.player.maxHp, wep: S.wep, pas: S.pas, evo: S.evo, endless: S.endless,
        relics: S.relics, mineKills: S.mineKills || 0,
        zoneLen: S.zoneMax, phase: S.phase === 'boss' ? 'sail' : S.phase, dailyKey: S.dailyKey, mods: S.mods
      }));
    } catch (e) { }
  }
  function hasRun() {
    try { var raw = localStorage.getItem(D.RUN_KEY); if (!raw) return null; var o = JSON.parse(raw); return o && o.v ? o : null; } catch (e) { return null; }
  }
  function clearRun() { try { localStorage.removeItem(D.RUN_KEY); } catch (e) { } }
  function resumeRun() {
    var o = hasRun();
    if (!o) return false;
    startRun(o.mode || 'campaign', o.captain || 'jack', o.dailyKey, true);
    if (o.mods) S.mods = o.mods;
    S.zone = o.zone || 0;
    S.level = Math.max(1, o.level || 1);
    S.wep = o.wep || { broadside: 1 };
    S.pas = o.pas || {};
    S.evo = o.evo || {};
    S.relics = o.relics || {};
    S.mineKills = o.mineKills || 0;
    S.gold = o.gold || 0;
    S.kills = o.kills || 0;
    S.runTime = o.runTime || 0;
    S.endless = !!o.endless;
    initZone(S.zone);
    S.zoneT = Math.min(S.zoneMax, Math.max(1, o.zoneT || S.zoneMax * 0.6));
    recalc();
    S.player.hp = Math.min(S.player.maxHp, o.hp || S.player.maxHp);
    S.hintT = 0;
    spawnEscorts();
    emit('state');
    toast('이어서 항해 — ' + (S.zone % 3 + 1) + '해역', 'good', 2.4);
    return true;
  }

  /* ---------------- 메타(조선소) ---------------- */
  function buyYard(id) {
    var u = null;
    for (var i = 0; i < D.YARD.length; i++) if (D.YARD[i].id === id) u = D.YARD[i];
    if (!u) return false;
    var lv = yardLv(id);
    if (lv >= u.max) return false;
    var cost = D.yardCost(u);
    if (meta.gold < cost) return false;
    meta.gold -= cost;
    meta.up[id] = lv + 1;
    meta.stat.yards = (meta.stat.yards || 0) + 1;
    D.saveMeta();
    checkAch();
    emit('yard');
    return true;
  }
  function buyCaptain(id) {
    var cost = D.capCost(id);
    if (!cost) return false;
    if (meta.gold < cost) return false;
    meta.gold -= cost;
    meta.caps[id] = 1;
    D.saveMeta();
    checkAch();
    emit('yard');
    return true;
  }

  function qaState() {
    var p = S.player || {};
    return {
      screen: S.screen, phase: S.phase, zone: S.zone, zoneT: Math.round(S.zoneT), level: S.level,
      xp: Math.round(S.xp), xpNeed: S.xpNeed, gold: S.gold, kills: S.kills,
      hp: Math.round(p.hp || 0), maxHp: p.maxHp || 0,
      enemies: S.enemies.length, bullets: S.bullets.length, ebullets: S.ebullets.length,
      pickups: S.pickups.length, fx: S.fx.length, warns: S.warns.length,
      boss: S.boss && !S.boss.dead ? { name: S.boss.def.name, hp: Math.round(S.boss.hp), maxHp: Math.round(S.boss.maxHp), rage: !!S.boss.rage, state: S.boss.state, warnKinds: S.warns.map(function (w) { return w.k; }) } : null,
      landmarks: S.landmarks.map(function (l) { return l.kind; }), landmarkPos: S.landmarks.map(function (l) { return [Math.round(l.x), Math.round(l.y)]; }),
      wep: JSON.parse(JSON.stringify(S.wep)), pas: JSON.parse(JSON.stringify(S.pas)), evo: JSON.parse(JSON.stringify(S.evo)),
      relics: Object.keys(S.relics || {}), relicCards: (S.relicCards || []).slice(),
      cur: +(S.player && S.player.cur || 0).toFixed(2), currents: S.currents.length, mines: S.mines.length,
      curOn: !!(S.player && S.player.cur > 0), hitstop: +(S.hitstop || 0).toFixed(3), mineKills: S.mineKills || 0,
      curSpeed: +speedMul().toFixed(3), curRate: +rateMul().toFixed(3), raidN: S.raidN || 0,
      bounces: S.bounceN || 0,
      drifts: S.pickups.filter(function (k) { return k.k === 'drift'; }).length, zoneMax: S.zoneMax,
      gear: { ports: broadsidePorts(S.wep.broadside), ram: S.pas.ramplate || 0, sail: S.pas.sail || 0 },
      mods: S.mods ? Object.keys(S.mods).filter(function (k) { return S.mods[k]; }) : [], dailyKey: S.dailyKey || '',
      ship: S.ship ? S.ship.id : null, shipName: S.ship ? S.ship.name : '', playerX: Math.round(p.x || 0), playerY: Math.round(p.y || 0),
      angle: p.angle || 0, speed: Math.round(p.speed || 0), ramCd: p.ramCd || 0,
      shake: +(S.cam.shake || 0).toFixed(3), ports: broadsidePorts(S.wep.broadside), offFire: S.blockedFire || 0,
      cards: S.cardSet.map(function (c) { return c.t + ':' + c.id; })
    };
  }

  return {
    S: null, on: on, newState: newState, startRun: startRun, update: update, setInput: setInput,
    pressRam: pressRam, chooseCard: chooseCard, reroll: reroll, buyYard: buyYard, buyCaptain: buyCaptain,
    recalc: recalc, gainXp: gainXp, spawnEnemy: spawnEnemy, spawnBoss: spawnBoss, initZone: initZone,
    hurtEnemy: hurtEnemy, killEnemy: killEnemy, hurtPlayer: hurtPlayer, sink: sink, openLevel: openLevel,
    qaState: qaState, banner: banner, toast: toast, coach: coach, addShake: addShake, boom: boom,
    broadsidePorts: broadsidePorts, onScreen: onScreen, viewBounds: viewBounds, cardSummary: cardSummary, effectText: effectText,
    nearestEnemy: nearestEnemy, spawnEscorts: spawnEscorts, markCodex: markCodex, checkAch: checkAch,
    achValue: achValue, codexCount: codexCount, recordRun: recordRun,
    saveRun: saveRun, hasRun: hasRun, clearRun: clearRun, resumeRun: resumeRun,
    openRelic: openRelic, chooseRelic: chooseRelic, relicChoices: relicChoices,
    spawnCurrent: spawnCurrent, spawnMine: spawnMine, spawnDrift: spawnDrift, explodeMine: explodeMine,
    hitStop: hitStop, rateMul: rateMul, speedMul: speedMul, raidEvent: raidEvent,
    takeDrift: takeDrift, ramShockwave: ramShockwave, splashHit: splashHit, chainBolt: chainBolt,
    get state() { return S; },
    set state(v) { S = v; }, get meta() { return meta; }, set meta(v) { meta = v; }
  };
})();
