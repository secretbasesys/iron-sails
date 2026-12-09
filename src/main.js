/* ===================================================================
   IRON SAILS — main.js
   부트 · 루프(예외 격리) · QA 훅
   =================================================================== */
'use strict';

(function () {
  var last = 0;

  function boot() {
    D.loadMeta();
    G.meta = D.M;
    R.init();
    SP.load(function () { try { UI.syncTitle(); } catch (e) { } });
    UI.init();
    requestAnimationFrame(loop);
  }

  function loop(ts) {
    if (!last) last = ts;
    var dt = (ts - last) / 1000;
    last = ts;
    if (dt > 0.1) dt = 0.1;
    if (dt < 0) dt = 0;
    try { G.update(dt); } catch (e) {
      if (!window.__isUpdErr) { window.__isUpdErr = e; console.error('IS update error', e); }
    }
    try { UI.tick(dt); } catch (e) {
      if (!window.__isUiErr) { window.__isUiErr = e; console.error('IS ui error', e); }
    }
    try { R.frame(ts); } catch (e) {
      if (!window.__isErr) { window.__isErr = e; console.error('IS render error', e); }
      try { R.reset(); } catch (e2) { }
    }
    requestAnimationFrame(loop);
  }

  function botInput(S) {
    var p = S.player;
    var best = null, bd = 1e9;
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i]; if (e.dead) continue;
      var d = D.dist(p.x, p.y, e.x, e.y);
      if (d < bd) { bd = d; best = { x: e.x, y: e.y, e: e }; }
    }
    if (S.boss && !S.boss.dead) {
      var db = D.dist(p.x, p.y, S.boss.x, S.boss.y);
      if (db < bd || !best) { bd = db; best = { x: S.boss.x, y: S.boss.y, e: S.boss }; }
    }
    var want = null;
    if (best) {
      var ang = Math.atan2(best.y - p.y, best.x - p.x);
      // 거리 유지 + 현측을 맞추는 선회
      if (bd > 330) want = ang;
      else if (bd < 150) want = ang + Math.PI;
      else want = ang - Math.PI / 2;
      if (p.ramCd <= 0 && bd < p.r + best.e.r + 26) G.pressRam();
    } else {
      want = p.angle + 0.2;
    }
    // 예고 회피
    for (var w = 0; w < S.warns.length; w++) {
      var wn = S.warns[w];
      if (!wn || wn.k === 'magma') continue;
      if (wn.t > 0.42) continue;
      if (D.dist(wn.x, wn.y, p.x, p.y) < (wn.r || 40) + 30) {
        want = Math.atan2(p.y - wn.y, p.x - wn.x);
        break;
      }
    }
    G.setInput(Math.cos(want), Math.sin(want), true);
  }
  function pickRelic(S) {
    var pref = ['steelram', 'goldbullet', 'flametrail', 'ricochet', 'kegmaster', 'boltchain', 'ghostcrew', 'windward'];
    var cards = S.relicCards || [];
    for (var i = 0; i < pref.length; i++) {
      var idx = cards.indexOf(pref[i]);
      if (idx >= 0) return idx;
    }
    return 0;
  }
  function pickBest(S) {
    var cards = S.cardSet, best = 0, bs = -1;
    cards.forEach(function (c, i) {
      var sc = 1;
      if (c.t === 'evo') sc = 100;
      else if (c.t === 'wep') sc = (S.wep[c.id] ? 12 : 8) + (5 - (S.wep[c.id] || 0));
      else if (c.t === 'pas') {
        sc = 7 + (5 - (S.pas[c.id] || 0));
        Object.keys(S.wep).forEach(function (id) {
          var w = D.WEAPONS[id];
          if (w && S.wep[id] >= w.max && !S.evo[id] && w.evoPassive === c.id && (S.pas[c.id] || 0) >= 1) sc += 40;
        });
      }
      else if (c.t === 'heal') sc = (S.player.hp < S.player.maxHp * 0.5) ? 40 : 2;
      if (sc > bs) { bs = sc; best = i; }
    });
    return best;
  }

  window.IS = {
    version: function () { return D.VERSION; },
    state: function () { return G.state ? G.qaState() : null; },
    get S() { return G.state; },
    get D() { return D; },
    get SP() { return SP; }
  };

  if (location.hash.indexOf('qa') >= 0) {
    window.IS.debug = {
      start: function (mode, cap) { G.startRun(mode || 'campaign', cap || 'jack'); UI.showScreen('play'); UI.syncHud(true); return G.qaState(); },
      state: function () { return G.qaState(); },
      wep: function (id, lv) { G.state.wep[id] = lv == null ? 5 : lv; G.recalc(); UI.syncHud(true); return G.qaState(); },
      pas: function (id, lv) { G.state.pas[id] = lv == null ? 5 : lv; G.recalc(); UI.syncHud(true); return G.qaState(); },
      evolve: function (id) { G.state.evo[id] = 1; G.state.wep[id] = 5; G.recalc(); UI.syncHud(true); return G.qaState(); },
      level: function (n) { G.state.level = n || G.state.level + 1; G.recalc(); UI.syncHud(true); return G.qaState(); },
      xp: function (n) { G.gainXp(n || 50); return G.qaState(); },
      openLevel: function () { G.openLevel(); return G.qaState(); },
      choose: function (i) { G.chooseCard(i); return G.qaState(); },
      cards: function () { return G.state.cardSet.map(function (c) { return c.t + ':' + c.id; }); },
      spawn: function (type, dist) {
        var p = G.state.player, a = Math.random() * Math.PI * 2, d = dist || 260;
        var e = G.spawnEnemy(type || 'sloop', p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, false);
        e.spawnT = 0.01; return G.qaState();
      },
      spawnAt: function (type, x, y) {
        var e = G.spawnEnemy(type || 'sloop', x, y, false); e.spawnT = 0.01; return G.qaState();
      },
      spawnRef: function (type, x, y, elite) {
        var e = G.spawnEnemy(type || 'sloop', x, y, !!elite); e.spawnT = 0; return e;
      },
      boss: function (zone) {
        if (zone != null) { G.state.zone = zone; G.state.zoneDef = D.ZONES[zone % 3]; }
        G.state.zoneT = 0; G.state.phase = 'sail';
        G.spawnBoss(); return G.qaState();
      },
      setZone: function (z) { G.initZone(z); return G.qaState(); },
      rage: function () { var b = G.state.boss; if (!b) return null; b.hp = Math.min(b.hp, b.maxHp * 0.5); G.update(1 / 60); return G.qaState(); },
      step: function (n) { for (var i = 0; i < (n || 1); i++) G.update(1 / 60); return G.qaState(); },
      time: function (t) { G.state.zoneT = t == null ? 0.1 : t; return G.qaState(); },
      god: function () { var p = G.state.player; p.maxHp = 9999; p.hp = 9999; return G.qaState(); },
      hit: function (n) { G.hurtPlayer(n == null ? 10 : n); return G.qaState(); },
      gold: function (n) { G.state.gold += (n || 100); UI.syncHud(true); return G.qaState(); },
      killAll: function () { G.state.enemies.slice().forEach(function (e) { G.killEnemy(e); }); return G.qaState(); },
      ram: function () { G.pressRam(); return G.qaState(); },
      sink: function () { G.sink(); return G.qaState(); },
      save: function () { G.saveRun(); return !!G.hasRun(); },
      resume: function () { var r = G.resumeRun(); UI.showScreen('play'); UI.syncHud(true); return r; },
      frameCheck: function () {
        R.render();
        var c = document.getElementById('game').getContext('2d');
        var m = c.getTransform();
        return { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f, alpha: c.globalAlpha, gco: c.globalCompositeOperation,
          finite: !!(G.state && isFinite(G.state.player.x) && isFinite(G.state.player.y) && isFinite(G.state.player.angle)) };
      },
      input: function (dx, dy) { G.setInput(dx, dy, !!(dx || dy)); },
      relics: function (ids) {
        ids = ids || Object.keys(D.RELICS);
        ids.forEach(function (id) { G.state.relics[id] = 1; });
        G.recalc(); UI.syncHud(true); return G.qaState();
      },
      relicClear: function () { G.state.relics = {}; G.recalc(); UI.syncHud(true); return G.qaState(); },
      openRelic: function () { G.openRelic(); return G.qaState(); },
      relicCards: function () { return (G.state.relicCards || []).slice(); },
      chooseRelic: function (i) { G.chooseRelic(i || 0); return G.qaState(); },
      spawnMine: function (x, y) { var m = G.spawnMine(x, y); return m ? { x: Math.round(m.x), y: Math.round(m.y), r: m.r, kind: m.kind } : null; },
      mineAt: function (i) { var m = G.state.mines[i]; return m ? { x: Math.round(m.x), y: Math.round(m.y), r: m.r } : null; },
      mineBoom: function (i) { var m = G.state.mines[i]; if (!m) return null; G.explodeMine(m, 'qa'); return G.qaState(); },
      spawnCurrent: function (x, y, ang) { G.spawnCurrent(x, y, ang); return G.state.currents.length; },
      spawnDrift: function (x, y, v) { G.spawnDrift(x, y, v); return G.state.pickups.filter(function (k) { return k.k === 'drift'; }).length; },
      raid: function () { G.raidEvent(); return G.qaState(); },
      hitstop: function () { return +(G.state.hitstop || 0).toFixed(3); },
      shake: function () { return +(G.state.cam.shake || 0).toFixed(3); },
      fxCount: function (spr) { return G.state.fx.filter(function (f) { return f.k === 'img' && f.spr === spr; }).length; },
      gear: function () {
        var S = G.state, p = S.player;
        return { relicRow: document.getElementById('relicRow').children.length,
          curChip: !document.getElementById('curChip').classList.contains('hidden'),
          ports: G.broadsidePorts(S.wep.broadside), ram: S.pas.ramplate || 0, sail: S.pas.sail || 0 };
      },
      pos: function () { var p = G.state.player; return { x: p.x, y: p.y, angle: p.angle, speed: p.speed }; },
      move: function (x, y) { var p = G.state.player; p.x = x; p.y = y; G.state.cam.x = x; G.state.cam.y = y; return G.qaState(); },
      enemyList: function () {
        var p = G.state.player;
        return G.state.enemies.filter(function (e) { return !e.dead; }).slice(0, 10).map(function (e) {
          return { x: Math.round(e.x), y: Math.round(e.y), d: Math.round(D.dist(p.x, p.y, e.x, e.y)), type: e.type, hp: Math.round(e.hp) };
        });
      },
      autoplay: function (sec, cap, mode, upLevel) {
        G.startRun(mode || 'campaign', cap || 'jack');
        var S = G.state, dt = 1 / 60, steps = Math.min(200000, Math.round(sec / dt));
        if (upLevel) {
          Object.keys(D.YARD).forEach(function (id) { D.M.up[id] = upLevel; });
          G.startRun(mode || 'campaign', cap || 'jack');
          S = G.state;
        }
        var t = 0, picks = 0;
        for (var i = 0; i < steps; i++) {
          if (S.screen === 'level') { G.chooseCard(pickBest(S)); picks++; continue; }
          if (S.screen === 'relic') { G.chooseRelic(pickRelic(S)); picks++; continue; }
          if (S.screen !== 'play') break;
          botInput(S);
          try { G.update(dt); } catch (e) { return { err: String(e && e.stack || e) }; }
          t += dt;
        }
        return { screen: S.screen, zone: S.zone, zoneT: Math.round(S.zoneT), level: S.level, kills: S.kills, gold: S.gold,
          hp: Math.round(S.player.hp), maxHp: S.player.maxHp, time: Math.round(t), picks: picks,
          wep: JSON.parse(JSON.stringify(S.wep)), pas: JSON.parse(JSON.stringify(S.pas)), evo: JSON.parse(JSON.stringify(S.evo)),
          boss: S.boss ? Math.min(100, Math.round(S.boss.hp / S.boss.maxHp * 100)) : null,
          bossLog: S.bossLog || [], lastBoss: S.lastBossTime || 0 };
      },
      setPlayer: function (x, y, a) { var p = G.state.player; p.x = x; p.y = y; if (a != null) p.angle = a; return G.qaState(); },
      meta: function (g) { if (g != null) { D.M.gold = g; } D.saveMeta(); return { gold: D.M.gold, up: D.M.up, endless: D.M.endless, caps: D.M.caps }; },
      daily: function (cap) { G.startRun('daily', cap || 'jack', D.todayKey()); UI.showScreen('play'); UI.syncHud(true); return G.qaState(); },
      dailyMods: function (key) { return D.dailyModsFor(key || D.todayKey()).map(function (m) { return m.id; }); },
      codex: function (tab) { UI.openCodex(tab); return { open: true, tab: tab || 'hull' }; },
      ach: function () { return { done: Object.keys(D.M.ach || {}).length, all: D.ACH.length }; },
      capFace: function () {
        var im = document.getElementById('capFace');
        var r = im.getBoundingClientRect();
        return { src: !!im.getAttribute('src'), len: (im.getAttribute('src') || '').length, nw: im.naturalWidth, nh: im.naturalHeight, complete: im.complete, cap: im.dataset.cap || '', x: Math.round(r.x), y: Math.round(r.y), bw: Math.round(r.width), bh: Math.round(r.height) };
      },
      cards: function () {
        return Array.prototype.map.call(document.querySelectorAll('#cardList .card'), function (b) {
          var r = b.getBoundingClientRect();
          return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
        });
      },
      cardBox: function () {
        var e = document.getElementById('cardList'); var r = e.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      },
      mods: function () { return G.state.mods ? Object.keys(G.state.mods) : null; },
      hullEvo: function (n) { G.state.level = (n || 3); G.gainXp(999); return G.qaState(); },
      forceCards: function (list) {
        var S = G.state;
        S.cardSet = list.map(function (t) { var p = t.split(':'); return { t: p[0], id: p[1] }; });
        S.screen = 'level'; S.paused = true;
        UI.showScreen('level'); UI.renderCards();
        return G.qaState();
      },
      skipLevels: function () { var S = G.state; S.pendingLevels = 0; S.screen = 'play'; S.paused = false; UI.showScreen('play'); UI.syncHud(true); return G.qaState(); },
      evoFx: function () { var S = G.state; S.player.hp = S.player.maxHp; return { evoFx: S.evoFx }; },
      resetMeta: function () { D.loadMeta(); var m = D.freshMeta(); Object.keys(m).forEach(function (k) { D.M[k] = m[k]; }); D.saveMeta(); return D.M.gold; },
      unlock: function () { D.M.endless = true; D.M.caps.lina = 1; D.M.caps.bram = 1; D.saveMeta(); return true; },
      stress: function () {
        var ids = Object.keys(D.WEAPONS);
        var p = G.state.player; p.maxHp = 9999; p.hp = 9999;
        ids.forEach(function (id) { G.state.wep[id] = 5; G.state.evo[id] = 1; });
        Object.keys(D.PASSIVES).forEach(function (id) { G.state.pas[id] = 5; });
        G.state.level = 12; G.recalc(); G.spawnEscorts();
        return G.qaState();
      },
      // 모든 해역·보스·선체를 한 번씩 실제로 그려 본다
      renderStress: function () {
        var out = [];
        G.startRun('campaign', 'jack');
        UI.showScreen('play');
        var p = G.state.player; p.maxHp = 9999; p.hp = 9999;
        Object.keys(D.WEAPONS).forEach(function (id) { G.state.wep[id] = 5; G.state.evo[id] = 1; });
        Object.keys(D.PASSIVES).forEach(function (id) { G.state.pas[id] = 5; });
        G.state.level = 12; G.recalc(); G.spawnEscorts();
        for (var z = 0; z < 3; z++) {
          G.initZone(z);
          var types = ['sloop', 'ram', 'barge', 'fire', 'iron', 'galleon'];
          types.forEach(function (t, i) { G.spawnEnemy(t, p.x - 220 + i * 70, p.y - 140, i === 2); });
          G.spawnBoss();
          for (var f = 0; f < 40; f++) { try { G.update(1 / 60); } catch (e) { out.push('upd' + e.message); } }
          try { R.render(); } catch (e) { out.push('render:' + e.message); }
          out.push('zone' + z + ' ok');
        }
        return { log: out, state: G.qaState() };
      }
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
