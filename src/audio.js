/* ===================================================================
   IRON SAILS — audio.js
   WebAudio 칩튠: 항해·보스 BGM + 대포/물기둥/돌격/레벨업 SFX
   =================================================================== */
'use strict';

var A = (function () {
  var AC = null, master = null, mg = null, sg = null, noiseBuf = null;
  var musicOn = true, sfxOn = true, mood = 'sail';
  var started = false, timer = null, nextT = 0, step = 0;
  var muted = false;

  function init() {
    if (AC) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = 0.9;
      var lim = AC.createDynamicsCompressor();
      lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.18;
      master.connect(lim); lim.connect(AC.destination);
      mg = AC.createGain(); mg.gain.value = 0.20; mg.connect(master);
      sg = AC.createGain(); sg.gain.value = 0.55; sg.connect(master);
      // noise
      var len = AC.sampleRate * 0.8;
      noiseBuf = AC.createBuffer(1, len, AC.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { AC = null; }
  }
  function resume() {
    init();
    if (!AC) return;
    if (AC.state === 'suspended') AC.resume();
  }
  function now() { return AC ? AC.currentTime : 0; }

  /* ---------- 기본 오실레이터 ---------- */
  function tone(freq, t0, dur, type, vol, dest, slide) {
    if (!AC) return;
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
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
    var t = now();
    noise(t, big ? 0.30 : 0.18, big ? 0.55 : 0.30, big ? 320 : 520, 0.7);
    tone(big ? 90 : 130, t, big ? 0.20 : 0.12, 'triangle', big ? 0.34 : 0.18, sg, 40);
    if (big) tone(60, t + 0.02, 0.35, 'sine', 0.28, sg, 28);
  }
  function sfxSplash() {
    if (!AC || !sfxOn) return;
    var t = now();
    noise(t, 0.22, 0.16, 1400, 0.6);
    tone(320, t, 0.14, 'sine', 0.10, sg, 120);
  }
  function sfxHit() {
    if (!AC || !sfxOn) return;
    var t = now();
    noise(t, 0.10, 0.22, 780, 1.2);
    tone(220, t, 0.07, 'square', 0.10, sg, 120);
  }
  function sfxBoom() {
    if (!AC || !sfxOn) return;
    var t = now();
    noise(t, 0.5, 0.45, 220, 0.5);
    tone(70, t, 0.4, 'sine', 0.32, sg, 24);
  }
  function sfxCoin() {
    if (!AC || !sfxOn) return;
    var t = now();
    tone(1180, t, 0.06, 'square', 0.08);
    tone(1760, t + 0.055, 0.08, 'square', 0.07);
  }
  function sfxLevel() {
    if (!AC || !sfxOn) return;
    var t = now();
    [523, 659, 784, 1046].forEach(function (f, i) { tone(f, t + i * 0.075, 0.16, 'square', 0.11); });
  }
  function sfxEvo() {
    if (!AC || !sfxOn) return;
    var t = now();
    [392, 523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, t + i * 0.06, 0.2, 'triangle', 0.12); });
    noise(t, 0.5, 0.14, 2400, 0.8);
  }
  function sfxRam() {
    if (!AC || !sfxOn) return;
    var t = now();
    tone(180, t, 0.24, 'sawtooth', 0.16, sg, 520);
    noise(t, 0.3, 0.24, 1200, 0.5);
  }
  function sfxHurt() {
    if (!AC || !sfxOn) return;
    var t = now();
    tone(160, t, 0.16, 'sawtooth', 0.16, sg, 70);
    noise(t, 0.18, 0.16, 400, 0.7);
  }
  function sfxBoss() {
    if (!AC || !sfxOn) return;
    var t = now();
    tone(55, t, 1.2, 'sawtooth', 0.26, sg, 40);
    tone(82, t + 0.1, 1.0, 'square', 0.12, sg, 62);
    noise(t, 1.1, 0.2, 160, 0.6);
  }
  function sfxUi() {
    if (!AC || !sfxOn) return;
    tone(700, now(), 0.05, 'square', 0.06);
  }
  function sfxWarn() {
    if (!AC || !sfxOn) return;
    var t = now();
    tone(880, t, 0.09, 'square', 0.07);
    tone(660, t + 0.11, 0.12, 'square', 0.07);
  }
  function sfxWin() {
    if (!AC || !sfxOn) return;
    var t = now();
    [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, t + i * 0.11, 0.3, 'square', 0.1); });
  }
  /* 축포: 낮은 포성 3연발 + 금빛 종소리 */
  function sfxSalute() {
    if (!AC || !sfxOn) return;
    var t = now();
    for (var i = 0; i < 3; i++) {
      noise(t + i * 0.17, 0.28, 0.20 - i * 0.03, 260 - i * 40, 0.5);
      tone(64 - i * 6, t + i * 0.17, 0.26, 'sine', 0.20, sg, 26);
    }
    [1046, 1318, 1568].forEach(function (f, k) { tone(f, t + 0.42 + k * 0.07, 0.22, 'triangle', 0.07); });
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
  var SCALE = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 22, 24, 26, 27, 29, 31, 32];

  function noteHz(base, semi) { return base * Math.pow(2, semi / 12); }

  function schedule() {
    if (!AC || !musicOn || muted) return;
    var song = SONGS[mood] || SONGS.sail;
    var beat = 60 / song.bpm / 2;
    var look = AC.currentTime + 0.25;
    while (nextT < look) {
      var i = step % song.steps;
      if (nextT < AC.currentTime - 0.2) nextT = AC.currentTime + 0.05;
      var b = song.bass[i];
      if (b >= 0) tone(noteHz(73.4, b), nextT, beat * 1.5, 'triangle', 0.16, mg);
      var l = song.lead[i];
      if (l >= 0) {
        var hz = noteHz(146.8, l);
        tone(hz, nextT, beat * (mood === 'boss' ? 0.7 : 0.95), 'square', 0.045, mg);
        if (mood === 'sail' && i % 4 === 0) tone(hz * 2, nextT + 0.02, beat * 0.5, 'sine', 0.02, mg);
      }
      var d = song.drums[i];
      if (d === 1) noise(nextT, 0.06, 0.05, 300, 1.2, mg);
      else if (d === 2) noise(nextT, 0.10, 0.07, 1800, 0.8, mg);
      // 6/8 셔플 강세
      if (i % 8 === 0) noise(nextT, 0.12, 0.10, 120, 0.9, mg);
      nextT += beat;
      step++;
    }
    if (step > 100000) { step = 0; }
  }
  function startMusic() {
    init();
    if (!AC) return;
    if (started) return;
    started = true;
    nextT = AC.currentTime + 0.08;
    step = 0;
    schedule();
    timer = setInterval(schedule, 90);
  }
  function setMood(m) { if (mood !== m) { mood = m; step = 0; } }
  function music(on) {
    musicOn = !!on;
    if (mg) mg.gain.setTargetAtTime(musicOn ? 0.20 : 0, now(), 0.1);
    if (on) startMusic();
  }
  function sfx(on) {
    sfxOn = !!on;
    if (sg) sg.gain.setTargetAtTime(sfxOn ? 0.55 : 0, now(), 0.05);
  }
  function suspend(on) {
    if (!AC) return;
    muted = !!on;
    if (master) master.gain.setTargetAtTime(on ? 0 : 0.9, now(), 0.05);
  }

  return {
    resume: resume, startMusic: startMusic, setMood: setMood, music: music, sfx: sfx, suspend: suspend,
    cannon: sfxCannon, splash: sfxSplash, hit: sfxHit, boom: sfxBoom, coin: sfxCoin, level: sfxLevel,
    evo: sfxEvo, ram: sfxRam, hurt: sfxHurt, boss: sfxBoss, ui: sfxUi, warn: sfxWarn, win: sfxWin,
    salute: sfxSalute,
    get ctx() { return AC; }
  };
})();
