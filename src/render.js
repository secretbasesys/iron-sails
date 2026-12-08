/* ===================================================================
   IRON SAILS — render.js
   바다·배·포격·물보라·예고 표시. 매 프레임 상태를 강제 리셋한다.
   =================================================================== */
'use strict';

var R = (function () {
  var cv, cx, W = 0, H = 0, DPR = 1, SC = 1;
  var T = 0, lastSea = -1;
  var tintCache = {};

  function init() {
    cv = document.getElementById('game');
    cx = cv.getContext('2d', { alpha: false });
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
  }

  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight;
    if (window.visualViewport) { vw = Math.round(window.visualViewport.width); vh = Math.round(window.visualViewport.height); }
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = vw; H = vh;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    document.documentElement.style.setProperty('--vh', vh + 'px');
    SC = Math.max(0.72, Math.min(1.45, Math.min(W / 470, H / 720)));
    if (W > H) SC = Math.max(0.72, Math.min(1.28, Math.min(W / 700, H / 480)));
  }

  function reset() {
    // 캔버스 상태 누적 방지: 어떤 예외가 나도 다음 프레임은 정상에서 시작
    try {
      cx.setTransform(1, 0, 0, 1, 0, 0);
      cx.globalAlpha = 1;
      cx.globalCompositeOperation = 'source-over';
      cx.filter = 'none';
      cx.shadowBlur = 0;
      cx.shadowColor = 'transparent';
      cx.lineWidth = 1;
      cx.setLineDash([]);
      cx.imageSmoothingEnabled = false;
    } catch (e) { }
  }

  function view() {
    var S = G.state;
    var cam = S ? S.cam : { x: 0, y: 0, sx: 0, sy: 0 };
    return { ox: W / 2 - cam.x * SC + (cam.sx || 0), oy: H / 2 - cam.y * SC + (cam.sy || 0), S: SC, w: W, h: H };
  }
  function sx(x) { return W / 2 + (x - G.state.cam.x) * SC + (G.state.cam.sx || 0); }
  function sy(y) { return H / 2 + (y - G.state.cam.y) * SC + (G.state.cam.sy || 0); }

  function hash(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  /* ---------------- 바다 ---------------- */
  function drawSea(zone, t) {
    var z = zone || D.ZONES[0];
    var v = view();
    var g = cx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, z.sea2);
    g.addColorStop(1, z.sea);
    cx.fillStyle = g;
    cx.fillRect(0, 0, W, H);
    // 깊이감: 큰 빛무리 + 가장자리 어둡게
    var flick = Math.sin(t * 0.14) * 40;
    var rg = cx.createRadialGradient(W * 0.42 + flick, H * 0.38, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    rg.addColorStop(0, 'rgba(190,255,245,0.10)');
    rg.addColorStop(0.7, 'rgba(190,255,245,0.0)');
    rg.addColorStop(1, 'rgba(2,10,20,0.42)');
    cx.fillStyle = rg;
    cx.fillRect(0, 0, W, H);
    // 잔물결 두 번째 겹
    var step2 = 54;
    var d0 = Math.floor((camx - step2) / step2), d1 = Math.ceil((camx + wWorld) / step2);
    var e0 = Math.floor((camy - step2) / step2), e1 = Math.ceil((camy + hWorld) / step2);
    for (var gy = e0; gy <= e1; gy++) {
      for (var gxi = d0; gxi <= d1; gxi++) {
        var hh = hash(gxi * 11.7 + gy * 53.1);
        if (hh < 0.62) continue;
        var ggx = sx(gxi * step2 + hh * 40), ggy = sy(gy * step2 + hash(gy * 5.3 + gxi) * 40);
        if (ggx < -6 || ggx > W + 6 || ggy < -6 || ggy > H + 6) continue;
        cx.globalAlpha = 0.07 + hh * 0.06;
        cx.fillStyle = z.foam;
        cx.fillRect(ggx, ggy, (3 + hh * 5) * SC, Math.max(1, SC));
      }
    }
    cx.globalAlpha = 1;
    // 긴 너울 곡선 (화면 공간)
    cx.lineWidth = Math.max(2, 9 * SC);
    for (var s = 0; s < 5; s++) {
      var by = ((s * (H / 4) + t * (7 + s * 2)) % (H + 160)) - 80;
      cx.globalAlpha = 0.035;
      cx.strokeStyle = '#dffcff';
      cx.beginPath();
      for (var xx = -20; xx <= W + 20; xx += 24) {
        var yy2 = by + Math.sin((xx + t * 26 + s * 120) * 0.012) * (7 + s * 3);
        if (xx <= -20) cx.moveTo(xx, yy2); else cx.lineTo(xx, yy2);
      }
      cx.stroke();
    }
    cx.globalAlpha = 1;
    // 타일 물결
    var step = 86;
    var x0 = Math.floor((v.ox < 0 ? -v.ox / SC : 0) / step) * step - step;
    var y0 = Math.floor((v.oy < 0 ? -v.oy / SC : 0) / step) * step - step;
    var wWorld = W / SC + step * 2, hWorld = H / SC + step * 2;
    var camx = G.state.cam.x - W / 2 / SC, camy = G.state.cam.y - H / 2 / SC;
    var c0 = Math.floor((camx - step) / step), c1 = Math.ceil((camx + wWorld) / step);
    var r0 = Math.floor((camy - step) / step), r1 = Math.ceil((camy + hWorld) / step);
    for (var ry = r0; ry <= r1; ry++) {
      for (var rxi = c0; rxi <= c1; rxi++) {
        var h = hash(rxi * 37.3 + ry * 91.7);
        if (h < 0.42) continue;
        var bx = rxi * step + h * 60;
        var by = ry * step + hash(rxi * 3.1 + ry * 7.7) * 70;
        var wob = Math.sin(t * 1.3 + h * 9) * 4;
        var px = sx(bx + wob), py = sy(by);
        if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue;
        cx.globalAlpha = 0.10 + h * 0.10;
        cx.fillStyle = z.foam;
        cx.fillRect(px, py, (7 + h * 16) * SC, Math.max(1, 1.4 * SC));
        cx.fillRect(px + (4 + h * 6) * SC, py + 3 * SC, (4 + h * 6) * SC, Math.max(1, 1.2 * SC));
      }
    }
    cx.globalAlpha = 1;
    // 화산 해역 불티 / 유령해 눈보라
    if (z.sky === 'sunset') {
      for (var i = 0; i < 14; i++) {
        var fx = (hash(i) * W + t * (8 + i)) % W;
        var fy = (hash(i * 3) * H + t * (14 + i * 2)) % H;
        cx.globalAlpha = .25 + .2 * Math.sin(t + i);
        cx.fillStyle = '#ffb066'; cx.fillRect(fx, fy, 2, 2);
      }
    } else if (z.sky === 'glacier') {
      for (var j = 0; j < 20; j++) {
        var nx = (hash(j * 7) * W + t * 6) % W;
        var ny = (hash(j * 11) * H + t * (22 + j)) % H;
        cx.globalAlpha = .18; cx.fillStyle = '#dffbff'; cx.fillRect(nx, ny, 2, 2);
      }
    }
    cx.globalAlpha = 1;
  }

  /* ---------------- 스프라이트 틴트 ---------------- */
  function tinted(name, color) {
    var key = name + color;
    if (tintCache[key]) return tintCache[key];
    var im = SP.get(name);
    if (!im || !im.width) return null;
    var c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    var g = c.getContext('2d');
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = color;
    g.globalAlpha = 0.85;
    g.fillRect(0, 0, c.width, c.height);
    tintCache[key] = c;
    return c;
  }

  function drawShipSprite(name, x, y, ang, w, alpha, flash, tint) {
    var im = SP.get(name);
    if (!im || !im.width) return;
    var px = sx(x), py = sy(y);
    var pw = w * SC, ph = pw * im.height / im.width;
    if (px < -pw || px > W + pw || py < -ph || py > H + ph) return;
    cx.save();
    if (alpha != null) cx.globalAlpha *= alpha;
    cx.translate(px, py);
    if (ang) cx.rotate(ang);
    if (tint) {
      var tc = tinted(name, tint);
      if (tc) cx.drawImage(tc, -pw / 2, -ph / 2, pw, ph);
    } else {
      cx.drawImage(im, -pw / 2, -ph / 2, pw, ph);
    }
    if (flash > 0) {
      cx.globalCompositeOperation = 'lighter';
      cx.globalAlpha = Math.min(.55, flash * 1.8);
      var wc = tinted(name, '#ffffff');
      if (wc) cx.drawImage(wc, -pw / 2, -ph / 2, pw, ph);
    }
    cx.restore();
  }

  /* ---------------- 배 그림자 ---------------- */
  function shadow(x, y, r, a) {
    var px = sx(x), py = sy(y + r * 0.5);
    cx.globalAlpha = a || 0.22;
    cx.fillStyle = '#03121e';
    cx.beginPath();
    cx.ellipse(px, py, r * SC, r * 0.6 * SC, 0, 0, Math.PI * 2);
    cx.fill();
    cx.globalAlpha = 1;
  }

  /* ---------------- 바위/유빙 ---------------- */
  function drawRocks(S) {
    var cam = S.cam;
    for (var i = 0; i < S.rocks.length; i++) {
      var r = S.rocks[i];
      var px = sx(r.x), py = sy(r.y), pr = r.r * SC;
      if (px < -pr * 2 || px > W + pr * 2 || py < -pr * 2 || py > H + pr * 2) continue;
      if (r.kind === 'ice') {
        drawShipSprite('ice', r.x, r.y, r.rot, r.r * 1.75, 1, 0, null);
        cx.globalAlpha = 0.12;
        cx.strokeStyle = '#dffbff'; cx.lineWidth = 2 * SC;
        cx.beginPath(); cx.ellipse(px, py + pr * 0.2, pr * 0.95, pr * 0.78, r.rot, 0, Math.PI * 2); cx.stroke();
        cx.globalAlpha = 1;
        continue;
      }
      // 절차적 암초: 어두운 바위 + 마른 상면 + 옅은 물보라
      var seed = r.seed || 0;
      cx.globalAlpha = 0.09;
      cx.strokeStyle = '#e8fbff'; cx.lineWidth = 3 * SC;
      cx.beginPath(); cx.ellipse(px, py + pr * 0.24, pr * 1.02, pr * 0.86, r.rot, 0, Math.PI * 2); cx.stroke();
      cx.globalAlpha = 1;
      var pts = [], n = 9;
      for (var k = 0; k < n; k++) {
        var aa = r.rot + k / n * Math.PI * 2;
        var rr = pr * (0.72 + hash(seed + k * 3.7) * 0.34);
        pts.push([px + Math.cos(aa) * rr, py + Math.sin(aa) * rr * 0.82]);
      }
      cx.fillStyle = '#2b3a46';
      cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]);
      for (var k2 = 1; k2 < n; k2++) cx.lineTo(pts[k2][0], pts[k2][1]);
      cx.closePath(); cx.fill();
      cx.fillStyle = '#3b4d58';
      cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]);
      for (var k3 = 1; k3 < n; k3++) cx.lineTo(pts[k3][0] - pr * 0.06, pts[k3][1] - pr * 0.10);
      cx.closePath(); cx.fill();
      // 이끼 얼룩
      cx.fillStyle = '#4c6b4a';
      for (var m = 0; m < 3; m++) {
        var ma = hash(seed * 2 + m) * Math.PI * 2, mr = pr * 0.30 * hash(seed + m * 9.1);
        cx.globalAlpha = .35;
        cx.fillRect(px + Math.cos(ma) * mr - 3 * SC, py + Math.sin(ma) * mr * 0.8 - 3 * SC, 6 * SC, 5 * SC);
      }
      cx.globalAlpha = 1;
    }
  }

  /* ---------------- 예고 표시 ---------------- */
  function drawWarns(S) {
    for (var i = 0; i < S.warns.length; i++) {
      var w = S.warns[i];
      var px = sx(w.x), py = sy(w.y), pr = w.r * SC;
      var k = 1 - w.t / w.max;
      if (w.k === 'beam') {
        cx.save();
        cx.translate(px, py);
        cx.rotate(w.ang);
        var len = (w.len || 500) * SC;
        cx.globalAlpha = 0.18 + 0.22 * Math.abs(Math.sin(T * 14));
        cx.fillStyle = '#ff5a4a';
        cx.fillRect(-len / 2, -pr, len, pr * 2);
        cx.globalAlpha = 0.85;
        cx.fillStyle = '#ffd0c0';
        cx.fillRect(-len / 2, -2, len, 4);
        cx.restore();
        cx.globalAlpha = 1;
        continue;
      }
      if (w.k === 'dashline') {
        cx.globalAlpha = 0.4;
        cx.strokeStyle = '#ff6b57';
        cx.lineWidth = 3 * SC;
        cx.setLineDash([10 * SC, 8 * SC]);
        cx.beginPath();
        cx.moveTo(sx(w.ax || w.x), sy(w.ay || w.y));
        cx.lineTo(px, py);
        cx.stroke();
        cx.setLineDash([]);
        cx.globalAlpha = 1;
        continue;
      }
      if (w.k === 'magma') {
        cx.globalAlpha = 0.35 + 0.15 * Math.sin(T * 8 + i);
        cx.fillStyle = '#ff7a3d';
        cx.beginPath(); cx.ellipse(px, py, pr, pr * 0.7, 0, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 0.8; cx.fillStyle = '#ffd166';
        cx.beginPath(); cx.ellipse(px, py, pr * 0.45, pr * 0.3, 0, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
        continue;
      }
      // 원형 예고: 테두리 → 채워지는 원
      var fill = Math.max(0, Math.min(1, k));
      cx.globalAlpha = 0.16;
      cx.fillStyle = '#ff4d3d';
      cx.beginPath(); cx.ellipse(px, py, pr, pr * 0.82, 0, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = 0.55;
      cx.strokeStyle = '#ff8f7a';
      cx.lineWidth = 2 * SC;
      cx.beginPath(); cx.ellipse(px, py, pr, pr * 0.82, 0, 0, Math.PI * 2); cx.stroke();
      cx.globalAlpha = 0.5;
      cx.fillStyle = '#ff4d3d';
      cx.beginPath(); cx.ellipse(px, py, pr * fill, pr * 0.82 * fill, 0, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = 1;
    }
  }

  /* ---------------- 픽업 ---------------- */
  function drawPickups(S) {
    for (var i = 0; i < S.pickups.length; i++) {
      var k = S.pickups[i];
      var px = sx(k.x), py = sy(k.y);
      if (px < -30 || px > W + 30 || py < -30 || py > H + 30) continue;
      if (k.k === 'coin') {
        var bob = Math.sin(k.t * 5) * 1.5 * SC;
        cx.globalAlpha = .9;
        cx.fillStyle = '#7a5a12';
        cx.beginPath(); cx.ellipse(px, py + 3 * SC, 5.4 * SC, 2.2 * SC, 0, 0, Math.PI * 2); cx.fill();
        cx.fillStyle = '#ffd166';
        cx.fillRect(px - 3 * SC, py - 4 * SC + bob, 6 * SC, 6 * SC);
        cx.fillStyle = '#b9822e';
        cx.fillRect(px - 1 * SC, py - 3 * SC + bob, 2 * SC, 4 * SC);
        cx.globalAlpha = 1;
      } else if (k.k === 'heal') {
        var bb = Math.sin(k.t * 5) * 1.5 * SC;
        cx.globalAlpha = .25; cx.fillStyle = '#8ef0b0';
        cx.beginPath(); cx.arc(px, py, 11 * SC, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
        cx.fillStyle = '#0b3b26';
        cx.fillRect(px - 7 * SC, py - 7 * SC + bb, 14 * SC, 14 * SC);
        cx.fillStyle = '#8ef0b0';
        cx.fillRect(px - 5 * SC, py - 2 * SC + bb, 10 * SC, 4 * SC);
        cx.fillRect(px - 2 * SC, py - 5 * SC + bb, 4 * SC, 10 * SC);
      } else if (k.k === 'chest') {
        var s2 = (30 + Math.sin(k.t * 4) * 3) * SC;
        cx.globalAlpha = .25;
        cx.fillStyle = '#ffd166';
        cx.beginPath(); cx.arc(px, py, s2 * 1.2, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
        drawShipSprite('chest', k.x, k.y, Math.sin(k.t) * 0.08, 30, 1, 0, null);
      }
    }
  }

  /* ---------------- 보스 ---------------- */
  function drawBoss(S) {
    var b = S.boss; if (!b) return;
    var wob = Math.sin(T * 1.6) * 0.02;
    shadow(b.x, b.y, b.r * 1.5, 0.3);
    if (b.kind === 'ghost') {
      // 잔상
      cx.globalAlpha = .22;
      drawShipSprite(b.sprite || b.def.sprite, b.x - Math.cos(b.angle) * 40, b.y - Math.sin(b.angle) * 40, b.angle, b.w, 1, 0, '#7bffd8');
      cx.globalAlpha = 1;
    }
    drawShipSprite(b.def.sprite, b.x, b.y, b.angle + wob, b.w, b.dead ? Math.max(0, b.sinkT / 0.9) : 1, b.hitT, b.kind === 'ghost' ? null : null);
    if (b.kind === 'ghost') {
      // 푸른 불꽃
      for (var i = 0; i < 3; i++) {
        var a = T * 1.5 + i * 2.1;
        cx.globalAlpha = .4;
        cx.fillStyle = '#7bffd8';
        cx.fillRect(sx(b.x + Math.cos(a) * b.r) - 2, sy(b.y + Math.sin(a) * b.r * .7) - 8 + Math.sin(T * 3 + i) * 3, 3, 7);
      }
      cx.globalAlpha = 1;
    }
  }

  /* ---------------- 배 ---------------- */
  function drawPlayer(S) {
    var p = S.player; if (!p) return;
    var S2 = SC;
    // 현측 사거리 부채꼴 (옅은 호선만)
    if (S.wep.broadside) {
      cx.save();
      var px = sx(p.x), py = sy(p.y);
      cx.translate(px, py);
      cx.rotate(p.angle);
      [-1, 1].forEach(function (side) {
        var base = side > 0 ? 0 : Math.PI;
        cx.globalAlpha = 0.30;
        cx.strokeStyle = '#ffdf8a';
        cx.lineWidth = 3.2;
        cx.beginPath();
        cx.arc(0, 0, p.r * 1.55, base - 0.72, base + 0.72);
        cx.stroke();
        cx.globalAlpha = 0.75;
        cx.fillStyle = '#ffe6a0';
        for (var q = -1; q <= 1; q++) {
          var aa = base + q * 0.42;
          cx.fillRect(Math.cos(aa) * p.r * 1.55 - 1.6, Math.sin(aa) * p.r * 1.55 - 1.6, 3.2, 3.2);
        }
      });
      cx.restore();
      cx.globalAlpha = 1;
    }
    shadow(p.x, p.y, p.r * 1.2, 0.26);
    var bob = Math.sin(T * 2.4 + p.bob) * 0.6;
    var sp = p.ramT > 0 ? p.sprite : p.sprite;
    drawShipSprite(p.sprite, p.x, p.y + bob, p.angle, D.hullFor(S.level).w * 1.5 * (p.ramT > 0 ? 1.03 : 1), 1, p.hurtT, null);
    if (p.ramT > 0) {
      cx.globalAlpha = .5;
      drawShipSprite(p.sprite, p.x - Math.cos(p.angle) * 26, p.y - Math.sin(p.angle) * 26, p.angle, D.hullFor(S.level).w * 1.35, .5, 0, '#ffe6a0');
      cx.globalAlpha = 1;
    }
    // 무적 깜빡임
    if (p.invuln > 0 && p.ramT <= 0) {
      cx.globalAlpha = .35 + .25 * Math.sin(T * 24);
      drawShipSprite(p.sprite, p.x, p.y, p.angle, D.hullFor(S.level).w * 1.5, 1, 0, '#ffffff');
      cx.globalAlpha = 1;
    }
    // 화염 방사선: 부채꼴 그라디언트 + 흔들리는 불티
    if (S.wep.flame) {
      var len = (110 + 15 * S.wep.flame) * SC;
      var px2 = sx(p.x), py2 = sy(p.y);
      var fl = .82 + .18 * Math.sin(T * 22);
      cx.save();
      cx.translate(px2, py2);
      cx.rotate(p.angle);
      cx.globalCompositeOperation = 'lighter';
      var fg = cx.createLinearGradient(0, 0, len, 0);
      fg.addColorStop(0, 'rgba(255, 96, 20, ' + (0.80 * fl).toFixed(2) + ')');
      fg.addColorStop(0.3, 'rgba(232, 64, 12, ' + (0.46 * fl).toFixed(2) + ')');
      fg.addColorStop(0.65, 'rgba(150, 34, 8, ' + (0.20 * fl).toFixed(2) + ')');
      fg.addColorStop(1, 'rgba(60, 12, 4, 0)');
      cx.fillStyle = fg;
      cx.beginPath();
      cx.moveTo(0, 0);
      cx.arc(0, 0, len, -0.5, 0.5);
      cx.closePath();
      cx.fill();
      cx.fillStyle = 'rgba(255, 176, 50, ' + (0.55 * fl).toFixed(2) + ')';
      cx.beginPath();
      cx.moveTo(0, 0);
      cx.arc(0, 0, len * 0.42, -0.28, 0.28);
      cx.closePath();
      cx.fill();
      cx.fillStyle = 'rgba(255, 226, 130, ' + (0.55 * fl).toFixed(2) + ')';
      cx.beginPath();
      cx.moveTo(0, 0);
      cx.arc(0, 0, len * 0.2, -0.3, 0.3);
      cx.closePath();
      cx.fill();
      cx.restore();
      cx.globalAlpha = 1;
    }
  }

  function drawEscorts(S) {
    for (var i = 0; i < S.escorts.length; i++) {
      var e = S.escorts[i];
      shadow(e.x, e.y, 12, .2);
      drawShipSprite('escort', e.x, e.y, e.angle, 34, 1, 0, null);
    }
  }

  function drawEnemies(S) {
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.spawnT > 0) {
        var a = 1 - e.spawnT / 0.8;
        cx.globalAlpha = 0.5;
        cx.strokeStyle = '#ff8f7a';
        cx.lineWidth = 2;
        var pr = (30 + (1 - a) * 40) * SC;
        cx.beginPath(); cx.arc(sx(e.x), sy(e.y), pr, 0, Math.PI * 2); cx.stroke();
        cx.globalAlpha = 1;
      }
      var alpha = e.dead ? Math.max(0, e.sinkT / 0.9) : 1;
      shadow(e.x, e.y, e.r, .2 * alpha);
      var tint = e.tint || (e.burn > 0 ? '#ff9a5a' : null);
      if (e.elite) {
        cx.globalAlpha = .30;
        cx.fillStyle = '#ffd166';
        cx.beginPath(); cx.ellipse(sx(e.x), sy(e.y), e.r * 1.5 * SC, e.r * 1.1 * SC, 0, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
      }
      drawShipSprite(e.def.sprite, e.x, e.y, e.angle, e.w * 1.25, alpha, e.hitT, tint);
      // 화공선 점화 예고
      if (e.kind === 'fire' && e.fuse > 0.35 && !e.exploded) {
        cx.globalAlpha = .4 + .4 * Math.sin(T * 20);
        cx.fillStyle = '#ff5a3a';
        cx.beginPath(); cx.arc(sx(e.x), sy(e.y), e.r * 2.2 * SC, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
      }
      // 체력 바 (피해 입은 적)
      if (e.hp < e.maxHp && !e.dead) {
        var bw = Math.max(22, e.w * 0.72) * SC;
        var bx = sx(e.x) - bw / 2, by = sy(e.y) - e.w * 0.32 * SC - 8;
        cx.fillStyle = 'rgba(6,14,24,.7)'; cx.fillRect(bx, by, bw, 4);
        cx.fillStyle = e.elite ? '#ffd166' : '#ff6b57';
        cx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 4);
      }
    }
  }

  /* ---------------- 탄 ---------------- */
  function drawBullets(S) {
    for (var i = 0; i < S.bullets.length; i++) {
      var b = S.bullets[i];
      var px = sx(b.x), py = sy(b.y);
      if (b.k === 'harpoon') {
        cx.save();
        cx.translate(px, py);
        cx.rotate(Math.atan2(b.vy, b.vx));
        cx.fillStyle = '#c7b6ff';
        cx.fillRect(-10 * SC, -1.5 * SC, 18 * SC, 3 * SC);
        cx.fillStyle = '#f6fbff';
        cx.beginPath();
        cx.moveTo(14 * SC, 0); cx.lineTo(4 * SC, -5 * SC); cx.lineTo(4 * SC, 5 * SC);
        cx.closePath(); cx.fill();
        cx.restore();
        continue;
      }
      if (b.k === 'hellfire') {
        cx.globalAlpha = .4;
        cx.fillStyle = '#ff7a3d';
        cx.beginPath(); cx.arc(px, py, b.r * 2.4 * SC, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
        cx.fillStyle = '#ffd166';
        cx.fillRect(px - b.r * SC, py - b.r * SC, b.r * 2 * SC, b.r * 2 * SC);
        continue;
      }
      // 궤적
      if (b.trail && b.trail.length > 1) {
        cx.globalAlpha = .35;
        cx.strokeStyle = b.k === 'gatling' ? '#ffe08a' : '#ffffff';
        cx.lineWidth = 1.6 * SC;
        cx.beginPath();
        cx.moveTo(sx(b.trail[0][0]), sy(b.trail[0][1]));
        for (var t = 1; t < b.trail.length; t++) cx.lineTo(sx(b.trail[t][0]), sy(b.trail[t][1]));
        cx.lineTo(px, py);
        cx.stroke();
        cx.globalAlpha = 1;
      }
      cx.fillStyle = '#2a1a08';
      cx.beginPath(); cx.arc(px, py + 1.5 * SC, b.r * 1.1 * SC, 0, Math.PI * 2); cx.fill();
      cx.fillStyle = b.k === 'escort' ? '#8ef0b0' : '#ffe9b0';
      cx.beginPath(); cx.arc(px, py, b.r * SC, 0, Math.PI * 2); cx.fill();
      cx.fillStyle = '#ffffff';
      cx.fillRect(px - 1, py - 1, 1.6 * SC, 1.6 * SC);
    }
    for (var j = 0; j < S.ebullets.length; j++) {
      var e = S.ebullets[j];
      var ex = sx(e.x), ey = sy(e.y);
      var col = e.k === 'ink' ? '#5b3d8f' : e.k === 'lava' ? '#ff7a3d' : e.k === 'frost' ? '#8ce0ff' : '#ff8f7a';
      cx.globalAlpha = .34;
      cx.fillStyle = col;
      cx.beginPath(); cx.arc(ex, ey, e.r * 2 * SC, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = 1;
      cx.fillStyle = '#241018';
      cx.beginPath(); cx.arc(ex, ey + 1.5 * SC, e.r * 1.05 * SC, 0, Math.PI * 2); cx.fill();
      cx.fillStyle = col;
      cx.beginPath(); cx.arc(ex, ey, e.r * SC, 0, Math.PI * 2); cx.fill();
      cx.fillStyle = '#fff';
      cx.fillRect(ex - 1.2 * SC, ey - 1.2 * SC, 2.4 * SC, 2.4 * SC);
    }
  }

  /* ---------------- FX 본체 ---------------- */
  function drawFx(S) {
    for (var i = 0; i < S.fx.length; i++) {
      var f = S.fx[i];
      var k = f.life / f.max;
      var px = sx(f.x), py = sy(f.y);
      if (px < -80 || px > W + 80 || py < -80 || py > H + 80) continue;
      cx.globalAlpha = Math.max(0, k);
      if (f.k === 'wake') {
        cx.fillStyle = '#e9fbff';
        cx.globalAlpha *= 0.18;
        cx.beginPath();
        cx.ellipse(px, py, f.r * SC * (1.5 - k * 0.5), f.r * SC * 0.42, f.ang || 0, 0, Math.PI * 2);
        cx.fill();
      } else if (f.k === 'foam') {
        cx.fillStyle = '#e9fbff';
        cx.fillRect(px - f.r * SC / 2, py - f.r * SC / 2, f.r * SC, f.r * SC);
      } else if (f.k === 'spark') {
        cx.fillStyle = f.c || '#fff';
        cx.fillRect(px - f.r * SC / 2, py - f.r * SC / 2, f.r * SC, f.r * SC);
      } else if (f.k === 'wood') {
        cx.save(); cx.translate(px, py); cx.rotate(f.rot || 0);
        cx.fillStyle = '#b98a52';
        cx.fillRect(-f.r * SC, -1.4 * SC, f.r * 2 * SC, 2.8 * SC);
        cx.restore();
      } else if (f.k === 'smoke') {
        cx.globalAlpha *= 0.4;
        cx.fillStyle = f.c || '#dfe7ea';
        cx.beginPath(); cx.arc(px, py, f.r * SC * (2 - k), 0, Math.PI * 2); cx.fill();
      } else if (f.k === 'ring') {
        cx.globalAlpha *= 0.8;
        cx.strokeStyle = f.c;
        cx.lineWidth = 3 * SC * k + 1;
        cx.beginPath(); cx.arc(px, py, f.r * SC * (1.25 - k), 0, Math.PI * 2); cx.stroke();
      } else if (f.k === 'muzzle') {
        cx.save(); cx.translate(px, py); cx.rotate(f.ang || 0);
        cx.fillStyle = f.c || '#ffe6a0';
        cx.beginPath();
        cx.moveTo(0, 0); cx.lineTo(14 * SC, -7 * SC); cx.lineTo(22 * SC, 0); cx.lineTo(14 * SC, 7 * SC);
        cx.closePath(); cx.fill();
        cx.restore();
      } else if (f.k === 'fire') {
        cx.fillStyle = f.c;
        cx.beginPath(); cx.arc(px, py, f.r * SC * k + 1, 0, Math.PI * 2); cx.fill();
      } else if (f.k === 'bolt') {
        var x2 = sx(f.x2), y2 = sy(f.y2);
        cx.strokeStyle = f.c; cx.lineWidth = 2.4 * SC;
        cx.beginPath();
        cx.moveTo(px, py);
        var segs = 4;
        for (var s = 1; s < segs; s++) {
          var tt = s / segs;
          cx.lineTo(px + (x2 - px) * tt + (Math.random() - .5) * 16, py + (y2 - py) * tt + (Math.random() - .5) * 16);
        }
        cx.lineTo(x2, y2);
        cx.stroke();
      } else if (f.k === 'text') {
        cx.globalAlpha = Math.max(0, k);
        cx.font = 'bold ' + Math.round(12 * Math.max(.8, SC)) + 'px Galmuri11, monospace';
        cx.textAlign = 'center';
        cx.fillStyle = '#04121e';
        cx.fillText(f.text, px + 1, py + 1);
        cx.fillStyle = f.c;
        cx.fillText(f.text, px, py);
        cx.textAlign = 'left';
      }
      cx.globalAlpha = 1;
    }
  }

  /* ---------------- 화면 가장자리 적 표시 ---------------- */
  function drawEdgeMarkers(S) {
    var p = S.player; if (!p) return;
    var list = [];
    if (S.boss && !S.boss.dead) list.push({ e: S.boss, boss: true });
    for (var i = 0; i < S.enemies.length; i++) {
      var e = S.enemies[i];
      if (e.dead) continue;
      var d = D.dist(p.x, p.y, e.x, e.y);
      if (d < 380) continue;
      list.push({ e: e });
      if (list.length > 6) break;
    }
    for (var j = 0; j < list.length; j++) {
      var en = list[j].e;
      var ex = sx(en.x), ey = sy(en.y);
      if (ex > 8 && ex < W - 8 && ey > 8 && ey < H - 8) continue;
      var ang = Math.atan2(en.y - p.y, en.x - p.x);
      var cx0 = W / 2, cy0 = H / 2;
      var rad = Math.min(W, H) * 0.44;
      var mx = cx0 + Math.cos(ang) * rad, my = cy0 + Math.sin(ang) * rad;
      cx.save();
      cx.translate(mx, my); cx.rotate(ang);
      cx.globalAlpha = list[j].boss ? .95 : .6;
      cx.fillStyle = list[j].boss ? '#ff6b57' : '#ffb199';
      cx.beginPath(); cx.moveTo(6, 0); cx.lineTo(-5, -5); cx.lineTo(-5, 5); cx.closePath(); cx.fill();
      cx.restore();
      cx.globalAlpha = 1;
    }
  }

  /* ---------------- 메인 ---------------- */
  function render() {
    reset();
    T += 1 / 60;
    var S = G.state;
    if (!S) { cx.fillStyle = '#061626'; cx.fillRect(0, 0, W, H); return; }
    var zone = D.ZONES[S.zone % 3];
    var showWorld = S.screen === 'play' || S.screen === 'level' || S.screen === 'pause' || S.screen === 'result';
    if (!showWorld) {
      cx.fillStyle = '#061626';
      cx.fillRect(0, 0, W, H);
      return;
    }
    cx.save();
    cx.scale(DPR, DPR);
    drawSea(zone, T);
    drawRocks(S);
    drawWarns(S);
    drawPickups(S);
    drawBoss(S);
    drawEnemies(S);
    drawEscorts(S);
    drawPlayer(S);
    drawBullets(S);
    drawFx(S);
    drawEdgeMarkers(S);
    // 피격 붉은 비네트
    if (S.dmgFlash > 0) {
      cx.globalAlpha = Math.min(.45, S.dmgFlash * 1.6);
      var g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.72);
      g.addColorStop(0, 'rgba(255,60,40,0)');
      g.addColorStop(1, 'rgba(255,40,30,1)');
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      cx.globalAlpha = 1;
    }
    cx.restore();
    // 플로팅 조이스틱 (화면 좌표)
    var j = window.UI && UI.joy;
    if (j && j.active) {
      cx.save();
      cx.scale(DPR, DPR);
      var len = Math.min(j.len, 56);
      var jx = j.ax + j.dx * len, jy = j.ay + j.dy * len;
      cx.globalAlpha = .20; cx.fillStyle = '#cfe9f7';
      cx.beginPath(); cx.arc(j.ax, j.ay, 44, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = .38; cx.strokeStyle = '#eaf7ff'; cx.lineWidth = 2;
      cx.beginPath(); cx.arc(j.ax, j.ay, 44, 0, Math.PI * 2); cx.stroke();
      cx.globalAlpha = .9; cx.fillStyle = '#ffd166';
      cx.beginPath(); cx.arc(jx, jy, 16, 0, Math.PI * 2); cx.fill();
      cx.strokeStyle = '#6b4d12'; cx.lineWidth = 2;
      cx.beginPath(); cx.arc(jx, jy, 16, 0, Math.PI * 2); cx.stroke();
      cx.restore();
    }
  }

  function frame(ts) {
    if (!cv) init();
    render();
  }

  return { init: init, resize: resize, frame: frame, render: render, reset: reset, view: view,
    get W() { return W; }, get H() { return H; }, get scale() { return SC; } };
})();
