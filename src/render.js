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
  /* ---------------- 바다 ---------------- */
  var bedCache = {};
  function mulberry(a) {
    return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  /* 해저 타일 — 해역별 얕은 모래톱 / 용암 균열 / 유빙 그림자 */
  function bedTile(zi, v) {
    v = v || 0;
    var bk = zi + '_' + v;
    if (bedCache[bk]) return bedCache[bk];
    var S2 = 256, c = document.createElement('canvas');
    c.width = c.height = S2;
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    var rnd = mulberry((zi + 1) * 911 + 17 + v * 7919);
    if (zi % 3 === 0) {
      // 에메랄드 여울: 잔 모래톱 줄무늬 + 작은 산호 무리 + 해초
      for (var i = 0; i < 34; i++) {
        x.globalAlpha = 0.05 + rnd() * 0.07;
        x.fillStyle = rnd() < 0.35 ? '#bff6ef' : '#f2fffb';
        x.fillRect(rnd() * S2, rnd() * S2, 10 + rnd() * 30, 1 + rnd() * 2);
      }
      for (var k = 0; k < 9; k++) {
        var cx0 = 8 + rnd() * (S2 - 16), cy0 = 8 + rnd() * (S2 - 16);
        x.globalAlpha = .20 + rnd() * .12;
        x.fillStyle = ['#ff9dc0', '#ffc07a', '#c9a6ff'][k % 3];
        for (var b = 0; b < 4; b++) x.fillRect(cx0 + b * 2 - 4, cy0 - (b % 2) * 2, 2, 3 + (b % 3) * 2);
        x.globalAlpha = .16; x.fillStyle = '#5fc39a';
        x.fillRect(cx0 - 5, cy0 + 4, 1.5, 6); x.fillRect(cx0 - 2, cy0 + 4, 1.5, 8);
      }
    } else if (zi % 3 === 1) {
      // 화산 해협: 현무암 판 + 균열의 용암 빛
      for (var j = 0; j < 14; j++) {
        x.globalAlpha = .10 + rnd() * .08;
        x.fillStyle = rnd() < .4 ? '#1d0c08' : '#3a1a12';
        x.fillRect(rnd() * S2, rnd() * S2, 16 + rnd() * 52, 8 + rnd() * 22);
      }
      for (var r2 = 0; r2 < 4; r2++) {
        x.globalAlpha = .22 + rnd() * .18;
        x.strokeStyle = rnd() < .5 ? '#ff7a3d' : '#ffb066';
        x.lineWidth = 1;
        x.beginPath();
        var px = rnd() * S2, py = rnd() * S2;
        x.moveTo(px, py);
        for (var s2 = 0; s2 < 4; s2++) { px += (rnd() - .5) * 34; py += (rnd() - .5) * 26; x.lineTo(px, py); }
        x.stroke();
      }
      for (var e2 = 0; e2 < 8; e2++) { x.globalAlpha = .18; x.fillStyle = '#ffb066'; x.fillRect(rnd() * S2, rnd() * S2, 1.5, 1.5); }
    } else {
      // 유령해: 유빙 판 그림자 + 금 간 선
      for (var m = 0; m < 10; m++) {
        var ix = rnd() * S2, iy = rnd() * S2, iw = 18 + rnd() * 40, ih = 12 + rnd() * 26;
        x.globalAlpha = .08 + rnd() * .07;
        x.fillStyle = '#cdf2ff';
        x.beginPath(); x.moveTo(ix, iy); x.lineTo(ix + iw, iy + (rnd() - .5) * 8); x.lineTo(ix + iw * .8, iy + ih); x.lineTo(ix + iw * .2, iy + ih * .9); x.closePath(); x.fill();
        x.globalAlpha = .13; x.strokeStyle = '#eafcff'; x.lineWidth = 1;
        x.beginPath(); x.moveTo(ix + iw * .2, iy + 3); x.lineTo(ix + iw * .34, iy + ih * .8); x.lineTo(ix + iw * .6, iy + ih * .4); x.stroke();
      }
    }
    x.globalAlpha = 1;
    bedCache[bk] = c;
    return c;
  }

  /* 패럴럭스 해저 레이어 — 절반 해상도 오프스크린에 그려 한 번만 합성(픽셀 느낌 유지·비용 1/4) */
  var bedCv = null, bedCtx = null;
  function bedLayer(ctx2, S, p, alpha, t) {
    var worldTile = 330;
    var size = worldTile * SC;
    var drift = t * 2.2 * p;
    var gx0 = Math.floor((S.cam.x * p - (W / 2) / SC - drift) / worldTile) - 1;
    var gx1 = Math.ceil((S.cam.x * p + (W / 2) / SC - drift) / worldTile) + 1;
    var gy0 = Math.floor((S.cam.y * p - (H / 2) / SC) / worldTile) - 1;
    var gy1 = Math.ceil((S.cam.y * p + (H / 2) / SC) / worldTile) + 1;
    var zi = S.zone % 3;
    ctx2.globalAlpha = alpha;
    for (var gy = gy0; gy <= gy1; gy++) {
      for (var gx = gx0; gx <= gx1; gx++) {
        var px = W / 2 + (gx * worldTile - S.cam.x * p) * SC - drift * SC;
        var py = H / 2 + (gy * worldTile - S.cam.y * p) * SC;
        var v = Math.floor(hash(gx * 17.3 + gy * 9.1) * 3) % 3;
        ctx2.drawImage(bedTile(zi, v), px, py, size, size);
      }
    }
    ctx2.globalAlpha = 1;
  }

  function drawBedAll(S, t, bedA) {
    var bw = Math.max(2, Math.round(W / 2)), bh = Math.max(2, Math.round(H / 2));
    if (!bedCv) { bedCv = document.createElement('canvas'); bedCtx = bedCv.getContext('2d'); }
    if (bedCv.width !== bw || bedCv.height !== bh) { bedCv.width = bw; bedCv.height = bh; }
    bedCtx.setTransform(1, 0, 0, 1, 0, 0);
    bedCtx.clearRect(0, 0, bw, bh);
    bedCtx.imageSmoothingEnabled = false;
    bedCtx.setTransform(0.5 * SC, 0, 0, 0.5 * SC, 0, 0);
    bedLayer(bedCtx, S, 0.16, bedA * 0.42, t);
    bedLayer(bedCtx, S, 0.40, bedA * 0.72, t);
    bedCtx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalAlpha = 1;
    cx.drawImage(bedCv, 0, 0, W, H);
  }

  function drawDecor(S) {
    for (var i = 0; i < S.decor.length; i++) {
      var d = S.decor[i];
      var px = sx(d.x), py = sy(d.y), rad = 110 * d.s * SC;
      if (px < -rad || px > W + rad || py < -rad || py > H + rad) continue;
      if (d.kind === 'wreck') {
        var im = tinted('e_galleon', '#03121e');
        if (im) {
          var pw = 130 * d.s * SC, ph = pw * im.height / im.width;
          cx.save();
          cx.globalAlpha = .30;
          cx.translate(px, py); cx.rotate(d.rot);
          cx.drawImage(im, -pw / 2, -ph / 2, pw, ph);
          cx.restore();
          cx.globalAlpha = .10; cx.strokeStyle = '#eafcff'; cx.lineWidth = 2 * SC;
          cx.beginPath(); cx.ellipse(px, py + ph * .16, pw * .46, ph * .30, d.rot, 0, Math.PI * 2); cx.stroke();
          cx.globalAlpha = 1;
        }
      } else {
        var n = 8, pts = [];
        for (var k = 0; k < n; k++) {
          var aa = d.rot + k / n * Math.PI * 2;
          var rr = 34 * d.s * SC * (0.7 + hash(d.seed + k * 3.1) * 0.5);
          pts.push([px + Math.cos(aa) * rr, py + Math.sin(aa) * rr * .8]);
        }
        cx.globalAlpha = .22; cx.fillStyle = '#041a24';
        cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]);
        for (var k2 = 1; k2 < n; k2++) cx.lineTo(pts[k2][0], pts[k2][1]);
        cx.closePath(); cx.fill();
        cx.globalAlpha = .18; cx.fillStyle = S.zone % 3 === 1 ? '#8a2a12' : '#2f9a7a';
        for (var c2 = 0; c2 < 3; c2++) cx.fillRect(px - 8 * SC + c2 * 7 * SC, py - 4 * SC + c2 * 3 * SC, 5 * SC, 3 * SC);
        cx.globalAlpha = 1;
      }
    }
  }

  /* 해역 랜드마크 — 등대 암초 / 화산 연무 / 유빙 군락 (판정 없음, 낮은 대비) */
  function drawLandmarks(S, t) {
    for (var i = 0; i < S.landmarks.length; i++) {
      var L = S.landmarks[i];
      var px = sx(L.x), py = sy(L.y);
      if (px < -320 || px > W + 320 || py < -380 || py > H + 200) continue;
      var sc = SC * L.s;
      if (L.kind === 'lighthouse') {
        cx.globalAlpha = .10; cx.strokeStyle = '#eafcff'; cx.lineWidth = 2 * sc;
        cx.beginPath(); cx.ellipse(px, py + 8 * sc, 50 * sc, 21 * sc, 0, 0, Math.PI * 2); cx.stroke();
        // 암초 두 겹
        cx.globalAlpha = .95; cx.fillStyle = '#23323c';
        cx.beginPath();
        cx.moveTo(px - 44 * sc, py + 12 * sc); cx.lineTo(px - 30 * sc, py - 10 * sc);
        cx.lineTo(px - 12 * sc, py - 18 * sc); cx.lineTo(px + 10 * sc, py - 22 * sc);
        cx.lineTo(px + 30 * sc, py - 6 * sc); cx.lineTo(px + 46 * sc, py + 13 * sc);
        cx.closePath(); cx.fill();
        cx.fillStyle = '#33454f';
        cx.beginPath();
        cx.moveTo(px - 34 * sc, py + 9 * sc); cx.lineTo(px - 20 * sc, py - 10 * sc);
        cx.lineTo(px + 2 * sc, py - 16 * sc); cx.lineTo(px + 22 * sc, py - 3 * sc);
        cx.closePath(); cx.fill();
        // 등대 탑
        var tx = px, ty = py - 18 * sc, bh = 96 * sc, bw = 15 * sc, tw = 9 * sc;
        for (var bnd = 0; bnd < 4; bnd++) {
          var y0 = ty - bh * (bnd + 1) / 4, y1 = ty - bh * bnd / 4;
          var w0 = bw + (tw - bw) * (bnd + 1) / 4, w1 = bw + (tw - bw) * bnd / 4;
          cx.fillStyle = bnd % 2 ? '#e3dcc8' : '#b8554a';
          cx.beginPath();
          cx.moveTo(tx - w0, y0); cx.lineTo(tx + w0, y0); cx.lineTo(tx + w1, y1); cx.lineTo(tx - w1, y1);
          cx.closePath(); cx.fill();
          cx.globalAlpha = .25; cx.fillStyle = '#0c1a22';
          cx.fillRect(tx + w1 * .45, y1, w1 * .45, y1 - y0);
          cx.globalAlpha = .95;
        }
        // 문 · 창
        cx.fillStyle = '#3a2418';
        cx.fillRect(tx - 3 * sc, ty - 12 * sc, 6 * sc, 11 * sc);
        cx.fillStyle = '#ffd98a';
        cx.fillRect(tx - 1.6 * sc, ty - bh * 0.62, 3.2 * sc, 4 * sc);
        cx.fillRect(tx - 1.6 * sc, ty - bh * 0.38, 3.2 * sc, 4 * sc);
        // 난간 · 등실
        cx.fillStyle = '#1b2b34';
        cx.fillRect(tx - tw - 4 * sc, ty - bh - 3 * sc, (tw + 4 * sc) * 2, 3.4 * sc);
        cx.fillStyle = '#0f1f28';
        cx.fillRect(tx - tw, ty - bh - 13 * sc, tw * 2, 10 * sc);
        cx.fillStyle = '#22343e';
        cx.fillRect(tx - tw - 2 * sc, ty - bh - 16 * sc, (tw + 2 * sc) * 2, 3 * sc);
        // 불빛 + 회전 두 줄기
        var blink = .55 + .45 * Math.sin(t * 3.1 + L.seed);
        cx.globalCompositeOperation = 'lighter';
        var lg = cx.createRadialGradient(tx, ty - bh - 8 * sc, 0, tx, ty - bh - 8 * sc, 30 * sc);
        lg.addColorStop(0, 'rgba(255,236,170,' + (.5 * blink).toFixed(2) + ')');
        lg.addColorStop(1, 'rgba(255,200,90,0)');
        cx.fillStyle = lg;
        cx.beginPath(); cx.arc(tx, ty - bh - 8 * sc, 30 * sc, 0, Math.PI * 2); cx.fill();
        var la = t * 0.7 + L.seed;
        cx.globalAlpha = .09 + .05 * blink;
        cx.fillStyle = '#fff4c8';
        for (var sgn = -1; sgn <= 1; sgn += 2) {
          var a2 = la + (sgn > 0 ? 0 : Math.PI);
          cx.beginPath();
          cx.moveTo(tx, ty - bh - 8 * sc);
          cx.lineTo(tx + Math.cos(a2 - 0.05) * 230 * sc, ty - bh - 8 * sc + Math.sin(a2 - 0.05) * 46 * sc);
          cx.lineTo(tx + Math.cos(a2 + 0.05) * 230 * sc, ty - bh - 8 * sc + Math.sin(a2 + 0.05) * 46 * sc);
          cx.closePath(); cx.fill();
        }
        cx.globalAlpha = .95;
        cx.fillStyle = '#fff0b8';
        cx.fillRect(tx - 2 * sc, ty - bh - 10 * sc, 4 * sc, 4 * sc);
        cx.globalCompositeOperation = 'source-over';
      } else if (L.kind === 'volcano') {
        // 물빛 테두리
        cx.globalAlpha = .13; cx.strokeStyle = '#ffd9a8'; cx.lineWidth = 2.2 * sc;
        cx.beginPath(); cx.ellipse(px, py + 14 * sc, 66 * sc, 21 * sc, 0, 0, Math.PI * 2); cx.stroke();
        // 뒤쪽 능선 (어두운 실루엣, 들쭉날쭉)
        cx.globalAlpha = .95; cx.fillStyle = '#241a18';
        cx.beginPath();
        cx.moveTo(px - 84 * sc, py + 14 * sc);
        cx.lineTo(px - 70 * sc, py - 4 * sc);
        cx.lineTo(px - 58 * sc, py - 22 * sc);
        cx.lineTo(px - 50 * sc, py - 18 * sc);
        cx.lineTo(px - 38 * sc, py - 36 * sc);
        cx.lineTo(px - 30 * sc, py - 32 * sc);
        cx.lineTo(px - 18 * sc, py - 46 * sc);
        cx.lineTo(px - 9 * sc, py - 42 * sc);
        cx.lineTo(px - 2 * sc, py - 52 * sc);
        cx.lineTo(px + 6 * sc, py - 45 * sc);
        cx.lineTo(px + 18 * sc, py - 34 * sc);
        cx.lineTo(px + 28 * sc, py - 30 * sc);
        cx.lineTo(px + 40 * sc, py - 16 * sc);
        cx.lineTo(px + 62 * sc, py + 2 * sc);
        cx.lineTo(px + 82 * sc, py + 14 * sc);
        cx.closePath(); cx.fill();
        // 앞쪽 사면 (빛 받는 쪽)
        cx.fillStyle = '#4a332a';
        cx.beginPath();
        cx.moveTo(px - 76 * sc, py + 14 * sc);
        cx.lineTo(px - 44 * sc, py - 28 * sc);
        cx.lineTo(px - 26 * sc, py - 38 * sc);
        cx.lineTo(px - 12 * sc, py - 36 * sc);
        cx.lineTo(px - 2 * sc, py - 28 * sc);
        cx.lineTo(px + 14 * sc, py + 14 * sc);
        cx.closePath(); cx.fill();
        cx.fillStyle = '#5c4033';
        cx.beginPath();
        cx.moveTo(px - 42 * sc, py + 14 * sc);
        cx.lineTo(px - 22 * sc, py - 40 * sc);
        cx.lineTo(px - 12 * sc, py - 30 * sc);
        cx.lineTo(px - 4 * sc, py + 14 * sc);
        cx.closePath(); cx.fill();
        // 분화구: 검은 움푹한 홈 + 안쪽 용암
        var vp = .55 + .45 * Math.sin(t * 2.2 + L.seed);
        cx.fillStyle = '#160e0c';
        cx.beginPath(); cx.ellipse(px - 4 * sc, py - 40 * sc, 15 * sc, 5.5 * sc, -0.06, 0, Math.PI * 2); cx.fill();
        cx.globalCompositeOperation = 'lighter';
        cx.globalAlpha = .6 + .3 * vp;
        cx.fillStyle = '#ff9440';
        cx.beginPath(); cx.ellipse(px - 4 * sc, py - 39.5 * sc, 9 * sc, 3 * sc, -0.06, 0, Math.PI * 2); cx.fill();
        // 흘러내리는 용암 (곡선)
        cx.globalAlpha = .42 + .15 * vp;
        cx.strokeStyle = '#ff9a4d'; cx.lineWidth = 1.7 * sc;
        for (var v = 0; v < 3; v++) {
          var vx = px - 10 * sc + v * 8 * sc;
          cx.beginPath();
          cx.moveTo(vx, py - 37 * sc);
          cx.quadraticCurveTo(vx - 4 * sc, py - 20 * sc, vx + 1 * sc + v * 2 * sc, py - 4 * sc);
          cx.stroke();
        }
        cx.globalCompositeOperation = 'source-over';
        // 연무 기둥 (밝은 회색, 위로 퍼짐)
        for (var k = 0; k < 5; k++) {
          var ph = (t * 0.09 + k * 0.2 + L.seed * 0.01) % 1;
          var sr = (12 + ph * 34) * sc;
          cx.globalAlpha = .26 * (1 - ph) * (0.6 + 0.4 * Math.sin(t * 0.8 + k));
          cx.fillStyle = k % 2 ? '#9a8578' : '#7b6659';
          cx.beginPath();
          cx.arc(px - 4 * sc + Math.sin(t * 0.35 + k * 1.7) * 12 * sc, py - 48 * sc - ph * 100 * sc, sr, 0, Math.PI * 2);
          cx.fill();
        }
        cx.globalAlpha = .32;
        cx.fillStyle = '#ffb066';
        for (var em = 0; em < 5; em++) {
          var eph = (t * 0.45 + em * 0.23 + L.seed) % 1;
          cx.fillRect(px - 4 * sc + Math.sin(eph * 9 + em) * 20 * sc, py - 46 * sc - eph * 48 * sc, 2 * sc, 2 * sc);
        }
      } else {
        // 유빙 군락: 물빛 번짐 + 각진 빙판 8조각 + 물보라 호
        // 가운데 큰 빙판 2장
        for (var fc = 0; fc < 2; fc++) {
          var fw = (26 + fc * 10) * sc, fh = fw * 0.62;
          cx.globalAlpha = .47;
          cx.fillStyle = '#8fc9dc';
          cx.save(); cx.translate(px + (fc ? 16 : -10) * sc, py + (fc ? 10 : -4) * sc); cx.rotate(0.3 - fc * 0.5);
          cx.beginPath();
          cx.moveTo(-fw * .55, fh * .4); cx.lineTo(-fw * .2, -fh * .55);
          cx.lineTo(fw * .32, -fh * .3); cx.lineTo(fw * .55, fh * .35);
          cx.closePath(); cx.fill();
          cx.globalAlpha = .78; cx.fillStyle = '#eefdff';
          cx.beginPath();
          cx.moveTo(-fw * .55, fh * .4); cx.lineTo(-fw * .2, -fh * .55);
          cx.lineTo(fw * .0, -fh * .18); cx.lineTo(-fw * .32, fh * .18);
          cx.closePath(); cx.fill();
          cx.restore();
        }
        for (var c = 0; c < 10; c++) {
          var ia = L.rot + c * 0.63 + 0.3;
          var ir = (10 + hash(L.seed + c * 2.7) * 66) * sc;
          var ix = px + Math.cos(ia) * ir;
          var iy = py + Math.sin(ia) * ir * 0.58;
          var iw = (14 + hash(L.seed * 2 + c) * 24) * sc;
          var ih = iw * (0.5 + hash(L.seed + c * 5.1) * 0.32);
          var iaa = ia + Math.PI / 2 + (hash(L.seed + c) - 0.5) * 1.3;
          cx.globalAlpha = .38;
          cx.fillStyle = '#7fbdd2';
          cx.save(); cx.translate(ix, iy + 2 * sc); cx.rotate(iaa);
          cx.beginPath();
          cx.moveTo(-iw * .55, ih * .45); cx.lineTo(-iw * .18, -ih * .58);
          cx.lineTo(iw * .3, -ih * .28); cx.lineTo(iw * .55, ih * .38);
          cx.closePath(); cx.fill();
          cx.globalAlpha = .72; cx.fillStyle = '#eefdff';
          cx.beginPath();
          cx.moveTo(-iw * .55, ih * .45); cx.lineTo(-iw * .18, -ih * .58);
          cx.lineTo(iw * .04, -ih * .2); cx.lineTo(-iw * .3, ih * .2);
          cx.closePath(); cx.fill();
          cx.restore();
        }
        // 물보라 호 2겹
        cx.globalAlpha = .18; cx.strokeStyle = '#e8fdff'; cx.lineWidth = 1.8 * sc;
        cx.beginPath(); cx.ellipse(px, py + 12 * sc, 70 * sc, 20 * sc, 0.18, 0.15, Math.PI * 0.85); cx.stroke();
        cx.beginPath(); cx.ellipse(px, py + 14 * sc, 50 * sc, 14 * sc, -0.1, Math.PI * 1.1, Math.PI * 1.9); cx.stroke();
      }
      cx.globalAlpha = 1;
    }
  }

  /* 떠다니는 기포 · 해초 · 눈발 */
  function drawAmbient(S) {
    for (var i = 0; i < S.ambient.length; i++) {
      var a = S.ambient[i];
      var px = sx(a.x), py = sy(a.y);
      if (px < -12 || px > W + 12 || py < -12 || py > H + 12) continue;
      if (a.k === 'bubble') {
        cx.globalAlpha = .26 + .14 * Math.sin(a.t * 3 + i);
        cx.strokeStyle = '#eafcff'; cx.lineWidth = 1;
        cx.beginPath(); cx.arc(px, py, a.r * SC, 0, Math.PI * 2); cx.stroke();
      } else if (a.k === 'weed') {
        cx.globalAlpha = .20; cx.strokeStyle = S.zone % 3 === 1 ? '#7a3a1c' : '#4f9c74'; cx.lineWidth = 1.4 * SC;
        cx.beginPath(); cx.moveTo(px, py);
        cx.quadraticCurveTo(px + Math.sin(a.t) * 4 * SC, py - 6 * SC, px + Math.sin(a.t + 1) * 6 * SC, py - 12 * SC);
        cx.stroke();
      } else {
        cx.globalAlpha = .30; cx.fillStyle = '#eafcff'; cx.fillRect(px, py, 1.6 * SC, 1.6 * SC);
      }
      cx.globalAlpha = 1;
    }
  }

  function drawFog(S, t) {
    if (!(S.mods && S.mods.fog)) return;
    var g = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.16, W / 2, H / 2, Math.max(W, H) * 0.62);
    g.addColorStop(0, 'rgba(198,220,228,0.04)');
    g.addColorStop(0.55, 'rgba(172,198,210,0.16)');
    g.addColorStop(1, 'rgba(126,152,166,0.40)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    for (var i = 0; i < 4; i++) {
      var y = ((i * H / 3 + t * 9) % (H + 140)) - 70;
      cx.globalAlpha = .09; cx.fillStyle = '#dfe9ee';
      cx.beginPath();
      for (var x = -40; x <= W + 40; x += 40) {
        var yy = y + Math.sin((x + t * 18 + i * 90) * 0.01) * 14;
        if (x <= -40) cx.moveTo(x, yy); else cx.lineTo(x, yy);
      }
      cx.lineTo(W + 40, H + 10); cx.lineTo(-40, H + 10); cx.closePath(); cx.fill();
    }
    cx.globalAlpha = 1;
  }

  function drawSea(zone, t) {
    var z = zone || D.ZONES[0];
    var S = G.state;
    var camx = S.cam.x - W / 2 / SC, camy = S.cam.y - H / 2 / SC;
    var wWorld = W / SC, hWorld = H / SC;
    var g = cx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, z.sea2);
    g.addColorStop(0.55, z.sea);
    g.addColorStop(1, z.sea2);
    cx.fillStyle = g;
    cx.fillRect(0, 0, W, H);
    // 해저 패럴럭스 2겹: 먼 모래톱/유빙 그림자 → 가까운 산호/용암 균열
    var bedA = z.sky === 'sunset' ? 0.46 : z.sky === 'glacier' ? 0.40 : 0.50;
    drawBedAll(S, t, bedA);
    // 깊이감: 큰 빛무리 + 가장자리 어둡게
    var flick = Math.sin(t * 0.14) * 40;
    var rg = cx.createRadialGradient(W * 0.42 + flick, H * 0.38, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    rg.addColorStop(0, 'rgba(190,255,245,0.10)');
    rg.addColorStop(0.7, 'rgba(190,255,245,0.0)');
    rg.addColorStop(1, 'rgba(2,10,20,0.42)');
    cx.fillStyle = rg;
    cx.fillRect(0, 0, W, H);
    // 잔물결 두 번째 겹 (월드 좌표, 작은 마디)
    var step2 = 54;
    var d0 = Math.floor((camx - step2) / step2), d1 = Math.ceil((camx + wWorld) / step2);
    var e0 = Math.floor((camy - step2) / step2), e1 = Math.ceil((camy + hWorld) / step2);
    for (var gy = e0; gy <= e1; gy++) {
      for (var gxi = d0; gxi <= d1; gxi++) {
        var hh = hash(gxi * 11.7 + gy * 53.1);
        if (hh < 0.52) continue;
        var ggx = sx(gxi * step2 + hh * 40), ggy = sy(gy * step2 + hash(gy * 5.3 + gxi) * 40);
        if (ggx < -6 || ggx > W + 6 || ggy < -6 || ggy > H + 6) continue;
        cx.globalAlpha = 0.07 + hh * 0.08;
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
    var c0 = Math.floor((camx - step) / step), c1 = Math.ceil((camx + wWorld) / step);
    var r0 = Math.floor((camy - step) / step), r1 = Math.ceil((camy + hWorld) / step);
    for (var ry = r0; ry <= r1; ry++) {
      for (var rxi = c0; rxi <= c1; rxi++) {
        var h = hash(rxi * 37.3 + ry * 91.7);
        if (h < 0.42) continue;
        var bx = rxi * step + h * 60;
        var by2 = ry * step + hash(rxi * 3.1 + ry * 7.7) * 70;
        var wob = Math.sin(t * 1.3 + h * 9) * 4;
        var px = sx(bx + wob), py = sy(by2);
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
      for (var i = 0; i < 16; i++) {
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

  /* ---------------- 순풍 해류 ---------------- */
  var curBand = null;
  function currentBand() {
    if (curBand) return curBand;
    var BW = 512, BH = 160, c = document.createElement('canvas');
    c.width = BW; c.height = BH;
    var x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    var g = x.createLinearGradient(0, 0, 0, BH);
    g.addColorStop(0, 'rgba(140,240,255,0)');
    g.addColorStop(0.28, 'rgba(160,248,255,0.34)');
    g.addColorStop(0.5, 'rgba(230,255,255,0.62)');
    g.addColorStop(0.72, 'rgba(160,248,255,0.34)');
    g.addColorStop(1, 'rgba(140,240,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, BW, BH);
    x.strokeStyle = '#eafcff'; x.lineWidth = 2;
    for (var sgn = -1; sgn <= 1; sgn += 2) {
      x.globalAlpha = 0.42;
      x.beginPath();
      for (var xx = 0; xx <= BW; xx += 26) {
        var yy = BH / 2 + sgn * BH * 0.34 + Math.sin(xx * 0.05) * 4;
        if (xx === 0) x.moveTo(xx, yy); else x.lineTo(xx, yy);
      }
      x.stroke();
    }
    var im = SP.get('ic_current');
    if (im && im.width) {
      var step = 92, wd = BH * 0.52;
      for (var k = 0; k < BW; k += step) {
        x.globalAlpha = 0.85;
        x.drawImage(im, k, BH / 2 - wd * 0.26, wd, wd * im.height / im.width);
      }
    }
    curBand = c;
    return c;
  }
  function drawCurrents(S, t) {
    var im = SP.get('ic_current');
    for (var i = 0; i < S.currents.length; i++) {
      var c = S.currents[i];
      var px = sx(c.x), py = sy(c.y);
      var L = c.len * SC, wd = c.wid * SC;
      if (px < -L * 0.7 || px > W + L * 0.7 || py < -L * 0.7 || py > H + L * 0.7) continue;
      var fade = Math.min(1, c.t / 0.45, (c.life - c.t) / 2.6);
      if (fade <= 0) continue;
      cx.save();
      cx.translate(px, py);
      cx.rotate(c.ang);
      // 미리 그려 둔 띠 이미지 1장을 늘이지 않게 스케일해 그린다 (매 프레임 그라디언트·화살표 생성 제거)
      var band = currentBand();
      cx.globalAlpha = fade * 0.95;
      cx.drawImage(band, -L / 2, -wd / 2, L, wd);
      // 흐르는 하이라이트 한 줄로 움직임을 준다
      cx.globalAlpha = 0.20 * fade;
      cx.strokeStyle = '#eafcff';
      cx.lineWidth = Math.max(1.2, 2 * SC);
      cx.beginPath();
      var off2 = (t * 60 * SC) % (120 * SC);
      for (var xx = -L / 2; xx <= L / 2; xx += 20 * SC) {
        var yy = Math.sin((xx + off2) * 0.02) * wd * 0.22;
        if (xx <= -L / 2) cx.moveTo(xx, yy); else cx.lineTo(xx, yy);
      }
      cx.stroke();
      cx.globalAlpha = 1;
      cx.restore();
    }
  }

  /* ---------------- 해상 기뢰 · 화약통 ---------------- */
  function drawMines(S, t) {
    for (var i = 0; i < S.mines.length; i++) {
      var m = S.mines[i];
      var bob = Math.sin(m.t * 2.2 + i) * 1.6;
      var px = sx(m.x), py = sy(m.y + bob);
      var rad = m.r * SC;
      if (px < -rad * 3 || px > W + rad * 3 || py < -rad * 3 || py > H + rad * 3) continue;
      // 위험 표식 링 (가까울 때만 점선, 먼 기뢰는 단순 링)
      cx.globalAlpha = .18 + .10 * Math.sin(t * 3 + i);
      cx.strokeStyle = m.kind === 'barrel' ? '#ffb066' : '#ff8f7a';
      cx.lineWidth = Math.max(1.2, 1.8 * SC);
      var near = Math.abs(px - W / 2) < W * 0.45 && Math.abs(py - H / 2) < H * 0.45;
      if (near) cx.setLineDash([5 * SC, 5 * SC]);
      cx.beginPath(); cx.ellipse(px, py + rad * 0.22, rad * 1.55, rad * 0.95, 0, 0, Math.PI * 2); cx.stroke();
      if (near) cx.setLineDash([]);
      cx.globalAlpha = 1;
      shadow(m.x, m.y + bob, m.r * 0.9, 0.24);
      var spr = m.kind === 'barrel' ? 'ic_kegmaster' : 'ic_mine';
      drawShipSprite(spr, m.x, m.y + bob, Math.sin(m.t * 1.1) * 0.18, m.r * 2.5, 1, 0, null);
      // 점멸 램프
      var blink = 0.4 + 0.6 * Math.abs(Math.sin(t * 4 + i * 1.7));
      cx.globalCompositeOperation = 'lighter';
      cx.globalAlpha = .8 * blink;
      cx.fillStyle = m.kind === 'barrel' ? '#ffb066' : '#ff5a4a';
      cx.beginPath(); cx.arc(px, py - rad * 0.25, Math.max(1.6, 2.4 * SC), 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = .25 * blink;
      cx.beginPath(); cx.arc(px, py - rad * 0.25, rad * 0.8, 0, Math.PI * 2); cx.fill();
      cx.globalCompositeOperation = 'source-over';
      cx.globalAlpha = 1;
    }
  }

  /* ---------------- 예고 표시 ---------------- */
  function drawWarns(S) {
    for (var i = 0; i < S.warns.length; i++) {
      var w = S.warns[i];
      var px = sx(w.x), py = sy(w.y), pr = w.r * SC;
      var k = Math.max(0, Math.min(1, 1 - w.t / w.max));
      var pulse = 0.55 + 0.45 * Math.abs(Math.sin(T * (w.k === 'beam' ? 16 : 10)));
      if (w.k === 'beam') {
        cx.save();
        cx.translate(px, py);
        cx.rotate(w.ang);
        var len = (w.len || 500) * SC;
        var half = pr;
        var oy = -half;
        // 깔리는 선로
        cx.globalAlpha = 0.10 + 0.06 * pulse;
        cx.fillStyle = '#ff4d3d';
        cx.fillRect(-len / 2, oy, len, half * 2);
        // 차오르는 선로 (원점 → 사거리)
        cx.globalAlpha = 0.26 + 0.14 * pulse;
        cx.fillRect(-len / 2, oy, len * k, half * 2);
        // 가장자리 2줄 + 중앙 점선
        cx.globalAlpha = 0.9;
        cx.strokeStyle = '#ffb199'; cx.lineWidth = Math.max(1.5, 2.4 * SC);
        cx.beginPath(); cx.moveTo(-len / 2, oy + 1.2 * SC); cx.lineTo(len / 2, oy + 1.2 * SC); cx.stroke();
        cx.beginPath(); cx.moveTo(-len / 2, oy + half * 2 - 1.2 * SC); cx.lineTo(len / 2, oy + half * 2 - 1.2 * SC); cx.stroke();
        cx.globalAlpha = 0.55;
        cx.setLineDash([8 * SC, 9 * SC]);
        cx.beginPath(); cx.moveTo(-len / 2, 0); cx.lineTo(len / 2, 0); cx.stroke();
        cx.setLineDash([]);
        // 눈금 + 끝 화살촉
        cx.globalAlpha = 0.5;
        for (var tt = -len / 2 + 30 * SC; tt < len / 2; tt += 46 * SC) {
          cx.beginPath(); cx.moveTo(tt, oy); cx.lineTo(tt, oy + half * 2); cx.stroke();
        }
        cx.globalAlpha = 0.85; cx.fillStyle = '#ffd0c0';
        cx.beginPath();
        cx.moveTo(len / 2 - 10 * SC, -7 * SC); cx.lineTo(len / 2, 0); cx.lineTo(len / 2 - 10 * SC, 7 * SC);
        cx.closePath(); cx.fill();
        // 포구 섬광
        cx.globalCompositeOperation = 'lighter';
        var mg = cx.createRadialGradient(-len / 2, 0, 0, -len / 2, 0, 26 * SC);
        mg.addColorStop(0, 'rgba(255,240,200,' + (.55 * pulse).toFixed(2) + ')');
        mg.addColorStop(1, 'rgba(255,140,60,0)');
        cx.fillStyle = mg;
        cx.beginPath(); cx.arc(-len / 2, 0, 26 * SC, 0, Math.PI * 2); cx.fill();
        cx.globalCompositeOperation = 'source-over';
        cx.restore();
        cx.globalAlpha = 1;
        continue;
      }
      if (w.k === 'dashline') {
        var ax = sx(w.ax || w.x), ay = sy(w.ay || w.y);
        var dx = px - ax, dy = py - ay;
        var dl = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        var ux = dx / dl, uy = dy / dl, nx = -uy, ny = ux;
        var lw = Math.max(6, (w.r || 60) * 0.55 * SC);
        // 돌진선로
        cx.globalAlpha = 0.13 + 0.08 * pulse;
        cx.fillStyle = '#ff4d3d';
        cx.beginPath();
        cx.moveTo(ax + nx * lw, ay + ny * lw); cx.lineTo(px + nx * lw, py + ny * lw);
        cx.lineTo(px - nx * lw, py - ny * lw); cx.lineTo(ax - nx * lw, ay - ny * lw);
        cx.closePath(); cx.fill();
        cx.globalAlpha = 0.75;
        cx.strokeStyle = '#ff8f7a'; cx.lineWidth = Math.max(1.4, 2 * SC);
        cx.setLineDash([12 * SC, 10 * SC]);
        cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(px, py); cx.stroke();
        cx.setLineDash([]);
        // 진행 방향 갈매기 3개
        cx.globalAlpha = 0.7 + 0.3 * pulse;
        for (var kk = 0; kk < 3; kk++) {
          var dd = dl * (0.35 + kk * 0.22);
          var cxp = ax + ux * dd, cyp = ay + uy * dd;
          cx.beginPath();
          cx.moveTo(cxp - ux * 7 * SC + nx * 9 * SC, cyp - uy * 7 * SC + ny * 9 * SC);
          cx.lineTo(cxp + ux * 7 * SC, cyp + uy * 7 * SC);
          cx.lineTo(cxp - ux * 7 * SC - nx * 9 * SC, cyp - uy * 7 * SC - ny * 9 * SC);
          cx.stroke();
        }
        // 조준 링
        cx.globalAlpha = 0.55 + 0.3 * pulse;
        cx.strokeStyle = '#ff5a4a'; cx.lineWidth = Math.max(1.5, 2.2 * SC);
        cx.beginPath(); cx.arc(px, py, 15 * SC * (1.25 - k * 0.35), 0, Math.PI * 2); cx.stroke();
        cx.beginPath(); cx.moveTo(px - 22 * SC, py); cx.lineTo(px + 22 * SC, py);
        cx.moveTo(px, py - 22 * SC); cx.lineTo(px, py + 22 * SC); cx.stroke();
        cx.globalAlpha = 1;
        continue;
      }
      if (w.k === 'magma') {
        cx.globalAlpha = 0.30 + 0.15 * Math.sin(T * 8 + i);
        cx.fillStyle = '#ff7a3d';
        cx.beginPath(); cx.ellipse(px, py, pr, pr * 0.7, 0, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 0.75; cx.fillStyle = '#ffd166';
        cx.beginPath(); cx.ellipse(px, py, pr * 0.45, pr * 0.3, 0, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
        continue;
      }
      // 원형 예고
      var tent = w.k === 'tentacle';
      var col = tent ? '#b58cff' : (w.k === 'meteor' ? '#ff9a4d' : '#ff4d3d');
      var colL = tent ? '#e0ccff' : (w.k === 'meteor' ? '#ffd0a0' : '#ff8f7a');
      cx.globalAlpha = 0.15;
      cx.fillStyle = col;
      cx.beginPath(); cx.ellipse(px, py, pr, pr * 0.82, 0, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = 0.62;
      cx.strokeStyle = colL;
      cx.lineWidth = Math.max(1.5, 2.2 * SC);
      cx.beginPath(); cx.ellipse(px, py, pr, pr * 0.82, 0, 0, Math.PI * 2); cx.stroke();
      cx.globalAlpha = 0.42;
      cx.fillStyle = col;
      cx.beginPath(); cx.ellipse(px, py, pr * k, pr * 0.82 * k, 0, 0, Math.PI * 2); cx.fill();
      if (tent) {
        // 촉수 3갈래: 바깥에서 안으로 조여든다
        cx.globalAlpha = 0.8;
        cx.strokeStyle = '#c9aaff'; cx.lineWidth = Math.max(2, 3.4 * SC);
        for (var s3 = 0; s3 < 3; s3++) {
          var ta = T * 1.6 + s3 * 2.094;
          var r1 = pr * (1.18 - 0.18 * k), r0 = pr * 0.28;
          cx.beginPath();
          cx.moveTo(px + Math.cos(ta) * r1, py + Math.sin(ta) * r1 * 0.82);
          cx.quadraticCurveTo(px + Math.cos(ta + 0.4) * pr * 0.7, py + Math.sin(ta + 0.4) * pr * 0.55, px, py);
          cx.stroke();
        }
      } else if (w.k === 'meteor') {
        // 떨어지는 화산탄 궤적
        cx.globalAlpha = 0.55;
        cx.strokeStyle = '#ffb066'; cx.lineWidth = Math.max(2, 3 * SC);
        cx.beginPath();
        cx.moveTo(px + 34 * SC * (1 - k) + 18 * SC, py - 60 * SC * (1 - k) - 26 * SC);
        cx.lineTo(px, py);
        cx.stroke();
        cx.fillStyle = '#ffd166';
        cx.beginPath(); cx.arc(px + 34 * SC * (1 - k) + 18 * SC, py - 60 * SC * (1 - k) - 26 * SC, 4 * SC, 0, Math.PI * 2); cx.fill();
      } else {
        // 십자 조준
        cx.globalAlpha = 0.5;
        cx.beginPath(); cx.moveTo(px - pr * 0.5, py); cx.lineTo(px + pr * 0.5, py);
        cx.moveTo(px, py - pr * 0.42); cx.lineTo(px, py + pr * 0.42); cx.stroke();
      }
      cx.globalAlpha = 1;
    }
  }

  /* ---------------- 픽업 ---------------- */  /* ---------------- 픽업 ---------------- */
  function drawPickups(S) {
    for (var i = 0; i < S.pickups.length; i++) {
      var k = S.pickups[i];
      var px = sx(k.x), py = sy(k.y);
      if (px < -30 || px > W + 30 || py < -30 || py > H + 30) continue;
      // 자석 흡입 궤적
      if (k.trail && k.trail.length > 1) {
        cx.globalAlpha = k.k === 'chest' ? .32 : .26;
        cx.strokeStyle = k.k === 'chest' ? '#ffe08a' : '#ffd166';
        cx.lineWidth = (k.k === 'chest' ? 2.2 : 1.5) * SC;
        cx.beginPath();
        cx.moveTo(sx(k.trail[0][0]), sy(k.trail[0][1]));
        for (var ti = 1; ti < k.trail.length; ti++) cx.lineTo(sx(k.trail[ti][0]), sy(k.trail[ti][1]));
        cx.lineTo(px, py);
        cx.stroke();
        cx.globalAlpha = 1;
      }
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
      } else if (k.k === 'drift') {
        var dy = Math.sin(k.t * 2.4) * 2.4 * SC;
        var col = k.variant === 'heal' ? '#8ef0b0' : k.variant === 'magnet' ? '#ff8fb1' : '#ffd166';
        // 위에서 내리쬐는 빛 + 바닥 광휘
        cx.globalCompositeOperation = 'lighter';
        var bg2 = cx.createRadialGradient(px, py + dy, 0, px, py + dy, 46 * SC);
        bg2.addColorStop(0, 'rgba(255,240,180,.22)');
        bg2.addColorStop(0.6, 'rgba(255,220,130,.08)');
        bg2.addColorStop(1, 'rgba(255,200,90,0)');
        cx.fillStyle = bg2;
        cx.beginPath(); cx.arc(px, py + dy, 46 * SC, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = .16 + .06 * Math.sin(k.t * 3);
        cx.fillStyle = col;
        cx.beginPath(); cx.ellipse(px, py + dy + 10 * SC, 30 * SC, 12 * SC, 0, 0, Math.PI * 2); cx.fill();
        cx.globalCompositeOperation = 'source-over';
        cx.globalAlpha = 1;
        drawShipSprite('drift_chest', k.x, k.y + (dy / SC), Math.sin(k.t * 1.6) * 0.10, 32, 1, 0, null);
        cx.globalAlpha = .8 + .2 * Math.sin(k.t * 5);
        cx.fillStyle = col;
        cx.beginPath(); cx.arc(px + 10 * SC, py + dy - 13 * SC, 2.2 * SC, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
      }
    }
  }

  /* ---------------- 보스 ---------------- */
  function drawBoss(S) {
    var b = S.boss; if (!b) return;
    var wob = Math.sin(T * 1.6) * 0.02;
    shadow(b.x, b.y, b.r * 1.5, 0.3);
    // 격노 오라: 해역 보스 색으로 맥동하는 고리 3겹 (HP 50% 이하)
    if (b.rage && !b.dead) {
      var bpx = sx(b.x), bpy = sy(b.y), pu = .5 + .5 * Math.sin(T * 5.5);
      var rc = (b.def && b.def.color) || '#ff6b57';
      var rr = b.r * 2.5 * SC;
      cx.globalCompositeOperation = 'lighter';
      var rg = cx.createRadialGradient(bpx, bpy, 0, bpx, bpy, rr);
      rg.addColorStop(0, 'rgba(255,150,90,' + (0.16 + 0.09 * pu).toFixed(2) + ')');
      rg.addColorStop(0.55, 'rgba(255,90,40,' + (0.07 + 0.04 * pu).toFixed(2) + ')');
      rg.addColorStop(1, 'rgba(255,60,30,0)');
      cx.fillStyle = rg;
      cx.beginPath(); cx.arc(bpx, bpy, rr, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = .45 + .35 * pu;
      cx.strokeStyle = rc; cx.lineWidth = Math.max(1.5, 2 * SC);
      for (var ai = 0; ai < 3; ai++) {
        cx.beginPath();
        cx.arc(bpx, bpy, b.r * 1.55 * SC, T * 1.3 + ai * 2.09, T * 1.3 + ai * 2.09 + 1.05);
        cx.stroke();
      }
      cx.globalCompositeOperation = 'source-over';
      cx.globalAlpha = 1;
    }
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

  /* ---------------- 장비 장착(배 외형 성장) ----------------
     무기·패시브 레벨이 오를 때마다 배에 실제 장비 스프라이트가 붙는다:
     현측 포문 → 선회포/개틀링 포탑 → 박격포 → 화염 노즐 → 강철/황금 충각 → 기(旗). */
  function drawPlayerGear(S) {
    var p = S.player; if (!p) return;
    var hull = D.hullFor(S.level), w = hull.w * 1.5;
    var beam = (hull.beam || 0.16) * w;
    var ang = p.angle, ca = Math.cos(ang), sa = Math.sin(ang);
    function at(lx, ly) { return [p.x + ca * lx - sa * ly, p.y + sa * lx + ca * ly]; }
    // 갑판 장비 받침: 흰 돛 위에서도 장비가 "장착된" 것으로 읽히게 어두운 철제 받침 + 놋테
    function mount(lx, ly, rad) {
      var mp = at(lx, ly);
      var mx = sx(mp[0]), my = sy(mp[1]);
      cx.globalAlpha = .82;
      cx.fillStyle = '#152532';
      cx.beginPath(); cx.arc(mx, my, rad * SC, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = .9;
      cx.strokeStyle = '#b98a52'; cx.lineWidth = Math.max(1.2, 1.8 * SC);
      cx.beginPath(); cx.arc(mx, my, rad * SC, 0, Math.PI * 2); cx.stroke();
      cx.globalAlpha = 1;
      return mp;
    }
    var lvB = S.wep.broadside || 0, lvS = S.wep.swivel || 0, lvM = S.wep.mortar || 0;
    var lvF = S.wep.flame || 0, lvR = S.pas.ramplate || 0, lvSail = S.pas.sail || 0;
    // 현측 포문: 레벨만큼 양현에 포신이 돌출, 진화하면 화염빛
    if (lvB) {
      var ports = Math.min(4, G.broadsidePorts(lvB));
      var hell = !!S.evo.broadside;
      for (var side = -1; side <= 1; side += 2) {
        for (var i = 0; i < ports; i++) {
          var lx = (ports === 1 ? 0.02 : (-0.22 + (i / (ports - 1)) * 0.44)) * w;
          var ly = side * beam * 0.84;
          var pos = at(lx, ly);
          // 포문 받침(어두운 사각)으로 현측에 붙어 보이게
          cx.globalAlpha = .7; cx.fillStyle = '#1b2a36';
          cx.fillRect(sx(pos[0]) - 3 * SC, sy(pos[1]) - 3 * SC, 6 * SC, 6 * SC);
          cx.globalAlpha = 1;
          var pang = ang + (side > 0 ? 0 : Math.PI);
          if (hell) {
            cx.globalCompositeOperation = 'lighter';
            cx.globalAlpha = .18 + .08 * Math.sin(T * 9 + i);
            cx.fillStyle = '#ff8a3d';
            cx.beginPath(); cx.arc(sx(pos[0]), sy(pos[1]), 5.5 * SC, 0, Math.PI * 2); cx.fill();
            cx.globalCompositeOperation = 'source-over';
            cx.globalAlpha = 1;
          }
          drawShipSprite('cannon_port', pos[0], pos[1], pang, 11 + lvB * 0.9, 1, p.recoil > 0 ? .3 : 0, hell ? '#ff9a4d' : null);
        }
      }
    }
    // 선회포/개틀링 포탑: 가장 가까운 적을 향해 갑판에서 회전
    if (lvS) {
      var tg = G.nearestEnemy(p.x, p.y, 470);
      var ta = tg ? Math.atan2(tg.y - p.y, tg.x - p.x) : ang;
      var tsize = (S.evo.swivel ? 19 : 16) + lvS * 0.8 - (p.swivelKick || 0) * 6;
      var spos = mount(0.10 * w, 0, tsize * 0.46);
      drawShipSprite(S.evo.swivel ? 'turret_gatling' : 'turret_swivel', spos[0], spos[1], ta, tsize, 1, 0, null);
    }
    // 박격포: 배 중앙에 포신, 발사할 때 뒤로 밀리는 반동
    if (lvM) {
      var kick = (p.mortarKick || 0) / 0.22;
      var msize = (15 + lvM * 0.9) + (S.evo.mortar ? 2 : 0);
      var mpos = mount(-0.22 * w - kick * 4, 0, msize * 0.46);
      drawShipSprite('mortar_deck', mpos[0], mpos[1], ang, msize, 1, 0, null);
    }
    // 화염 노즐: 뱃머리에 용머리 노즐
    if (lvF) {
      var fpos = at(0.37 * w, 0);
      drawShipSprite(S.evo.flame ? 'flame_nozzle_evo' : 'flame_nozzle', fpos[0], fpos[1], ang, 10 + lvF * 0.75, 1, 0, null);
    }
    // 충각: 참나무철갑 레벨만큼 커지고, 4레벨 이상은 황금 충각
    if (lvR) {
      var rpos = at(0.44 * w, 0);
      drawShipSprite(lvR >= 4 ? 'ram_gold' : 'ram_steel', rpos[0], rpos[1], ang, 10 + lvR * 0.9, 1, 0, null);
    }
    // 돛 업그레이드: 고물 기(旗)가 커지고 금빛으로
    if (lvSail) {
      var gpos = at(-0.38 * w, -beam * 0.5);
      drawShipSprite('pennant', gpos[0], gpos[1], ang + Math.sin(T * 3) * 0.12, 7 + lvSail * 1.2, 1, 0, null);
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
    // 장비 장착: 선회포·박격포·화염 노즐·현측 포문·충각·기(旗)
    drawPlayerGear(S);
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
      var alpha = e.dead ? Math.min(1, Math.max(0, e.sinkT / (e.sinkDur || 1.25)) * 1.8) : 1;
      // 침몰: 기울며 물거품 위로 가라앉는다
      var sinkT = e.dead ? 1 - Math.max(0, Math.min(1, e.sinkT / (e.sinkDur || 1.15))) : 0;
      var ex = e.x + (e.dead ? Math.cos(e.angle + Math.PI / 2) * sinkT * 6 : 0);
      var ey = e.y + (e.dead ? sinkT * 13 : 0);
      var eang = e.angle + (e.dead ? (e.sinkDir || 1) * sinkT * 0.95 : 0);
      shadow(ex, e.y + (e.dead ? sinkT * 6 : 0), e.r * (1 - sinkT * 0.25), .2 * alpha);
      // 물거품 고리 + 공기 방울
      if (e.dead) {
        cx.globalAlpha = alpha * 0.55;
        cx.strokeStyle = '#eafcff'; cx.lineWidth = 2 * SC;
        cx.beginPath(); cx.ellipse(sx(e.x), sy(e.y), e.r * (1.1 + sinkT * 0.7) * SC, e.r * (0.62 + sinkT * 0.4) * SC, 0, 0, Math.PI * 2);
        cx.stroke();
        cx.globalAlpha = alpha * 0.5;
        cx.fillStyle = '#f2feff';
        for (var sbi = 0; sbi < 4; sbi++) {
          var sba = T * 1.6 + sbi * 1.7;
          cx.fillRect(sx(e.x) + Math.cos(sba) * e.r * 0.8 * SC, sy(e.y) + Math.sin(sba) * e.r * 0.4 * SC - sinkT * 16 * SC, 2.2 * SC, 2.2 * SC);
        }
        cx.globalAlpha = 1;
      }
      var tint = e.tint || (e.burn > 0 ? '#ff9a5a' : null);
      if (e.elite && !e.dead) {
        cx.globalAlpha = .30;
        cx.fillStyle = '#ffd166';
        cx.beginPath(); cx.ellipse(sx(e.x), sy(e.y), e.r * 1.5 * SC, e.r * 1.1 * SC, 0, 0, Math.PI * 2); cx.fill();
        cx.globalAlpha = 1;
      }
      drawShipSprite(e.def.sprite, ex, ey, eang, e.w * 1.25 * (1 - sinkT * 0.12), alpha, e.hitT && !e.dead ? e.hitT : 0, tint);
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
      var col = e.k === 'ink' ? '#7a55c8' : e.k === 'lava' ? '#ff7a3d' : e.k === 'frost' ? '#8ce0ff' : '#ff2b3d';
      // 은은한 잔광
      cx.globalAlpha = .20;
      cx.fillStyle = col;
      cx.beginPath(); cx.arc(ex, ey, e.r * 1.9 * SC, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = 1;
      // 어두운 테두리 → 선명한 색 → 흰 핵: 아군 탄(크림·금색)과 확실히 갈린다
      cx.fillStyle = '#1a0710';
      cx.beginPath(); cx.arc(ex, ey, e.r * 1.24 * SC, 0, Math.PI * 2); cx.fill();
      cx.fillStyle = col;
      cx.beginPath(); cx.arc(ex, ey, e.r * SC, 0, Math.PI * 2); cx.fill();
      cx.fillStyle = '#ffffff';
      cx.beginPath(); cx.arc(ex, ey, Math.max(1.4, e.r * 0.42) * SC, 0, Math.PI * 2); cx.fill();
    }
  }

  /* ---------------- FX 본체 ---------------- */
  function drawFx(S) {
    for (var i = 0; i < S.fx.length; i++) {
      var f = S.fx[i];
      if (f.wait > 0) continue;
      var k = f.life / f.max;
      var px = sx(f.x), py = sy(f.y);
      if (px < -120 || px > W + 120 || py < -120 || py > H + 120) continue;
      cx.globalAlpha = Math.max(0, k);
      if (f.k === 'shock') {
        var grow = 1 - k;
        cx.globalAlpha = Math.max(0, k) * 0.9;
        cx.strokeStyle = f.c || '#ffe08a';
        cx.lineWidth = Math.max(1, 9 * SC * k);
        cx.beginPath(); cx.arc(px, py, (f.r || 40) * SC * (0.5 + grow * 2.4), 0, Math.PI * 2); cx.stroke();
        cx.globalAlpha = Math.max(0, k) * 0.4;
        cx.lineWidth = Math.max(1, 2 * SC);
        cx.beginPath(); cx.arc(px, py, (f.r || 40) * SC * (0.2 + grow * 1.5), 0, Math.PI * 2); cx.stroke();
      } else if (f.k === 'fw') {
        var gr = (1 - k) * 2.1;
        var fr = (f.r || 26) * SC;
        cx.globalCompositeOperation = 'lighter';
        cx.globalAlpha = Math.max(0, k) * 0.95;
        cx.strokeStyle = f.c || '#ffd166'; cx.lineWidth = Math.max(1.2, 3.4 * SC * k);
        cx.beginPath(); cx.arc(px, py, fr * (0.35 + gr), 0, Math.PI * 2); cx.stroke();
        cx.fillStyle = f.c || '#ffd166';
        for (var fw2 = 0; fw2 < 14; fw2++) {
          var fa2 = fw2 / 14 * Math.PI * 2 + (f.r || 0);
          var frr = fr * (0.7 + gr * 1.5);
          var trailR = fr * (0.25 + gr * 0.9);
          cx.globalAlpha = Math.max(0, k) * 0.5;
          cx.fillRect(px + Math.cos(fa2) * trailR - 1.2 * SC, py + Math.sin(fa2) * trailR - 1.2 * SC, Math.max(1, (frr - trailR) * 0.9), 2.2 * SC);
          cx.globalAlpha = Math.max(0, k) * 0.95;
          cx.fillRect(px + Math.cos(fa2) * frr - 2.2 * SC, py + Math.sin(fa2) * frr - 2.2 * SC, 4.4 * SC, 4.4 * SC);
        }
        cx.globalAlpha = Math.max(0, k);
        cx.fillStyle = '#fffdf2';
        cx.beginPath(); cx.arc(px, py, Math.max(0, 6 * SC * k), 0, Math.PI * 2); cx.fill();
        cx.globalCompositeOperation = 'source-over';
      } else if (f.k === 'sinkring') {
        var sr = (1 - k);
        cx.globalAlpha = Math.max(0, k) * 0.7;
        cx.strokeStyle = f.c || '#dff8ff'; cx.lineWidth = Math.max(1, 3 * SC * k);
        cx.beginPath(); cx.ellipse(px, py, (f.r || 20) * SC * (1 + sr * 1.5), (f.r || 20) * SC * 0.55 * (1 + sr * 1.5), 0, 0, Math.PI * 2); cx.stroke();
      } else if (f.k === 'wake') {
        cx.fillStyle = '#e9fbff';
        cx.globalAlpha *= 0.18;
        cx.beginPath();
        cx.ellipse(px, py, f.r * SC * (1.5 - k * 0.5), f.r * SC * 0.42, f.ang || 0, 0, Math.PI * 2);
        cx.fill();
      } else if (f.k === 'foam') {
        cx.fillStyle = '#e9fbff';
        cx.fillRect(px - f.r * SC / 2, py - f.r * SC / 2, f.r * SC, f.r * SC);
      } else if (f.k === 'spark') {
        var ssz = f.r * SC;
        if (f.big) {
          cx.globalCompositeOperation = 'lighter';
          cx.globalAlpha = Math.max(0, k) * 0.9;
          cx.fillStyle = f.c || '#fff';
          cx.fillRect(px - ssz, py - ssz * 0.5, ssz * 2, ssz);
          cx.fillRect(px - ssz * 0.5, py - ssz, ssz, ssz * 2);
          cx.globalCompositeOperation = 'source-over';
          cx.fillStyle = '#fffdf2';
          cx.fillRect(px - ssz * 0.4, py - ssz * 0.4, ssz * 0.8, ssz * 0.8);
        } else {
          cx.fillStyle = f.c || '#fff';
          cx.fillRect(px - ssz / 2, py - ssz / 2, ssz, ssz);
        }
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
      } else if (f.k === 'img') {
        var im2 = SP.get(f.spr);
        if (im2 && im2.width) {
          var ww = (f.r || 20) * 2 * SC, hh = ww * im2.height / im2.width;
          cx.save();
          cx.translate(px, py);
          if (f.rot) cx.rotate(f.rot);
          if (f.blend) cx.globalCompositeOperation = 'lighter';
          cx.globalAlpha = Math.max(0, k);
          cx.drawImage(im2, -ww / 2, -hh / 2, ww, hh);
          cx.restore();
        }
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

  /* ---------------- 화면 가장자리 적 표시 ----------------
     화면 밖에서 다가오는 보스·정예·화공선·충각선만 방향 화살표로 알린다(일반 범선은 넣지 않아 깔끔하게). */
  function drawEdgeMarkers(S) {
    var p = S.player; if (!p) return;
    var list = [], i;
    if (S.boss && !S.boss.dead) list.push({ e: S.boss, boss: true });
    for (i = 0; i < S.enemies.length; i++) {
      var en0 = S.enemies[i];
      if (!en0 || en0.dead || en0.spawnT > 0) continue;
      if (!(en0.elite || en0.kind === 'fire' || en0.kind === 'ram')) continue;
      if (D.dist(p.x, p.y, en0.x, en0.y) > 1000) continue;
      list.push({ e: en0 });
    }
    for (i = 0; i < S.pickups.length; i++) {
      var pk0 = S.pickups[i];
      if (pk0.k !== 'drift') continue;
      if (D.dist(p.x, p.y, pk0.x, pk0.y) > 1200) continue;
      list.push({ e: pk0, chest: true });
    }
    if (!list.length) return;
    // HUD(상단 110px · 하단 130px)에 가리지 않게 안쪽으로 좁힌다
    var padX = 34, padT = Math.max(46, Math.min(112, H * 0.14)), padB = Math.max(46, Math.min(132, H * 0.16));
    var cxs = W / 2, cys = H / 2;
    var hw = Math.max(20, cxs - padX), hhTop = Math.max(20, cys - padT), hhBot = Math.max(20, cys - padB);
    for (var j = 0; j < list.length; j++) {
      var en = list[j].e;
      var ex = sx(en.x), ey = sy(en.y);
      if (ex > padX && ex < W - padX && ey > padT && ey < H - padB) continue;
      var dx = ex - cxs, dy = ey - cys;
      if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) continue;
      var hh = dy > 0 ? hhBot : hhTop;
      var t = Math.min(hw / Math.max(0.01, Math.abs(dx)), hh / Math.max(0.01, Math.abs(dy)));
      var mx = cxs + dx * t, my = cys + dy * t;
      var ang = Math.atan2(dy, dx);
      var boss = !!list[j].boss;
      var chest = !!list[j].chest;
      var col = chest ? '#ffd166' : boss ? '#ff5a4a' : en.elite ? '#ffd166' : en.kind === 'fire' ? '#ff8f4a' : '#ffc2ad';
      var pulse = 0.68 + 0.32 * Math.sin(T * (boss ? 7 : 4));
      var rad = chest ? 12 : boss ? 15 : 11;
      cx.save();
      cx.translate(mx, my);
      // 바탕 원 + 테두리: 바다 배경에서도 또렷하게
      cx.globalAlpha = .55;
      cx.fillStyle = 'rgba(8,20,32,.82)';
      cx.beginPath(); cx.arc(0, 0, rad, 0, Math.PI * 2); cx.fill();
      cx.globalAlpha = .92 * pulse;
      cx.strokeStyle = col; cx.lineWidth = boss ? 2.4 : 1.8;
      cx.beginPath(); cx.arc(0, 0, rad, 0, Math.PI * 2); cx.stroke();
      if (boss) {
        cx.globalAlpha = .45 * pulse;
        cx.beginPath(); cx.arc(0, 0, rad + 5, 0, Math.PI * 2); cx.stroke();
      }
      // 진행 방향 화살촉
      cx.globalAlpha = 1;
      cx.rotate(ang);
      var s = boss ? 9 : 7;
      cx.fillStyle = col;
      cx.beginPath();
      cx.moveTo(s + 2, 0); cx.lineTo(-s * .7, -s * .72); cx.lineTo(-s * .3, 0); cx.lineTo(-s * .7, s * .72);
      cx.closePath(); cx.fill();
      cx.strokeStyle = 'rgba(10,4,8,.85)'; cx.lineWidth = 1.1; cx.stroke();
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
    drawDecor(S);
    drawLandmarks(S, T);
    drawCurrents(S, T);
    drawRocks(S);
    drawMines(S, T);
    drawAmbient(S);
    drawWarns(S);
    drawPickups(S);
    drawBoss(S);
    drawEnemies(S);
    drawEscorts(S);
    drawPlayer(S);
    drawBullets(S);
    drawFx(S);
    drawFog(S, T);
    drawEdgeMarkers(S);
    // 선체 진화 황금 섬광
    if (S.evoFx > 0) {
      cx.globalAlpha = Math.min(.30, S.evoFx * 0.26);
      var eg = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.1, W / 2, H / 2, Math.max(W, H) * 0.7);
      eg.addColorStop(0, 'rgba(255,235,170,0.9)');
      eg.addColorStop(0.5, 'rgba(255,209,102,0.35)');
      eg.addColorStop(1, 'rgba(255,190,60,0)');
      cx.fillStyle = eg; cx.fillRect(0, 0, W, H);
      cx.globalAlpha = 1;
    }
    // 강타 순간의 짧은 히트 플래시 (정예·보스 격침)
    if (S.hitFlash > 0) {
      cx.globalAlpha = Math.min(.20, S.hitFlash * 1.7);
      cx.fillStyle = '#fff8e8';
      cx.fillRect(0, 0, W, H);
      cx.globalAlpha = 1;
    }
    // 피격 붉은 비네트
    if (S.dmgFlash > 0) {
      cx.globalAlpha = Math.min(.34, S.dmgFlash * 1.3);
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

  return { init: init, resize: resize, frame: frame, render: render, reset: reset, view: view, bedTile: bedTile,
    get W() { return W; }, get H() { return H; }, get scale() { return SC; } };
})();
