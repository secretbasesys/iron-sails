/* ===================================================================
   IRON SAILS — audio.js
   WebAudio 칩튠: 항해·보스·항구 BGM(2채널 크로스페이드) + SFX 버스/리미터
   =================================================================== */
'use strict';

var A = (function () {
  var AC = null, master = null, comp = null, limiter = null, meter = null, meterSink = null;
  var TRACKS = [], active = 0;
  var sg = null, noiseBuf = null, SFXB = {};
  var musicOn = true, sfxOn = true, mood = 'sail';
  var started = false, timer = null;
  var muted = false;
  var XF = 0.6;              // BGM 무드 크로스페이드 (초)
  var MG_LVL = 0.092;        // 활성 BGM 채널 목표 게인
  var MOODVOL = { sail: 0.95, boss: 1.02, port: 0.85 };
  // SFX 버스 트림 — probe_audio_v12.py 실측 피크를 목표 dBFS에 맞춘 값
  var TRIM = {
    cannon: 0.283,
    volley: 0.321,
    ram: 0.466,
    evo: 0.898,
    coin: 0.614,
    hurt: 0.929,
    level: 0.876,
    boom: 0.496,
    boss: 0.550,
    rage: 0.573,
    splash: 0.225,
    hit: 0.559,
    ui: 0.522,
    warn: 0.977,
    win: 1.147,
    salute: 0.639
  };
  var meterState = { peak: 0, sum: 0, n: 0, blocks: 0 };

  function softCurve(k) {
    var n = 4096, c = new Float32Array(n);
    for (var i = 0; i < n; i++) {
      var x = i * 2 / (n - 1) - 1;
      c[i] = Math.tanh(k * x) / Math.tanh(k);
    }
    return c;
  }

  function init() {
    if (AC) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = 0.9;
      comp = AC.createDynamicsCompressor();
      comp.threshold.value = -12; comp.knee.value = 8; comp.ratio.value = 5;
      comp.attack.value = 0.004; comp.release.value = 0.16;
      limiter = AC.createWaveShaper();
      limiter.curve = softCurve(1.6); limiter.oversample = '2x';
      meter = AC.createScriptProcessor(1024, 1, 1);
      meter.onaudioprocess = function (ev) {
        var d = ev.inputBuffer.getChannelData(0);
        var pk = 0, sum = 0;
        for (var i = 0; i < d.length; i++) {
          var v = d[i] < 0 ? -d[i] : d[i];
          if (v > pk) pk = v;
          sum += d[i] * d[i];
        }
        if (pk > meterState.peak) meterState.peak = pk;
        meterState.sum += sum; meterState.n += d.length; meterState.blocks++;
      };
      meterSink = AC.createGain(); meterSink.gain.value = 0;
      master.connect(comp); comp.connect(limiter); limiter.connect(AC.destination);
      limiter.connect(meter); meter.connect(meterSink); meterSink.connect(AC.destination);
      sg = AC.createGain(); sg.gain.value = 0.85; sg.connect(master);
      for (var k = 0; k < 2; k++) {
        var g = AC.createGain(); g.gain.value = 0.0001; g.connect(master);
        TRACKS.push({ g: g, mood: null, step: 0, nextT: 0, live: false, stopAt: 0 });
      }
      var len = AC.sampleRate * 0.8;
      noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
      var dd = noiseBuf.getChannelData(0);
      for (var j = 0; j < len; j++) dd[j] = Math.random() * 2 - 1;
    } catch (e) { AC = null; }
  }
  function resume() {
    init();
    if (!AC) return;
    if (AC.state === 'suspended') AC.resume();
  }
  function now() { return AC ? AC.currentTime : 0; }

  /* ---------- SFX 버스 ---------- */
  function bus(name) {
    if (!AC) return null;
    var b = SFXB[name];
    if (!b) {
      b = AC.createGain();
      b.gain.value = TRIM[name] == null ? 1 : TRIM[name];
      b.connect(sg);
      SFXB[name] = b;
    }
    return b;
  }

  /* ---------- 기본 오실레이터 ---------- */
  function tone(freq, t0, dur, type, vol, dest, slide) {
    if (!AC) return;
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || sg);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(t0, dur, vol, freq, q, dest) {
    if (!AC || !noiseBuf) return;
    var s = AC.createBufferSource(); s.buffer = noiseBuf;
    var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900; f.Q.value = q || 0.8;
    var g = AC.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest || sg);
    s.start(t0); s.stop(t0 + dur + 0.02);
  }

  /* ---------- SFX ---------- */
  function sfxCannon(big) {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus(big ? 'volley' : 'cannon');
    noise(t, big ? 0.30 : 0.18, big ? 0.55 : 0.30, big ? 320 : 520, 0.7, d);
    tone(big ? 90 : 130, t, big ? 0.20 : 0.12, 'triangle', big ? 0.34 : 0.18, d, 40);
    if (big) tone(60, t + 0.02, 0.35, 'sine', 0.28, d, 28);
  }
  function sfxSplash() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('splash');
    noise(t, 0.22, 0.16, 1400, 0.6, d);
    tone(320, t, 0.14, 'sine', 0.10, d, 120);
  }
  function sfxHit() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('hit');
    noise(t, 0.10, 0.22, 780, 1.2, d);
    tone(220, t, 0.07, 'square', 0.10, d, 120);
  }
  /* 무기별 명중음 — 같은 피해라도 맞는 소리가 다르게 */
  function sfxHitW(kind) {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('hit');
    if (kind === 'harpoon' || kind === 'gatling') {
      tone(1500, t, 0.06, 'square', 0.06, d, 900);
      noise(t, 0.07, 0.12, 2600, 1.6, d);
    } else if (kind === 'mortar') {
      tone(90, t, 0.16, 'triangle', 0.16, d, 48);
      noise(t, 0.18, 0.20, 420, 0.7, d);
    } else if (kind === 'flame') {
      noise(t, 0.14, 0.10, 1500, 1.1, d);
      tone(340, t, 0.08, 'sawtooth', 0.03, d, 180);
    } else if (kind === 'swivel') {
      tone(760, t, 0.05, 'square', 0.07, d, 520);
      noise(t, 0.06, 0.10, 1200, 1.4, d);
    } else if (kind === 'escort') {
      tone(420, t, 0.05, 'square', 0.04, d, 300);
    } else if (kind === 'mine') {
      noise(t, 0.22, 0.24, 340, 0.7, d);
      tone(70, t, 0.22, 'sine', 0.18, d, 34);
    } else {
      // 현측 포탄: 나무 파편
      noise(t, 0.11, 0.20, 860, 1.3, d);
      tone(180, t, 0.08, 'square', 0.08, d, 96);
    }
  }
  function sfxBoom() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('boom');
    noise(t, 0.5, 0.45, 220, 0.5, d);
    tone(70, t, 0.4, 'sine', 0.32, d, 24);
  }
  function sfxCoin() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('coin');
    tone(1180, t, 0.06, 'square', 0.08, d);
    tone(1760, t + 0.055, 0.08, 'square', 0.07, d);
  }
  function sfxLevel() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('level');
    [523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.075, 0.16, 'square', 0.11, d); });
  }
  function sfxEvo() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('evo');
    [392, 523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, t + i * 0.06, 0.2, 'triangle', 0.12, d); });
    noise(t, 0.5, 0.14, 2400, 0.8, d);
  }
  function sfxRam() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('ram');
    tone(180, t, 0.24, 'sawtooth', 0.16, d, 520);
    noise(t, 0.3, 0.24, 1200, 0.5, d);
  }
  function sfxHurt() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('hurt');
    tone(160, t, 0.16, 'sawtooth', 0.16, d, 70);
    noise(t, 0.18, 0.16, 400, 0.7, d);
  }
  function sfxBoss() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('boss');
    tone(55, t, 1.2, 'sawtooth', 0.26, d, 40);
    tone(82, t + 0.1, 1.0, 'square', 0.12, d, 62);
    noise(t, 1.1, 0.2, 160, 0.6, d);
  }
  /* 보스 격노: 낮은 포효 + 상승하는 금속음 + 심장 박동 2회 */
  function sfxRage() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('rage');
    tone(44, t, 1.4, 'sawtooth', 0.30, d, 30);
    tone(66, t + 0.05, 1.2, 'square', 0.14, d, 44);
    noise(t, 1.3, 0.24, 180, 0.5, d);
    for (var i = 0; i < 4; i++) tone(220 + i * 55, t + 0.18 + i * 0.09, 0.5, 'sawtooth', 0.05, d, 160);
    tone(58, t + 0.75, 0.3, 'sine', 0.22, d, 40);
    tone(58, t + 1.05, 0.3, 'sine', 0.20, d, 40);
  }
  function sfxUi() {
    if (!AC || !sfxOn) return;
    tone(700, now(), 0.05, 'square', 0.06, bus('ui'));
  }
  function sfxWarn() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('warn');
    tone(880, t, 0.09, 'square', 0.07, d);
    tone(660, t + 0.11, 0.12, 'square', 0.07, d);
  }
  function sfxWin() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('win');
    [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, t + i * 0.11, 0.3, 'square', 0.1, d); });
  }
  /* 축포: 낮은 포성 3연발 + 금빛 종소리 */
  function sfxSalute() {
    if (!AC || !sfxOn) return;
    var t = now(), d = bus('salute');
    for (var i = 0; i < 3; i++) {
      noise(t + i * 0.17, 0.28, 0.20 - i * 0.03, 260 - i * 40, 0.5, d);
      tone(64 - i * 6, t + i * 0.17, 0.26, 'sine', 0.20, d, 26);
    }
    [1046, 1318, 1568].forEach(function (f, k) { tone(f, t + 0.42 + k * 0.07, 0.22, 'triangle', 0.07, d); });
  }

  /* ---------- BGM ---------- */
  /* 6/8 항해곡 — D 단조, 16스텝 */
  var SONGS = {
    sail: {
      bpm: 108, steps: 16,
      bass: [0, 0, 7, 0, 0, 0, 5, 0, 3, 3, 10, 3, 5, 5, 7, 7],
      lead: [14, -1, 17, 19, 17, -1, 14, 12, 10, -1, 12, 14, 15, -1, 17, -1],
      drums: [1, 0, 0, 2, 0, 0, 1, 0, 1, 0, 0, 2, 0, 0, 2, 0]
    },
    boss: {
      bpm: 138, steps: 16,
      bass: [0, 0, 1, 0, 0, 0, 6, 5, 0, 0, 1, 0, 3, 3, 6, 5],
      lead: [12, 13, 14, 15, 14, 13, 12, 10, 8, 10, 12, 13, 14, 15, 17, 14],
      drums: [1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 0, 2, 2]
    },
    port: {
      bpm: 84, steps: 16,
      bass: [0, 0, 0, 5, 3, 3, 3, 7, 5, 5, 5, 10, 7, 7, 5, 3],
      lead: [17, -1, 14, -1, 12, -1, 10, -1, 12, -1, 14, -1, 17, -1, 19, -1],
      drums: [1, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 2]
    }
  };

  function noteHz(base, semi) { return base * Math.pow(2, semi / 12); }

  function trackSong(tr, t) {
    var song = SONGS[tr.mood] || SONGS.sail;
    var beat = 60 / song.bpm / 2;
    var look = t + 0.25;
    while (tr.nextT < look) {
      if (tr.nextT < t - 0.2) tr.nextT = t + 0.05;
      var i = tr.step % song.steps;
      var b = song.bass[i];
      if (b >= 0) tone(noteHz(73.4, b), tr.nextT, beat * 1.5, 'triangle', 0.16, tr.g);
      var l = song.lead[i];
      if (l >= 0) {
        var hz = noteHz(146.8, l);
        tone(hz, tr.nextT, beat * (tr.mood === 'boss' ? 0.7 : 0.95), 'square', 0.045, tr.g);
        if (tr.mood === 'sail' && i % 4 === 0) tone(hz * 2, tr.nextT + 0.02, beat * 0.5, 'sine', 0.02, tr.g);
      }
      var dr = song.drums[i];
      if (dr === 1) noise(tr.nextT, 0.06, 0.05, 300, 1.2, tr.g);
      else if (dr === 2) noise(tr.nextT, 0.10, 0.07, 1800, 0.8, tr.g);
      if (i % 8 === 0) noise(tr.nextT, 0.12, 0.10, 120, 0.9, tr.g);
      tr.nextT += beat;
      tr.step++;
    }
    if (tr.step > 100000) tr.step = 0;
  }

  function schedule() {
    if (!AC || !musicOn || muted) return;
    var t = AC.currentTime;
    for (var k = 0; k < TRACKS.length; k++) {
      var tr = TRACKS[k];
      if (!tr.live) continue;
      if (tr.stopAt && t > tr.stopAt) {
        tr.live = false; tr.stopAt = 0;
        tr.g.gain.cancelScheduledValues(t);
        tr.g.gain.setValueAtTime(0.0001, t);
        continue;
      }
      trackSong(tr, t);
    }
  }
  function startMusic() {
    init();
    if (!AC) return;
    if (started) return;
    started = true;
    var tr = TRACKS[active];
    tr.mood = mood; tr.step = 0; tr.live = true; tr.stopAt = 0;
    tr.nextT = AC.currentTime + 0.08;
    tr.g.gain.cancelScheduledValues(AC.currentTime);
    tr.g.gain.setValueAtTime(0.0001, AC.currentTime);
    tr.g.gain.linearRampToValueAtTime(MG_LVL * (MOODVOL[mood] || 1), AC.currentTime + 0.35);
    schedule();
    timer = setInterval(schedule, 90);
  }

  /* 무드 전환: 두 채널을 0.6초 겹쳐 크로스페이드 (이전 곡이 사라지기 전에 새 곡이 들어온다) */
  function setMood(m) {
    if (mood === m) return;
    mood = m;
    if (!AC || !started) return;
    var t = AC.currentTime;
    var old = TRACKS[active];
    var nw = TRACKS[1 - active];
    active = 1 - active;
    if (old.live) {
      old.g.gain.cancelScheduledValues(t);
      old.g.gain.setValueAtTime(Math.max(0.0001, old.g.gain.value), t);
      old.g.gain.linearRampToValueAtTime(0.0001, t + XF);
      old.stopAt = t + XF + 0.05;
    }
    nw.mood = m; nw.step = 0; nw.nextT = t + 0.02; nw.live = true; nw.stopAt = 0;
    nw.g.gain.cancelScheduledValues(t);
    nw.g.gain.setValueAtTime(Math.max(0.0001, nw.g.gain.value), t);
    nw.g.gain.linearRampToValueAtTime(MG_LVL * (MOODVOL[m] || 1), t + XF);
    schedule();
  }
  function music(on) {
    musicOn = !!on;
    if (!AC) return;
    var t = AC.currentTime;
    for (var k = 0; k < TRACKS.length; k++) {
      var tr = TRACKS[k];
      var target = (musicOn && tr.live) ? MG_LVL * (MOODVOL[tr.mood] || 1) : 0.0001;
      tr.g.gain.cancelScheduledValues(t);
      tr.g.gain.setValueAtTime(Math.max(0.0001, tr.g.gain.value), t);
      tr.g.gain.linearRampToValueAtTime(target, t + 0.25);
    }
    if (on) startMusic();
  }
  function sfx(on) {
    sfxOn = !!on;
    if (sg) sg.gain.setTargetAtTime(sfxOn ? 0.85 : 0.0001, now(), 0.05);
  }
  function suspend(on) {
    if (!AC) return;
    muted = !!on;
    if (master) master.gain.setTargetAtTime(on ? 0.0001 : 0.9, now(), 0.05);
  }

  /* ---------- QA 훅 ---------- */
  function qaReset() { meterState.peak = 0; meterState.sum = 0; meterState.n = 0; meterState.blocks = 0; }
  function qaRead() {
    var peak = meterState.peak;
    var rms = meterState.n ? Math.sqrt(meterState.sum / meterState.n) : 0;
    return {
      peak: peak,
      peakDb: peak > 0 ? 20 * Math.log10(peak) : -120,
      rms: rms,
      rmsDb: rms > 0 ? 20 * Math.log10(rms) : -120,
      blocks: meterState.blocks,
      state: AC ? AC.state : 'none'
    };
  }
  function qaChannels() {
    return TRACKS.map(function (tr) {
      return { mood: tr.mood, gain: tr.live || tr.stopAt ? tr.g.gain.value : 0, live: tr.live, stopAt: tr.stopAt || 0 };
    });
  }
  function qaSet(name, val) { TRIM[name] = val; if (SFXB[name]) SFXB[name].gain.value = val; }
  function qaAll() {
    var out = {};
    Object.keys(TRIM).forEach(function (k) { out[k] = SFXB[k] ? SFXB[k].gain.value : TRIM[k]; });
    return out;
  }
  var qa = {
    reset: qaReset, read: qaRead, channels: qaChannels, setTrim: qaSet, trims: qaAll,
    trimTable: TRIM, level: MG_LVL, xfade: XF,
    play: function (name) {
      if (name === 'cannon') sfxCannon(false);
      else if (name === 'volley') sfxCannon(true);
      else if (name === 'splash') sfxSplash();
      else if (name === 'hit') sfxHit();
      else if (name === 'hit_mortar') sfxHitW('mortar');
      else if (name === 'hit_harpoon') sfxHitW('harpoon');
      else if (name === 'boom') sfxBoom();
      else if (name === 'coin') sfxCoin();
      else if (name === 'level') sfxLevel();
      else if (name === 'evo') sfxEvo();
      else if (name === 'ram') sfxRam();
      else if (name === 'hurt') sfxHurt();
      else if (name === 'boss') sfxBoss();
      else if (name === 'rage') sfxRage();
      else if (name === 'ui') sfxUi();
      else if (name === 'warn') sfxWarn();
      else if (name === 'win') sfxWin();
      else if (name === 'salute') sfxSalute();
      return true;
    },
    ctx: function () { return AC; }
  };

  return {
    resume: resume, startMusic: startMusic, setMood: setMood, music: music, sfx: sfx, suspend: suspend,
    cannon: sfxCannon, splash: sfxSplash, hit: sfxHit, hitW: sfxHitW, boom: sfxBoom, coin: sfxCoin, level: sfxLevel,
    evo: sfxEvo, ram: sfxRam, hurt: sfxHurt, boss: sfxBoss, rage: sfxRage, ui: sfxUi, warn: sfxWarn,
    win: sfxWin, salute: sfxSalute, qa: qa,
    get ctx() { return AC; }
  };
})();
