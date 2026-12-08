/* ===================================================================
   IRON SAILS — sprites.js
   아트 로더(회전 스프라이트) · 코드 픽셀 아이콘 · 바다 텍스처
   =================================================================== */
'use strict';

var SP = (function () {
  var A = {};          // name -> Image
  var ready = 0, total = 0;
  var loaded = false;

  function load(cb) {
    var src = window.IS_ASSETS || {};
    var names = Object.keys(src);
    total = names.length;
    if (!total) { loaded = true; if (cb) cb(); return; }
    names.forEach(function (n) {
      var im = new Image();
      im.onload = function () { ready++; if (ready >= total) { loaded = true; if (cb) cb(); } };
      im.onerror = function () { ready++; if (ready >= total) { loaded = true; if (cb) cb(); } };
      im.src = src[n];
      A[n] = im;
    });
  }

  function get(n) { return A[n]; }

  /* 중심 기준, width 기준 비율 유지, 회전 */
  function draw(ctx, name, x, y, angle, w, alpha) {
    var im = A[name];
    if (!im || !im.width) return;
    var h = w * im.height / im.width;
    ctx.save();
    if (alpha != null) ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  /* ---------------- 코드 픽셀 아이콘 (16 그리드) ---------------- */
  var PAL = {
    ink: '#141c2b', wood: '#8a5a32', wood2: '#b98a52', gold: '#ffd166', gold2: '#b9822e',
    steel: '#c8d3e3', steel2: '#7d8ba1', red: '#ff6b57', blue: '#8ce0ff', green: '#8ef0b0',
    white: '#f6fbff', purple: '#b7a6ff', pink: '#ff8fb1', orange: '#ffab6e', dark: '#243046',
    fire: '#ff7a3d', fire2: '#ffe08a'
  };

  function px(ctx, x, y, w, h, c, s) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x * s), Math.round(y * s), Math.ceil(w * s), Math.ceil(h * s));
  }

  /* 각 아이콘: 16x16 좌표계에 사각형으로 그린다 */
  var ICON_DRAW = {
    cannon: function (ctx, s) {
      px(ctx, 1, 9, 3, 5, PAL.ink, s); px(ctx, 2, 10, 2, 3, PAL.wood2, s);
      px(ctx, 3, 7, 9, 5, PAL.ink, s); px(ctx, 4, 8, 8, 3, PAL.steel2, s);
      px(ctx, 10, 7, 4, 5, PAL.ink, s); px(ctx, 11, 8, 3, 3, PAL.steel, s);
      px(ctx, 13, 9, 2, 1, PAL.gold, s); px(ctx, 1, 12, 3, 2, PAL.wood, s);
      px(ctx, 12, 12, 3, 3, PAL.ink, s); px(ctx, 13, 13, 1, 1, PAL.wood2, s);
      px(ctx, 5, 4, 4, 2, PAL.gold, s);
    },
    swivel: function (ctx, s) {
      px(ctx, 6, 3, 4, 4, PAL.ink, s); px(ctx, 7, 4, 2, 2, PAL.steel, s);
      px(ctx, 7, 7, 2, 6, PAL.steel2, s);
      px(ctx, 3, 11, 10, 3, PAL.ink, s); px(ctx, 4, 12, 8, 1, PAL.wood2, s);
      px(ctx, 11, 2, 4, 2, PAL.gold, s); px(ctx, 13, 1, 2, 2, PAL.steel, s);
      px(ctx, 2, 5, 2, 2, PAL.blue, s); px(ctx, 12, 6, 2, 2, PAL.blue, s);
    },
    harpoon: function (ctx, s) {
      px(ctx, 2, 12, 3, 3, PAL.ink, s); px(ctx, 3, 13, 1, 1, PAL.purple, s);
      px(ctx, 4, 11, 2, 2, PAL.steel2, s); px(ctx, 6, 9, 2, 2, PAL.steel, s);
      px(ctx, 8, 7, 2, 2, PAL.steel2, s); px(ctx, 10, 5, 2, 2, PAL.steel, s);
      px(ctx, 11, 2, 2, 4, PAL.purple, s); px(ctx, 12, 1, 3, 2, PAL.white, s);
      px(ctx, 9, 3, 2, 2, PAL.purple, s); px(ctx, 13, 6, 2, 2, PAL.purple, s);
      px(ctx, 5, 5, 2, 2, PAL.blue, s);
    },
    mortar: function (ctx, s) {
      px(ctx, 3, 9, 10, 5, PAL.ink, s); px(ctx, 4, 10, 8, 3, PAL.wood, s);
      px(ctx, 5, 4, 6, 6, PAL.ink, s); px(ctx, 6, 3, 4, 2, PAL.steel2, s);
      px(ctx, 6, 5, 4, 3, PAL.steel, s); px(ctx, 7, 6, 2, 1, PAL.ink, s);
      px(ctx, 6, 1, 4, 2, PAL.orange, s); px(ctx, 7, 0, 2, 1, PAL.fire2, s);
      px(ctx, 2, 11, 2, 2, PAL.wood2, s); px(ctx, 12, 11, 2, 2, PAL.wood2, s);
    },
    flame: function (ctx, s) {
      px(ctx, 6, 2, 4, 2, PAL.fire2, s); px(ctx, 5, 4, 4, 3, PAL.fire, s);
      px(ctx, 4, 6, 3, 4, PAL.fire, s); px(ctx, 7, 5, 4, 5, PAL.fire, s);
      px(ctx, 3, 9, 8, 4, PAL.fire, s); px(ctx, 6, 10, 3, 3, PAL.fire2, s);
      px(ctx, 2, 12, 12, 2, PAL.ink, s); px(ctx, 8, 3, 2, 3, PAL.white, s);
    },
    escort: function (ctx, s) {
      px(ctx, 2, 8, 12, 4, PAL.ink, s); px(ctx, 3, 9, 10, 2, PAL.wood2, s);
      px(ctx, 4, 5, 8, 3, PAL.white, s); px(ctx, 7, 3, 2, 6, PAL.wood, s);
      px(ctx, 3, 11, 10, 1, PAL.wood, s); px(ctx, 13, 9, 2, 2, PAL.gold, s);
      px(ctx, 5, 2, 2, 2, PAL.green, s);
    },
    powder: function (ctx, s) {
      px(ctx, 3, 5, 10, 8, PAL.ink, s); px(ctx, 4, 6, 8, 6, PAL.wood, s);
      px(ctx, 4, 7, 8, 1, PAL.wood2, s); px(ctx, 4, 10, 8, 1, PAL.wood2, s);
      px(ctx, 2, 7, 12, 2, PAL.steel2, s); px(ctx, 7, 2, 2, 3, PAL.gold, s);
      px(ctx, 6, 1, 4, 2, PAL.gold, s);
    },
    gunner: function (ctx, s) {
      px(ctx, 4, 2, 8, 2, PAL.ink, s); px(ctx, 3, 4, 10, 2, PAL.ink, s);
      px(ctx, 2, 6, 12, 6, PAL.ink, s); px(ctx, 3, 7, 10, 4, PAL.blue, s);
      px(ctx, 7, 6, 2, 3, PAL.white, s); px(ctx, 8, 8, 3, 2, PAL.white, s);
      px(ctx, 6, 12, 4, 2, PAL.ink, s);
    },
    sail: function (ctx, s) {
      px(ctx, 7, 1, 2, 14, PAL.wood, s);
      px(ctx, 3, 3, 4, 3, PAL.white, s); px(ctx, 3, 6, 4, 3, PAL.white, s);
      px(ctx, 9, 3, 4, 3, PAL.white, s); px(ctx, 9, 6, 4, 3, PAL.white, s);
      px(ctx, 4, 9, 2, 2, PAL.steel2, s); px(ctx, 10, 9, 2, 2, PAL.steel2, s);
      px(ctx, 3, 13, 10, 2, PAL.ink, s);
    },
    oak: function (ctx, s) {
      px(ctx, 2, 2, 12, 12, PAL.ink, s); px(ctx, 3, 3, 10, 10, PAL.wood, s);
      px(ctx, 3, 5, 10, 1, PAL.wood2, s); px(ctx, 3, 8, 10, 1, PAL.wood2, s);
      px(ctx, 3, 11, 10, 1, PAL.wood2, s); px(ctx, 6, 3, 1, 10, PAL.wood2, s);
      px(ctx, 11, 3, 1, 10, PAL.wood2, s);
    },
    magnet: function (ctx, s) {
      px(ctx, 3, 2, 3, 7, PAL.red, s); px(ctx, 10, 2, 3, 7, PAL.red, s);
      px(ctx, 3, 8, 10, 4, PAL.red, s); px(ctx, 4, 9, 8, 2, PAL.pink, s);
      px(ctx, 3, 2, 3, 2, PAL.steel, s); px(ctx, 10, 2, 3, 2, PAL.steel, s);
      px(ctx, 3, 12, 3, 2, PAL.steel, s); px(ctx, 10, 12, 3, 2, PAL.steel, s);
      px(ctx, 6, 5, 4, 2, PAL.gold, s);
    },
    ramplate: function (ctx, s) {
      px(ctx, 2, 4, 3, 10, PAL.ink, s); px(ctx, 3, 5, 2, 8, PAL.steel2, s);
      px(ctx, 4, 5, 6, 2, PAL.steel, s); px(ctx, 4, 9, 6, 2, PAL.steel, s);
      px(ctx, 9, 4, 3, 2, PAL.white, s); px(ctx, 10, 7, 4, 2, PAL.white, s);
      px(ctx, 9, 10, 3, 2, PAL.white, s); px(ctx, 12, 6, 2, 4, PAL.gold, s);
    },
    coin: function (ctx, s) {
      px(ctx, 4, 2, 8, 12, PAL.ink, s); px(ctx, 5, 3, 6, 10, PAL.gold, s);
      px(ctx, 6, 4, 4, 8, PAL.gold2, s); px(ctx, 7, 5, 2, 6, PAL.gold, s);
      px(ctx, 6, 1, 4, 1, PAL.ink, s);
      px(ctx, 2, 5, 2, 6, PAL.gold, s); px(ctx, 12, 5, 2, 6, PAL.gold, s);
    },
    level: function (ctx, s) {
      px(ctx, 6, 1, 4, 4, PAL.gold, s); px(ctx, 1, 5, 14, 3, PAL.gold, s);
      px(ctx, 3, 8, 4, 4, PAL.gold, s); px(ctx, 9, 8, 4, 4, PAL.gold, s);
      px(ctx, 2, 12, 3, 2, PAL.gold2, s); px(ctx, 11, 12, 3, 2, PAL.gold2, s);
      px(ctx, 7, 4, 2, 2, PAL.white, s);
    },
    skull: function (ctx, s) {
      px(ctx, 3, 3, 10, 8, PAL.white, s); px(ctx, 4, 11, 8, 3, PAL.white, s);
      px(ctx, 5, 6, 2, 3, PAL.ink, s); px(ctx, 9, 6, 2, 3, PAL.ink, s);
      px(ctx, 7, 9, 2, 2, PAL.ink, s); px(ctx, 5, 4, 2, 1, PAL.steel2, s);
      px(ctx, 5, 13, 1, 2, PAL.ink, s); px(ctx, 8, 13, 1, 2, PAL.ink, s); px(ctx, 10, 13, 1, 2, PAL.ink, s);
    },
    anchor: function (ctx, s) {
      px(ctx, 7, 1, 2, 11, PAL.steel, s); px(ctx, 5, 3, 6, 2, PAL.steel, s);
      px(ctx, 2, 9, 3, 2, PAL.steel, s); px(ctx, 11, 9, 3, 2, PAL.steel, s);
      px(ctx, 2, 7, 2, 3, PAL.steel, s); px(ctx, 12, 7, 2, 3, PAL.steel, s);
      px(ctx, 4, 11, 8, 3, PAL.steel, s); px(ctx, 3, 13, 2, 2, PAL.steel, s); px(ctx, 11, 13, 2, 2, PAL.steel, s);
      px(ctx, 6, 1, 4, 2, PAL.steel2, s);
    }
  };

  function iconCanvas(icon, size) {
    var c = document.createElement('canvas');
    c.width = c.height = 16;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    var f = ICON_DRAW[icon] || ICON_DRAW.cannon;
    ctx.save(); f(ctx, 1); ctx.restore();
    return c;
  }
  function iconData(icon, size) {
    var c = iconCanvas(icon, 16);
    return c.toDataURL();
  }

  /* ---------------- 바다 텍스처 ---------------- */
  var seaCache = {};
  function seaTile(zone, seed) {
    var key = 's' + seed + zone.sea;
    if (seaCache[key]) return seaCache[key];
    var S = 96, c = document.createElement('canvas');
    c.width = c.height = S;
    var x = c.getContext('2d');
    x.fillStyle = zone.sea; x.fillRect(0, 0, S, S);
    var rnd = (function (a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(seed * 7919 + 13);
    // 큰 얼룩
    for (var i = 0; i < 26; i++) {
      var gx = rnd() * S, gy = rnd() * S, gw = 8 + rnd() * 26, gh = 4 + rnd() * 8;
      x.globalAlpha = 0.10 + rnd() * 0.12;
      x.fillStyle = rnd() < 0.55 ? zone.sea2 : zone.foam;
      x.fillRect(gx | 0, gy | 0, gw | 0, gh | 0);
    }
    // 잔물결 픽셀
    for (var j = 0; j < 70; j++) {
      var wx = (rnd() * S) | 0, wy = (rnd() * S) | 0;
      x.globalAlpha = 0.16 + rnd() * 0.2;
      x.fillStyle = zone.foam;
      x.fillRect(wx, wy, 2 + ((rnd() * 3) | 0), 1);
    }
    x.globalAlpha = 1;
    seaCache[key] = c;
    return c;
  }

  function iconSrc(id) {
    var im = A['ic_' + id];
    if (im && im.src) return im.src;
    return iconData(id, 16);
  }

  /* 도감용 해역 칩 — 해색·물결·섬 실루엣 */
  var zoneChipCache = {};
  function zoneChip(zi) {
    var k = zi % 3;
    if (zoneChipCache[k]) return zoneChipCache[k];
    var z = D.ZONES[k];
    var c = document.createElement('canvas'); c.width = c.height = 32;
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = z.sea; x.fillRect(0, 0, 32, 32);
    x.fillStyle = z.sea2; x.fillRect(0, 20, 32, 12);
    x.globalAlpha = .55; x.fillStyle = z.foam;
    x.fillRect(4, 10, 10, 2); x.fillRect(16, 16, 12, 2); x.fillRect(6, 25, 9, 2); x.fillRect(20, 6, 7, 2);
    x.globalAlpha = 1;
    x.fillStyle = 'rgba(4,20,26,0.62)';
    x.beginPath(); x.moveTo(2, 20); x.lineTo(9, 12); x.lineTo(17, 20); x.closePath(); x.fill();
    x.fillStyle = 'rgba(255,236,180,0.55)'; x.fillRect(24, 3, 2, 2);
    zoneChipCache[k] = c.toDataURL();
    return zoneChipCache[k];
  }

  return {
    load: load, get: get, draw: draw, iconCanvas: iconCanvas, iconData: iconData, iconSrc: iconSrc,
    seaTile: seaTile, PAL: PAL, zoneChip: zoneChip,
    get ready() { return loaded; }
  };
})();
