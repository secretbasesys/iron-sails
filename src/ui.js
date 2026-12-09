/* ===================================================================
   IRON SAILS — ui.js
   화면 전환 · HUD · 레벨업 카드 · 조선소 · 결과 · 입력
   =================================================================== */
'use strict';

var UI = (function () {
  var el = {}, iconCache = {};
  var toastT = 0, bannerT = 0, coachT = 0;
  var joy = { active: false, id: null, ax: 0, ay: 0, dx: 0, dy: 0, len: 0 };
  var codexOpen = false, codexTab = 'hull', codexFrom = 'title', capFaceKey = '', fallbackFaces = {}, modKey = '';

  function $(id) { return document.getElementById(id); }
  function icon(id) {
    if (!iconCache[id]) iconCache[id] = SP.iconSrc(id);
    return iconCache[id];
  }
  function fmtTime(s) {
    s = Math.max(0, Math.ceil(s));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  /* 함장 초상화 — 어떤 진입 경로든 빈 박스가 남지 않게: 아트 우선, 실패하면 코드 픽셀 얼굴 */
  function fallbackFace(id) {
    if (fallbackFaces[id]) return fallbackFaces[id];
    var c = document.createElement('canvas'); c.width = c.height = 16;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    function r(x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
    var col = { jack: ['#2a1a12', '#ffd166', '#8a2634'], lina: ['#0b2c3c', '#8ce0ff', '#1c6a7a'], bram: ['#22262c', '#b9c4d6', '#4a5560'] }[id] || ['#2a1a12', '#ffd166', '#8a2634'];
    r(0, 0, 16, 16, '#0a1a2a');
    r(0, 12, 16, 4, '#123049');
    r(2, 12, 12, 4, col[2]);
    r(6, 12, 4, 4, '#e8eef4');
    r(4, 5, 8, 7, '#f2c9a0');
    r(3, 5, 1, 7, '#d9a97b'); r(12, 5, 1, 7, '#d9a97b');
    r(6, 8, 1, 2, '#1a1210'); r(10, 8, 1, 2, '#1a1210');
    if (id === 'jack') { r(9, 7, 3, 2, '#0a0a0a'); r(9, 9, 1, 1, '#0a0a0a'); }
    if (id === 'bram') { r(5, 10, 6, 3, '#c9d3e0'); r(6, 9, 4, 1, '#c9d3e0'); }
    if (id === 'jack') { r(1, 2, 14, 3, col[0]); r(3, 0, 10, 2, col[0]); r(7, 3, 2, 1, col[1]); }
    else if (id === 'lina') { r(2, 2, 12, 3, col[1]); r(11, 5, 3, 3, col[1]); r(4, 4, 8, 1, '#e8faff'); }
    else { r(2, 2, 12, 4, col[0]); r(3, 1, 10, 1, col[1]); r(7, 4, 2, 2, col[1]); }
    fallbackFaces[id] = c.toDataURL();
    return fallbackFaces[id];
  }

  function syncCapFace(force) {
    var S = G.state;
    if (!S || !el.capFace) return;
    var id = S.captain || 'jack';
    if (!force && capFaceKey === id && el.capFace.getAttribute('src')) return;
    capFaceKey = id;
    var c = D.CAPTAINS[id] || D.CAPTAINS.jack;
    el.capFace.onerror = function () { el.capFace.onerror = null; el.capFace.src = fallbackFace(id); };
    var art = SP.get(c.sprite);
    if (art && art.complete && art.naturalWidth > 0) {
      el.capFace.src = art.src;
    } else {
      el.capFace.src = fallbackFace(id);
      if (art) art.addEventListener('load', function () {
        if (G.state && (G.state.captain || 'jack') === id) el.capFace.src = art.src;
      });
    }
    el.capFace.dataset.cap = id;
  }

  function init() {
    document.querySelectorAll('[id]').forEach(function (n) { el[n.id] = n; });

    el.btnStart.onclick = function () { A.ui(); openCaps(); };
    el.btnResumeRun.onclick = function () {
      A.ui();
      if (!G.resumeRun()) { toast('이어할 항해가 없습니다', 'bad'); syncTitle(); return; }
      A.resume(); A.startMusic();
      var st = D.M.settings; A.sfx(st.sfx); A.music(st.music);
      afterStart(G.state.captain);
    };
    el.btnCapsBack.onclick = function () { A.ui(); showScreen('title'); };
    el.btnYard.onclick = function () { A.ui(); openYard(); };
    el.btnHow.onclick = function () { A.ui(); showScreen('how'); };
    el.btnHow2.onclick = function () { A.ui(); showScreen('how'); };
    el.btnEndless.onclick = function () {
      A.ui();
      if (!D.M.endless) { toast('3해역을 돌파하면 열립니다', 'bad', 2.2); return; }
      openCaps('endless');
    };
    el.btnDaily.onclick = function () { A.ui(); openCaps('daily'); };
    el.btnCodex.onclick = function () { A.ui(); openCodex(); };
    if (el.btnCodex2) el.btnCodex2.onclick = function () { A.ui(); codexOpen = false; openCodex(); };   // 일시정지 안 도감

    el.btnPause.onclick = function () { A.ui(); openPause(); };
    el.btnResume.onclick = function () { A.ui(); closePause(); };
    el.btnQuit.onclick = function () { A.ui(); if (confirmQuit()) { closePause(); G.sink(); } };
    el.btnSound.onclick = function () {
      var s = D.M.settings; s.sfx = !s.sfx; s.music = s.sfx;
      A.sfx(s.sfx); A.music(s.music);
      el.btnSound.textContent = s.sfx ? '소리 켜짐' : '소리 꺼짐';
      D.saveMeta();
    };
    el.btnRam.onpointerdown = function (ev) { ev.preventDefault(); ev.stopPropagation(); G.pressRam(); };
    el.btnReroll.onclick = function () { A.ui(); if (G.reroll()) renderCards(); };
    el.btnAgain.onclick = function () { A.ui(); startWith(G.lastCaptain || G.state.captain, G.state.mode); };
    el.btnPort.onclick = function () { A.ui(); showScreen('title'); syncTitle(); };

    document.querySelectorAll('[data-close]').forEach(function (b) {
      b.onclick = function () {
        A.ui();
        var w = b.getAttribute('data-close');
        if (w === 'how') showScreen(G.state && G.state.screen === 'pause' ? 'pause' : 'title');
        else if (w === 'caps') showScreen('title');
        else if (w === 'yard') showScreen('title');
        else if (w === 'codex') { showScreen(codexFrom === 'pause' ? 'pause' : 'title'); if (codexFrom !== 'pause') syncTitle(); }
      };
    });

    // 캔버스 입력(플로팅 조이스틱)
    var cv = $('game');
    cv.addEventListener('pointerdown', function (ev) {
      if (!(G.state && G.state.screen === 'play' && !G.state.paused)) return;
      if (joy.id != null) return;
      joy.id = ev.pointerId; joy.active = true;
      joy.ax = ev.clientX; joy.ay = ev.clientY; joy.dx = 0; joy.dy = 0; joy.len = 0;
      try { cv.setPointerCapture(ev.pointerId); } catch (e) { }
      G.state.input.ax = joy.ax; G.state.input.ay = joy.ay;
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!joy.active || ev.pointerId !== joy.id) return;
      var dx = ev.clientX - joy.ax, dy = ev.clientY - joy.ay;
      var len = Math.sqrt(dx * dx + dy * dy);
      joy.len = len;
      if (len > 4) { joy.dx = dx / len; joy.dy = dy / len; G.setInput(joy.dx, joy.dy, true); }
    });
    var end = function (ev) {
      if (ev.pointerId !== joy.id) return;
      joy.active = false; joy.id = null; joy.len = 0;
      G.setInput(0, 0, false);
      G.state.input.ax = null;
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('lostpointercapture', end);

    // 키보드
    var keys = {};
    window.addEventListener('keydown', function (ev) {
      if (ev.repeat) return;
      var k = ev.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(ev.key.toLowerCase()) >= 0) ev.preventDefault();
      if (k === ' ') { G.pressRam(); return; }
      keys[k] = 1;
      if (k === 'escape') { if (G.state && G.state.screen === 'play') { if (G.state.paused) closePause(); else openPause(); } }
      updateKeys();
    });
    window.addEventListener('keyup', function (ev) {
      keys[ev.key.toLowerCase()] = 0;
      updateKeys();
    });
    function updateKeys() {
      if (!G.state || G.state.screen !== 'play') return;
      var dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
      var dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
      var l = Math.sqrt(dx * dx + dy * dy);
      if (l > 0) { G.setInput(dx / l, dy / l, true); }
      else if (!joy.active) G.setInput(0, 0, false);
    }

    // 이벤트
    G.on('banner', function (d) {
      el.banner.innerHTML = d.text + (d.small ? '<small>' + d.small + '</small>' : '');
      el.banner.classList.remove('hidden');
      el.banner.style.animation = 'none'; void el.banner.offsetWidth; el.banner.style.animation = '';
      bannerT = 2.6;
    });
    G.on('toast', function (d) {
      el.toast.textContent = d.text;
      el.toast.className = 'toast ' + (d.cls || '');
      toastT = d.dur || 2.2;
    });
    G.on('coach', function (d) {
      el.coach.textContent = d.text;
      el.coach.classList.remove('hidden');
      coachT = d.dur || 4;
    });
    G.on('wavepulse', function () { el.wavepulse.classList.remove('hidden'); setTimeout(function () { el.wavepulse.classList.add('hidden'); }, 1800); });
    G.on('level', function () { renderCards(); showScreen('level'); syncLevelHead(); });
    G.on('relic', function () { renderRelics(); showScreen('relic'); });
    G.on('current', function () { if (G.state && G.state.screen === 'play') toast('순풍 해류 — 이동 +35% · 장전 +20%', 'good', 1.6); });
    G.on('mineboom', function () { if (G.state && G.state.screen === 'play') toast('기뢰 폭발!', 'good', 1.2); });
    G.on('applied', function (msg) {
      if (!el.lvApplied || !msg) return;
      el.lvApplied.textContent = '적용 — ' + msg;
      el.lvApplied.classList.remove('empty');
      el.lvApplied.style.animation = 'none'; void el.lvApplied.offsetWidth; el.lvApplied.style.animation = '';
    });
    G.on('sink', function (d) { renderResult(false, d); });
    G.on('victory', function (d) { renderResult(true, d); });
    G.on('bossdown', function () { el.bossbar.classList.add('hidden'); });
    G.on('resume', function () { if (G.state && G.state.screen === 'play') showScreen('play'); });
    G.on('codex', function (ent) {
      var S = G.state;
      if (S && S.screen === 'play' && S.runTime > 3.5) toast('도감 등록 — ' + ent.name, 'good', 1.8);
      if (codexOpen) renderCodex();
    });
    G.on('ach', function (list) {
      if (!list || !list.length) return;
      var txt = list.length === 1 ? list[0].name : list[0].name + ' 외 ' + (list.length - 1) + '개';
      toast('업적 달성 — ' + txt, 'good', 3.0);
      A.level();
      if (codexOpen) renderCodex();
    });

    SP.load(function () { });
    syncTitle();
    showScreen('title');
  }

  function showScreen(name) {
    ['title', 'caps', 'level', 'relic', 'yard', 'pause', 'result', 'how', 'codex'].forEach(function (k) {
      var s = el['screen' + k[0].toUpperCase() + k.slice(1)];
      if (s) s.classList.add('hidden');
    });
    var map = { title: el.screenTitle, caps: el.screenCaps, level: el.screenLevel, relic: el.screenRelic, yard: el.screenYard, pause: el.screenPause, result: el.screenResult, how: el.screenHow, codex: el.screenCodex };
    if (name !== 'codex') codexOpen = false;
    if (name !== 'level') {
      if (el.lvApplied) { el.lvApplied.textContent = ''; el.lvApplied.classList.add('empty'); }
    }
    if (map[name]) map[name].classList.remove('hidden');
    var inGame = name === 'pause';
    if (G.state && G.state.screen === 'play') inGame = true;
    el.hud.classList.toggle('hidden', !inGame);
    el.dock.classList.toggle('hidden', !inGame);
  }

  function syncTitle() {
    el.titleGold.textContent = D.M.gold;
    var b = D.M.best;
    el.bestLine.textContent = b.runs ? ('최고 ' + (b.zone || 1) + '해역 · ' + fmtTime(b.time) + ' · 격침 ' + b.kills) : '항해 기록 없음';
    el.btnEndless.style.opacity = D.M.endless ? 1 : .5;
    // 오늘의 항해 — 오늘의 변형과 최고 기록
    if (el.dailyLine) {
      var today = D.todayKey();
      var mods = D.dailyModsFor(today);
      var best = (D.M.daily && D.M.daily.key === today) ? D.M.daily.best : null;
      el.dailyLine.innerHTML = '오늘의 항해 · <b>' + mods.map(function (m) { return m.name; }).join(' · ') + '</b>' +
        (best ? ' · 최고 ' + best.zone + '해역' : ' · 기록 없음');
    }
    var run = G.hasRun ? G.hasRun() : null;
    if (el.btnResumeRun) {
      el.btnResumeRun.classList.toggle('hidden', !run);
      if (run) el.btnResumeRun.textContent = '이어서 항해 · ' + ((run.zone || 0) % 3 + 1) + '해역 ' + fmtTime(run.zoneT || 0);
    }
    // 배경 아트
    var bg = document.querySelector('.title-bg');
    var im = SP.get('title');
    if (bg && im && im.src && !bg.dataset.done) { bg.style.backgroundImage = 'url(' + im.src + ')'; bg.dataset.done = '1'; }
    var bm = document.querySelector('#screenTitle');
  }

  /* ---------------- 함장 ---------------- */
  function openCaps(mode) {
    el.capList.innerHTML = '';
    var isDaily = mode === 'daily';
    if (el.capMode) {
      if (isDaily) {
        var mods = D.dailyModsFor(D.todayKey());
        el.capMode.innerHTML = '<span class="mchip"><b>오늘의 항해</b><span>' + D.todayKey() + '</span></span>' +
          mods.map(function (m) { return '<span class="mchip"><b>' + m.name + '</b><span>' + m.short + '</span></span>'; }).join('');
        el.capMode.classList.remove('hidden');
        var h2 = el.screenCaps.querySelector('h2');
        if (h2) h2.textContent = '오늘의 항해 · 함장 선택';
      } else {
        el.capMode.innerHTML = '';
        el.capMode.classList.add('hidden');
        var h2b = el.screenCaps.querySelector('h2');
        if (h2b) h2b.textContent = '함장 선택';
      }
    }
    var order = ['jack', 'lina', 'bram'];
    order.forEach(function (id) {
      var c = D.CAPTAINS[id];
      var owned = !!(D.M.caps[id]);
      var cost = D.capCost(id);
      var card = document.createElement('button');
      card.className = 'capcard' + (owned ? '' : ' locked');
      card.innerHTML =
        '<img src="' + SP.iconSrc('anchor') + '" data-art="' + c.sprite + '" alt="">' +
        '<div class="cinfo"><b>' + c.name + '</b><em>' + c.trait + '</em><span>' + c.desc + '</span></div>' +
        (owned ? '<span class="tag2">' + c.short + '</span>' : '<span class="tag2 lock">' + cost + ' 금화</span>');
      var img = card.querySelector('img');
      var art = SP.get(c.sprite);
      if (art && art.src) { img.src = art.src; img.onerror = function () { img.src = SP.iconSrc('anchor'); }; }
      else if (art) art.addEventListener('load', function () { img.src = art.src; });
      card.onclick = function () {
        A.ui();
        if (!owned) {
          if (G.buyCaptain(id)) { openCaps(mode); toast(c.name + ' 영입!', 'good'); }
          else toast('금화가 부족합니다 (' + cost + ')', 'bad');
          return;
        }
        selectCaptain(id, mode);
      };
      el.capList.appendChild(card);
    });
    showScreen('caps');
  }

  function selectCaptain(id, mode) {
    G.lastCaptain = id;
    A.resume(); A.startMusic();
    var s = D.M.settings; A.sfx(s.sfx); A.music(s.music);
    startWith(id, mode || 'campaign');
  }

  function startWith(id, mode) {
    var m = mode || 'campaign';
    G.startRun(m, id, m === 'daily' ? D.todayKey() : undefined);
    afterStart(id);
  }

  function afterStart(id) {
    if (G.state) G.state.input.ax = null;
    el.bossbar.classList.add('hidden');
    el.banner.classList.add('hidden');
    el.toast.classList.add('hidden');
    el.coach.classList.add('hidden');
    showScreen('play');
    el.btnRam.classList.remove('cooling');
    el.btnRam.classList.add('ready');
    // 함장 얼굴 — 이전 화면 상태와 무관하게 항상 채운다
    capFaceKey = '';
    syncCapFace(true);
    syncHud(true);
  }

  /* ---------------- 조선소 ---------------- */
  function openYard() {
    el.yardGold.textContent = D.M.gold;
    var ship = SP.get('ship_galleon');
    if (ship && ship.src) el.yardShip.src = ship.src;
    el.yardList.innerHTML = '';
    D.YARD.forEach(function (u) {
      var lv = (D.M.up[u.id] || 0);
      var maxed = lv >= u.max;
      var cost = D.yardCost(u);
      var row = document.createElement('button');
      row.className = 'yardrow' + (maxed ? ' max' : (D.M.gold < cost ? ' poor' : ''));
      var pips = '';
      for (var i = 0; i < u.max; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      row.innerHTML = '<img src="' + icon(u.icon) + '" alt="">' +
        '<div class="yi"><b>' + u.name + '</b><span>' + u.desc + '</span>' +
        (u.max > 1 ? '<div class="lv">' + pips + '</div>' : '') + '</div>' +
        '<span class="price">' + (maxed ? '완료' : '<i class="coin"></i>' + cost) + '</span>';
      row.onclick = function () {
        A.ui();
        if (G.buyYard(u.id)) { openYard(); toast(u.name + ' ' + ((D.M.up[u.id] || 0)) + '단계', 'good'); }
        else if (!maxed) toast('금화가 부족합니다', 'bad');
      };
      el.yardList.appendChild(row);
    });
    showScreen('yard');
  }

  /* ---------------- 레벨업 카드 ---------------- */
  function syncLevelHead() {
    var S = G.state;
    el.lvNum.textContent = S.level;
    // 선체 등급 단계 · 다음 진화까지 진행
    if (el.lvHull) {
      var cur = D.hullFor(S.level), idx = -1;
      D.HULLS.forEach(function (h, i) { if (h === cur) idx = i; });
      var next = D.HULLS[idx + 1] || null;
      var frac = next ? Math.min(1, Math.max(0, (S.level - cur.at) / (next.at - cur.at))) : 1;
      var html = D.HULLS.map(function (h, i) {
        return '<span class="hs-chip ' + (i === idx ? 'on' : (i < idx ? 'done' : '')) + '">' + h.name + '</span>';
      }).join('<span class="hs-txt">›</span>');
      html += '<span class="hs-bar"><i style="width:' + (frac * 100).toFixed(0) + '%"></i></span>';
      html += '<span class="hs-txt">' + (next ? next.name + ' Lv' + next.at : '최종 선체') + '</span>';
      el.lvHull.innerHTML = html;
    }
    // 진화 진행 배지
    var chips = [], readyNames = [];
    Object.keys(S.wep).forEach(function (id) {
      var w = D.WEAPONS[id]; if (!w) return;
      var pv = S.pas[w.evoPassive] || 0;
      var evoName = D.EVOLUTIONS[w.evo].name;
      if (S.evo[id]) {
        chips.push('<span class="evo-chip ready"><img src="' + icon(w.icon) + '" alt="">' + evoName + ' <i>진화</i></span>');
        return;
      }
      if (S.wep[id] >= w.max) {
        var ready = pv >= 2;
        if (ready) readyNames.push(evoName);
        chips.push('<span class="evo-chip' + (ready ? ' ready' : '') + '"><img src="' + icon(w.icon) + '" alt="">' + w.name + ' <i>' + (ready ? '진화 가능' : D.PASSIVES[w.evoPassive].name + ' ' + pv + '/2') + '</i></span>');
      } else if (pv > 0) {
        chips.push('<span class="evo-chip"><img src="' + icon(w.icon) + '" alt="">' + w.name + ' ' + S.wep[id] + '/' + w.max + ' <i>' + D.PASSIVES[w.evoPassive].name + ' ' + pv + '/2</i></span>');
      }
    });
    if (el.lvEvo) el.lvEvo.innerHTML = chips.slice(0, 3).join('');
    var hint = '현측 대포를 최대까지 올리면 화약과 함께 진화합니다.';
    if (readyNames.length) hint = readyNames[0] + ' 진화 가능 — 황금 카드를 고르세요';
    else if (chips.length) hint = '무기를 최대(5)로 올리고 + 화약·장전수 등 대응 패시브 2까지 올리면 진화합니다.';
    el.lvHint.textContent = hint;
    el.btnReroll.textContent = '다시 뽑기 (' + 20 + ' 금화) · ' + Math.max(0, 4 - G.state.rerolled) + '회';
    el.btnReroll.disabled = G.state.gold < 20 || G.state.rerolled >= 4;
    var lb = el.levelBuild;
    if (lb) {
      lb.innerHTML = '';
      Object.keys(G.state.wep).forEach(function (id) {
        var w = D.WEAPONS[id]; if (!w) return;
        var d = document.createElement('span');
        d.className = 'bchip';
        d.innerHTML = '<img src="' + icon(w.icon) + '" alt="">' + (G.state.evo[id] ? D.EVOLUTIONS[w.evo].name : w.name) + ' <i>' + (G.state.evo[id] ? '진화' : 'Lv ' + G.state.wep[id]) + '</i>';
        lb.appendChild(d);
      });
      Object.keys(G.state.pas).forEach(function (id) {
        var p2 = D.PASSIVES[id]; if (!p2) return;
        var d2 = document.createElement('span');
        d2.className = 'bchip';
        d2.innerHTML = '<img src="' + icon(p2.icon) + '" alt="">' + p2.name + ' <i>Lv ' + G.state.pas[id] + '</i>';
        lb.appendChild(d2);
      });
    }
  }

  function renderCards() {
    var cards = G.state.cardSet;
    el.cardList.innerHTML = '';
    cards.forEach(function (c, i) {
      var box = document.createElement('button');
      var cls = 'card';
      var kick = '', name = '', desc = '', lvl = 0, max = 5, ic = 'cannon', plus = '', badge = '';
      if (c.t === 'wep') {
        var w = D.WEAPONS[c.id];
        var pv = G.state.pas[w.evoPassive] || 0;
        lvl = (G.state.wep[c.id] || 0) + 1; max = w.max; ic = w.icon;
        kick = '무기 · Lv ' + lvl + (lvl >= max ? ' 최대' : '');
        if (G.effectText) kick += ' · ' + G.effectText(c);
        name = w.name; desc = w.desc;
        var evoName = D.EVOLUTIONS[w.evo].name;
        if (lvl >= max && pv >= 2) { cls += ' evo'; kick = '진화 조건 충족'; badge = '진화 가능!'; plus = '+' + D.PASSIVES[w.evoPassive].name + ' → ' + evoName; }
        else if (lvl >= max) { plus = '+' + D.PASSIVES[w.evoPassive].name + ' ' + pv + '/2 → ' + evoName; }
        else if (pv > 0) { plus = '+' + D.PASSIVES[w.evoPassive].name + ' 보유 → ' + evoName; }
      } else if (c.t === 'pas') {
        var p = D.PASSIVES[c.id];
        lvl = (G.state.pas[c.id] || 0) + 1; max = p.max; ic = p.icon;
        kick = '패시브 · Lv ' + lvl + (G.effectText ? ' · ' + G.effectText(c) : '');
        name = p.name; desc = p.desc;
        var evoFor = null;
        Object.keys(G.state.wep).forEach(function (id) {
          var w = D.WEAPONS[id];
          if (w && w.evoPassive === c.id && !G.state.evo[id] && G.state.wep[id] >= w.max) evoFor = w;
        });
        if (evoFor && lvl >= 2) { cls += ' evo'; badge = '진화 가능!'; plus = evoFor.name + ' + ' + p.name + ' → ' + D.EVOLUTIONS[evoFor.evo].name; }
        else if (evoFor) plus = '한 단계 더 → ' + D.EVOLUTIONS[evoFor.evo].name;
      } else if (c.t === 'evo') {
        var w2 = D.WEAPONS[c.id], e = D.EVOLUTIONS[w2.evo];
        cls += ' evo'; ic = e.icon; kick = '진화!';
        name = e.name; desc = e.desc; lvl = max = w2.max;
        plus = '기존 ' + w2.name + ' → ' + e.name;
      } else if (c.t === 'gold') {
        ic = 'coin'; kick = '보급'; name = '금화 보급'; desc = '금화 40을 즉시 받습니다.';
      } else {
        ic = 'oak'; kick = '수리'; name = '선체 수리'; desc = '선체를 최대치의 45%만큼 즉시 회복합니다.';
      }
      var pips = '';
      for (var k = 0; k < max; k++) pips += '<i class="pip ' + (k < lvl ? 'on' : '') + '"></i>';
      box.className = cls;
      box.innerHTML = (c.t === 'evo' ? '<span class="rare"></span>' : '') +
        (badge ? '<span class="evbadge">' + badge + '</span>' : '') +
        '<img class="ic" src="' + icon(ic) + '" alt="">' +
        '<div class="cbody">' +
          '<span class="kicker' + (c.t === 'evo' ? ' evo' : '') + '">' + kick + '</span>' +
          '<b>' + name + '</b>' +
          (max > 1 && c.t !== 'evo' ? '<span class="pips">' + pips + '</span>' : '') +
          '<span class="txt">' + desc + '</span>' +
          '<span class="plus">' + (plus || '고르기') + '</span>' +
        '</div>' +
        '<span class="chev">›</span>';
      box.onclick = function () {
        A.ui();
        G.chooseCard(i);
        var sc = G.state.screen;
        if (sc === 'play') showScreen('play');
        else if (sc === 'relic') { renderRelics(); showScreen('relic'); }
        else renderCards();
      };
      el.cardList.appendChild(box);
    });
    syncLevelHead();
  }

  /* ---------------- 해적 보물 3택 ---------------- */
  function renderRelics() {
    var S = G.state;
    var ids = (S && S.relicCards) || [];
    el.relicList.innerHTML = '';
    if (el.relicSub) {
      var got = Object.keys((S && S.relics) || {}).length;
      el.relicSub.textContent = '보물 상자를 열었습니다 — 하나를 고르세요 · 보유 ' + got + '/' + Object.keys(D.RELICS).length;
    }
    ids.forEach(function (id, i) {
      var r = D.RELICS[id];
      if (!r) return;
      var box = document.createElement('button');
      box.className = 'card relic';
      box.innerHTML = '<img class="ic" src="' + icon(r.icon) + '" alt="">' +
        '<div class="cbody">' +
          '<span class="kicker">해적 보물</span>' +
          '<b>' + r.name + '</b>' +
          '<span class="txt">' + r.desc + '</span>' +
          '<span class="plus">이 보물 장착</span>' +
        '</div>' +
        '<span class="chev">›</span>';
      box.onclick = function () {
        A.ui();
        G.chooseRelic(i);
        var sc = G.state.screen;
        if (sc === 'play') showScreen('play');
        else if (sc === 'relic') { renderRelics(); showScreen('relic'); }
        else if (sc === 'level') { renderCards(); showScreen('level'); }
      };
      el.relicList.appendChild(box);
    });
  }

  /* ---------------- 일시정지 ---------------- */
  function openPause() {
    var S = G.state;
    if (!S || S.screen !== 'play') return;
    S.paused = true;
    el.pauseSub.textContent = (S.zone >= 3 ? '끝없는 ' + (S.zone + 1) + '해역' : (S.zone + 1) + '해역') + ' · ' + D.ZONES[S.zone % 3].name + ' · ' + fmtTime(S.runTime);
    el.btnSound.textContent = D.M.settings.sfx ? '소리 켜짐' : '소리 꺼짐';
    el.buildList.innerHTML = '';
    Object.keys(S.wep).forEach(function (id) {
      var w = D.WEAPONS[id]; if (!w) return;
      var d = document.createElement('span');
      d.className = 'bchip';
      d.innerHTML = '<img src="' + icon(w.icon) + '" alt="">' + (S.evo[id] ? D.EVOLUTIONS[w.evo].name : w.name) + ' <i>' + (S.evo[id] ? '진화' : 'Lv ' + S.wep[id]) + '</i>';
      el.buildList.appendChild(d);
    });
    Object.keys(S.pas).forEach(function (id) {
      var p = D.PASSIVES[id]; if (!p) return;
      var d = document.createElement('span');
      d.className = 'bchip';
      d.innerHTML = '<img src="' + icon(p.icon) + '" alt="">' + p.name + ' <i>Lv ' + S.pas[id] + '</i>';
      el.buildList.appendChild(d);
    });
    Object.keys(S.relics || {}).forEach(function (id) {
      var r = D.RELICS[id]; if (!r) return;
      var d = document.createElement('span');
      d.className = 'bchip relic';
      d.innerHTML = '<img src="' + icon(r.icon) + '" alt="">' + r.name + ' <i>보물</i>';
      el.buildList.appendChild(d);
    });
    showScreen('pause');
  }
  function closePause() {
    if (G.state) { G.state.paused = false; G.state.screen = 'play'; }
    showScreen('play');
  }
  function confirmQuit() {
    return window.confirm('항해를 포기하고 항구로 돌아갈까요? 번 금화는 남습니다.');
  }

  /* ---------------- 결과 ---------------- */
  function renderResult(win, d) {
    var S = G.state;
    var zoneNo = Math.min(3, S.zone + 1), zi = zoneNo - 1;
    showScreen('result');
    el.resTitle.textContent = win ? '대항해 완주!' : '침몰';
    el.resTitle.classList.toggle('win', !!win);
    el.resSub.textContent = zoneNo + '해역 · ' + D.ZONES[zi].name + ' · ' + fmtTime(S.runTime);
    var earned = d.earned != null ? d.earned : S.gold;
    var rows = [
      ['도달 해역', zoneNo + '해역 · ' + D.ZONES[zi].name],
      ['항해 시간', fmtTime(S.runTime)],
      ['격침한 적', d.kills + '척'],
      ['선체 등급', 'Lv ' + (d.level || S.level) + ' · ' + (S.ship ? S.ship.name : '슬루프')],
      ['획득 금화', '+' + Math.round(earned)],
      ['보유 금화', D.M.gold + ' (조선소에서 사용)']
    ];
    var rl = Object.keys(S.relics || {});
    if (rl.length) rows.splice(4, 0, ['해적 보물', rl.map(function (id) { return D.RELICS[id] ? D.RELICS[id].name : id; }).join(' · ')]);
    if (S.mode === 'daily') {
      var ms = Object.keys(S.mods || {}).map(function (id) {
        var found = null; D.DAILY_MODS.forEach(function (m) { if (m.id === id) found = m; });
        return found ? found.name : id;
      });
      var db = (D.M.daily && D.M.daily.key === S.dailyKey) ? D.M.daily.best : null;
      rows.push(['오늘의 항해', ms.join(' · ') + (db ? ' · 오늘 최고 ' + db.zone + '해역' : '')]);
    }
    if (win) rows.unshift(['결과', '3해역 돌파 — 끝없는 대항해 해금']);
    rows.push(['다음', '조선소에서 배를 강화하고 다시 출항']);
    el.resStats.innerHTML = rows.map(function (r, i) {
      return '<div class="rrow"><span>' + r[0] + '</span><b class="' + (i === 4 ? 'gold' : (win && i === 0 ? 'good' : '')) + '">' + r[1] + '</b></div>';
    }).join('');
    A.setMood('port');
  }

  /* ---------------- HUD ---------------- */
  function syncHud(force) {
    var S = G.state; if (!S || !S.player) return;
    var p = S.player;
    syncCapFace(false);
    if (force) modKey = '__';
    if ((S.dailyKey || '') !== modKey) {
      modKey = S.dailyKey || '';
      if (S.mods) {
        var names = Object.keys(S.mods).map(function (id) {
          var found = null; D.DAILY_MODS.forEach(function (m) { if (m.id === id) found = m; });
          return found ? found.name : id;
        });
        el.modLine.textContent = '오늘의 항해 · ' + names.join(' · ');
        el.modLine.classList.remove('hidden');
      } else {
        el.modLine.textContent = '';
        el.modLine.classList.add('hidden');
      }
    }
    var z = D.ZONES[S.zone % 3];
    el.zoneName.textContent = (S.zone % 3 + 1) + '해역 · ' + z.name;
    el.zoneTimer.textContent = S.phase === 'boss' ? '보스전' : (S.phase === 'clear' ? '돌파!' : fmtTime(S.zoneT));
    var pr = S.phase === 'sail' ? (1 - S.zoneT / S.zoneMax) : 1;
    el.progFill.style.width = (pr * 100).toFixed(1) + '%';
    el.goldText.textContent = S.gold;
    el.hullFill.style.width = (p.hp / p.maxHp * 100).toFixed(1) + '%';
    el.hullText.textContent = Math.ceil(p.hp) + '/' + p.maxHp;
    el.hullFill.parentElement.classList.toggle('bad', p.hp < p.maxHp * 0.35);
    var need = S.xpNeed;
    el.xpFill.style.width = Math.min(100, S.xp / need * 100).toFixed(1) + '%';
    el.shipLv.textContent = 'Lv ' + S.level;
    // 무기 칩
    var key = Object.keys(S.wep).map(function (k) { return k + S.wep[k] + (S.evo[k] ? 'e' : ''); }).join(',');
    if (force || key !== el.weaponRow.dataset.key) {
      el.weaponRow.dataset.key = key;
      el.weaponRow.innerHTML = '';
      Object.keys(S.wep).forEach(function (id) {
        var w = D.WEAPONS[id]; if (!w) return;
        var d = document.createElement('span');
        d.className = 'wchip' + (S.evo[id] ? ' evo' : '');
        d.innerHTML = '<img src="' + icon(w.icon) + '" alt="' + w.name + '"><i>' + (S.evo[id] ? '★' : S.wep[id]) + '</i>';
        el.weaponRow.appendChild(d);
      });
      Object.keys(S.pas).forEach(function (id) {
        var w = D.PASSIVES[id]; if (!w) return;
        var d = document.createElement('span');
        d.className = 'wchip';
        d.innerHTML = '<img src="' + icon(w.icon) + '" alt="' + w.name + '"><i>' + S.pas[id] + '</i>';
        el.weaponRow.appendChild(d);
      });
    }
    // 보유 해적 보물
    if (el.relicRow) {
      var rkey = Object.keys(S.relics || {}).join(',');
      if (force || rkey !== el.relicRow.dataset.key) {
        el.relicRow.dataset.key = rkey;
        el.relicRow.innerHTML = '';
        Object.keys(S.relics || {}).forEach(function (id) {
          var r = D.RELICS[id]; if (!r) return;
          var d = document.createElement('span');
          d.className = 'rchip';
          d.style.borderColor = r.color;
          d.innerHTML = '<img src="' + icon(r.icon) + '" alt="' + r.name + '">';
          el.relicRow.appendChild(d);
        });
      }
    }
    // 순풍 해류 표시
    if (el.curChip) {
      var on = !!(p.cur > 0);
      el.curChip.classList.toggle('hidden', !on);
      if (on) el.curChip.innerHTML = '순풍 <b>+' + (S.relics.windward ? '52' : '35') + '%</b>';
    }
    // 보스 바
    if (S.boss && !S.boss.dead) {
      el.bossbar.classList.remove('hidden');
      el.bossbar.classList.toggle('rage', !!S.boss.rage);
      el.bossTitle.textContent = (S.boss.rage ? '격노 · ' : '') + S.boss.def.title;
      el.bossName.textContent = S.boss.def.name;
      el.bossFill.style.width = Math.max(0, S.boss.hp / S.boss.maxHp * 100).toFixed(1) + '%';
      el.toast.classList.add('boss');
    } else {
      el.bossbar.classList.add('hidden');
      el.toast.classList.remove('boss');
    }
    // 돌격 쿨
    var cdmax = S.stats ? S.stats.ramCd : 4.4;
    var cd = Math.max(0, p.ramCd);
    el.ramCd.style.height = (cd / cdmax * 100).toFixed(0) + '%';
    el.btnRam.classList.toggle('cooling', cd > 0);
    el.btnRam.classList.toggle('ready', cd <= 0);
  }

  /* ---------------- 조이스틱 렌더 ---------------- */
  function drawJoystick(c, S) {
    if (!joy.active || !S || S.screen !== 'play') return;
    var ax = joy.ax, ay = joy.ay, len = Math.min(joy.len, 56);
    var dx = joy.dx * len, dy = joy.dy * len;
    c.save();
    c.globalAlpha = .28;
    c.strokeStyle = '#eaf7ff'; c.lineWidth = 2;
    c.beginPath(); c.arc(ax, ay, 44, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = .16; c.fillStyle = '#cfe9f7';
    c.beginPath(); c.arc(ax, ay, 44, 0, Math.PI * 2); c.fill();
    c.globalAlpha = .55;
    c.fillStyle = '#ffd166';
    c.beginPath(); c.arc(ax + dx, ay + dy, 16, 0, Math.PI * 2); c.fill();
    c.globalAlpha = .9; c.strokeStyle = '#6b4d12'; c.lineWidth = 2;
    c.beginPath(); c.arc(ax + dx, ay + dy, 16, 0, Math.PI * 2); c.stroke();
    c.restore();
  }

  /* ---------------- 틱 ---------------- */
  function tick(dt) {
    var S = G.state;
    if (S && S.screen === 'play') {
      syncHud(false);
    }
    if (toastT > 0) {
      toastT -= dt;
      el.toast.classList.remove('hidden');
      if (toastT <= 0) el.toast.classList.add('hidden');
    }
    if (bannerT > 0) {
      bannerT -= dt;
      if (bannerT <= 0) el.banner.classList.add('hidden');
    }
    if (coachT > 0) {
      coachT -= dt;
      if (coachT <= 0) el.coach.classList.add('hidden');
    }
  }

  function onState() { }

  /* ---------------- 도감 · 업적 ---------------- */
  function codexImg(ent) {
    if (ent.kind === 'icon') return icon(ent.icon);
    if (ent.kind === 'zone') return SP.zoneChip ? SP.zoneChip(ent.zone) : icon('sail');
    var im = SP.get(ent.sprite);
    if (im && im.src) return im.src;
    return icon('skull');
  }
  function openCodex(tab) {
    if (tab) codexTab = tab;
    var S = G.state;
    if (S && S.screen === 'play') { S.paused = true; codexFrom = 'pause'; }
    else codexFrom = 'title';
    codexOpen = true;
    renderCodex();
    showScreen('codex');
  }
  function renderCodex() {
    if (!el.codexBody) return;
    var found = 0;
    D.CODEX.forEach(function (e) { if (D.M.stat.codex[e.grp + ':' + e.id]) found++; });
    var achDone = Object.keys(D.M.ach || {}).length;
    el.codexSub.textContent = '발견 ' + found + '/' + D.CODEX.length + ' · 업적 ' + achDone + '/' + D.ACH.length;
    var tabs = [['hull', '선체'], ['wep', '무기'], ['evo', '진화'], ['enemy', '적함'], ['boss', '보스'], ['relic', '보물'], ['gimmick', '기믹'], ['zone', '해역'], ['ach', '업적']];
    el.codexTabs.innerHTML = tabs.map(function (t) {
      var label = t[1];
      if (t[0] === 'ach') label += ' ' + achDone + '/' + D.ACH.length;
      else {
        var tot = 0, got = 0;
        D.CODEX.forEach(function (e) { if (e.grp === t[0]) { tot++; if (D.M.stat.codex[e.grp + ':' + e.id]) got++; } });
        label += ' ' + got + '/' + tot;
      }
      return '<button class="tab ' + (codexTab === t[0] ? 'on' : '') + '" data-tab="' + t[0] + '">' + label + '</button>';
    }).join('');
    Array.prototype.forEach.call(el.codexTabs.querySelectorAll('.tab'), function (b) {
      b.onclick = function () { A.ui(); codexTab = b.getAttribute('data-tab'); renderCodex(); };
    });
    if (codexTab === 'ach') {
      el.codexBody.innerHTML = D.ACH.map(function (a) {
        var done = !!D.M.ach[a.id];
        var v = G.achValue ? G.achValue(a.kind) : 0;
        var pct = Math.min(100, Math.round(v / a.n * 100));
        return '<div class="crow arow ' + (done ? 'done' : '') + '">' +
          '<div class="cinfo"><b>' + a.name + '</b><span>' + a.desc + '</span>' +
          '<div class="barx"><i style="width:' + (done ? 100 : pct) + '%"></i></div></div>' +
          '<span class="cnt">' + (done ? '달성' : Math.min(v, a.n) + '/' + a.n) + '</span></div>';
      }).join('');
      return;
    }
    var list = D.CODEX.filter(function (e) { return e.grp === codexTab; });
    el.codexBody.innerHTML = list.map(function (e) {
      var got = !!D.M.stat.codex[e.grp + ':' + e.id];
      return '<div class="crow ' + (got ? '' : 'locked') + '">' +
        '<img src="' + codexImg(e) + '" alt="">' +
        '<div class="cinfo"><b>' + (got ? e.name : '???') + '</b><span>' + (got ? e.desc : '아직 만나지 못했습니다.') + '</span></div>' +
        (got ? '<span class="cnt">등록</span>' : '') + '</div>';
    }).join('');
  }

  return { init: init, tick: tick, showScreen: showScreen, syncTitle: syncTitle, syncHud: syncHud,
    onState: onState, openPause: openPause, closePause: closePause, drawJoystick: drawJoystick,
    renderResult: renderResult, syncCapFace: syncCapFace, openCodex: openCodex, renderCodex: renderCodex, renderCards: renderCards,
    renderRelics: renderRelics,
    get codexOpen() { return codexOpen; }, get joy() { return joy; } };
})();
