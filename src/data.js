/* ===================================================================
   IRON SAILS — data.js
   콘텐츠 표: 무기·패시브·진화·함장·선체·적·보스·해역·조선소·저장
   =================================================================== */
'use strict';

var D = (function () {
  var VERSION = '1.0.0';
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function dist(ax, ay, bx, by) { var dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); }
  function angDiff(a, b) { var d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; }

  /* ---------------- 무기 ---------------- */
  var WEAPONS = {
    broadside: {
      name: '현측 대포', icon: 'cannon', color: '#ffd166', max: 5,
      desc: '좌우 현측에서 일제 사격. 옆구리를 틀면 포문이 열린다.',
      evo: 'hellfire', evoName: '지옥불 일제 사격', evoPassive: 'powder',
      evoDesc: '화약과 함께 → 모든 포탄이 불을 뿜고 폭발한다.'
    },
    swivel: {
      name: '선회포', icon: 'swivel', color: '#8ce0ff', max: 5,
      desc: '전방위 자동 추적 포. 어느 쪽 적이든 알아서 쏜다.',
      evo: 'gatling', evoName: '개틀링 선회포', evoPassive: 'gunner',
      evoDesc: '장전수와 함께 → 탄환이 폭풍처럼 쏟아진다.'
    },
    harpoon: {
      name: '연쇄 작살', icon: 'harpoon', color: '#b7a6ff', max: 5,
      desc: '가장 가까운 적을 꿰뚫고 번개가 옮겨 붙는다.',
      evo: 'storm', evoName: '폭풍 작살', evoPassive: 'sail',
      evoDesc: '돛과 함께 → 번개가 사슬처럼 멀리까지 뻗는다.'
    },
    mortar: {
      name: '유탄 박격포', icon: 'mortar', color: '#ffab6e', max: 5,
      desc: '포물선으로 떨어져 물기둥을 세우는 광역 폭발.',
      evo: 'magnetar', evoName: '자력 박격포', evoPassive: 'magnet',
      evoDesc: '인양 자석과 함께 → 착탄점이 적을 빨아들인다.'
    },
    flame: {
      name: '화염 방사선', icon: 'flame', color: '#ff7a4d', max: 5,
      desc: '배 앞쪽에 화염을 뿜어 가까운 적을 태운다.',
      evo: 'magma', evoName: '용암 항적', evoPassive: 'ramplate',
      evoDesc: '충각 철갑과 함께 → 지나간 자리에 용암이 남는다.'
    },
    escort: {
      name: '호위 슬루프', icon: 'escort', color: '#8ef0b0', max: 5,
      desc: '작은 아군 배가 따라다니며 함께 쏜다.',
      evo: 'fleet', evoName: '전투 편대', evoPassive: 'oak',
      evoDesc: '참나무 선체와 함께 → 2척이 되어 더 튼튼해진다.'
    }
  };

  var PASSIVES = {
    powder: { name: '화약', icon: 'powder', color: '#ffd166', max: 5, desc: '모든 포탄 피해 +15%.', stat: '공격력' },
    gunner: { name: '장전수', icon: 'gunner', color: '#8ce0ff', max: 5, desc: '모든 무기 공격 속도 +12%.', stat: '공속' },
    sail: { name: '돛', icon: 'sail', color: '#eafff5', max: 5, desc: '항해 속도 +7%, 선회 +8%.', stat: '기동' },
    oak: { name: '참나무 선체', icon: 'oak', color: '#c9a06a', max: 5, desc: '최대 선체 +18, 매초 0.4 회복.', stat: '선체' },
    magnet: { name: '인양 자석', icon: 'magnet', color: '#ff8fb1', max: 5, desc: '금화 인양 범위 +35%.', stat: '인양' },
    ramplate: { name: '충각 철갑', icon: 'ramplate', color: '#b9c4d6', max: 5, desc: '돌격 피해 +40%, 쿨다운 -8%.', stat: '돌격' }
  };

  var EVOLUTIONS = {
    hellfire: { base: 'broadside', name: '지옥불 일제 사격', icon: 'cannon', color: '#ff7a4d', desc: '일제 사격이 폭발하는 화염탄이 된다.' },
    gatling: { base: 'swivel', name: '개틀링 선회포', icon: 'swivel', color: '#ffd166', desc: '선회포가 2연장 고속 사격이 된다.' },
    storm: { base: 'harpoon', name: '폭풍 작살', icon: 'harpoon', color: '#8ce0ff', desc: '작살이 더 많은 적에게 번개를 옮긴다.' },
    magnetar: { base: 'mortar', name: '자력 박격포', icon: 'mortar', color: '#d9a6ff', desc: '착탄점이 적을 끌어당겨 함께 폭발한다.' },
    magma: { base: 'flame', name: '용암 항적', icon: 'flame', color: '#ffab3d', desc: '항해 중 지나간 자리에 용암 웅덩이가 남는다.' },
    fleet: { base: 'escort', name: '전투 편대', icon: 'escort', color: '#8ef0b0', desc: '호위함이 2척이 되고 더 강해진다.' }
  };

  /* ---------------- 함장 ---------------- */
  var CAPTAINS = {
    jack: {
      name: '해적 선장 잭', short: '잭', sprite: 'cap_jack', color: '#ffd166',
      trait: '현측 대포 피해 +20%', start: 'broadside',
      desc: '옆구리를 틀어 일제 사격을 꽂는 정통 해적.',
      perk: { broadside: 1.2 }
    },
    lina: {
      name: '폭풍 항해사 리나', short: '리나', sprite: 'cap_lina', color: '#8ce0ff',
      trait: '기동 +12%, 작살 피해 +20%', start: 'harpoon',
      desc: '돛과 닻줄을 다뤄 적을 묶고 도는 사냥꾼.',
      perk: { speed: 1.12, harpoon: 1.2 }
    },
    bram: {
      name: '철갑 제독 브람', short: '브람', sprite: 'cap_bram', color: '#b9c4d6',
      trait: '선체 +30, 돌격 피해 +50%', start: 'ram',
      desc: '철갑을 두르고 들이받는 것이 최고의 예포.',
      perk: { hp: 30, ram: 1.5 }
    }
  };

  /* ---------------- 선체 단계 ---------------- */
  var HULLS = [
    { at: 1, id: 'sloop', name: '슬루프', sprite: 'ship_sloop', w: 62, ports: 1, hp: 0, dmg: 0 },
    { at: 4, id: 'brig', name: '브리건틴', sprite: 'ship_brig', w: 76, ports: 2, hp: 26, dmg: 0.10 },
    { at: 8, id: 'galleon', name: '전열함', sprite: 'ship_galleon', w: 96, ports: 3, hp: 64, dmg: 0.22 }
  ];
  function hullFor(level) {
    var h = HULLS[0];
    for (var i = 0; i < HULLS.length; i++) if (level >= HULLS[i].at) h = HULLS[i];
    return h;
  }

  /* ---------------- 적 ---------------- */
  var ENEMIES = {
    sloop: { name: '해적 슬루프', sprite: 'e_sloop', w: 46, r: 20, hp: 24, spd: 96, gold: 3, xp: 2, kind: 'sail' },
    ram: { name: '충각 쾌속정', sprite: 'e_ram', w: 40, r: 17, hp: 14, spd: 168, gold: 3, xp: 2, kind: 'ram' },
    barge: { name: '포탄 바지선', sprite: 'e_barge', w: 52, r: 24, hp: 40, spd: 52, gold: 4, xp: 3, kind: 'bomb' },
    fire: { name: '화공선', sprite: 'e_fire', w: 44, r: 19, hp: 20, spd: 142, gold: 4, xp: 3, kind: 'fire' },
    iron: { name: '철갑함', sprite: 'e_iron', w: 64, r: 28, hp: 110, spd: 62, gold: 7, xp: 5, kind: 'volley' },
    galleon: { name: '박격포 갤리온', sprite: 'e_galleon', w: 76, r: 33, hp: 160, spd: 50, gold: 10, xp: 7, kind: 'barrage' }
  };

  var BOSSES = {
    kraken: {
      name: '심해의 크라켄', sprite: 'boss_kraken', w: 210, r: 62, hp: 5800, spd: 30,
      kind: 'kraken', color: '#8f6cff', title: '1해역의 주인'
    },
    volcano: {
      name: '철갑 화산선 바르바로사', sprite: 'boss_volcano', w: 190, r: 56, hp: 9400, spd: 46,
      kind: 'volcano', color: '#ff7a3d', title: '2해역의 주인'
    },
    ghost: {
      name: '유령 전열함 플라잉 호크', sprite: 'boss_ghost', w: 210, r: 58, hp: 13000, spd: 60,
      kind: 'ghost', color: '#7bffd8', title: '3해역의 주인'
    }
  };

  /* ---------------- 해역 ---------------- */
  var ZONES = [
    {
      id: 'emerald', name: '에메랄드 여울', en: 'EMERALD SHALLOWS', time: 240,
      sea: '#0f6f7d', sea2: '#0a4f63', foam: '#cdf6ef', sky: 'turquoise',
      enemies: ['sloop', 'sloop', 'ram', 'barge'], boss: 'kraken',
      desc: '낮의 여울. 해적 무리가 얕은 물을 휘젓는다.',
      reward: 120
    },
    {
      id: 'volcano', name: '석양 화산 해협', en: 'EMBER STRAIT', time: 300,
      sea: '#5a3020', sea2: '#7a3a1c', foam: '#ffd9a8', sky: 'sunset',
      enemies: ['fire', 'iron', 'sloop', 'barge', 'ram'], boss: 'volcano',
      desc: '노을이 타는 해협. 화공선과 철갑함이 길을 막는다.',
      reward: 220
    },
    {
      id: 'frozen', name: '얼어붙은 유령해', en: 'FROZEN HAUNT', time: 300,
      sea: '#16495c', sea2: '#0d3446', foam: '#d8fbff', sky: 'glacier',
      enemies: ['iron', 'galleon', 'ram', 'fire', 'sloop'], boss: 'ghost',
      desc: '유빙 사이로 유령선이 떠다니는 북해.',
      reward: 360
    }
  ];

  /* ---------------- 항구 조선소 (영구 성장) ---------------- */
  var YARD = [
    { id: 'hull', name: '선체 보강', icon: 'oak', desc: '최대 선체 +14', max: 6, cost: 140, step: 1.9 },
    { id: 'powder', name: '포격 강화', icon: 'powder', desc: '모든 피해 +4%', max: 6, cost: 160, step: 1.9 },
    { id: 'gunner', name: '장전 훈련', icon: 'gunner', desc: '모든 공속 +3%', max: 6, cost: 150, step: 1.9 },
    { id: 'sail', name: '돛 개량', icon: 'sail', desc: '항해 속도 +2%', max: 6, cost: 130, step: 1.9 },
    { id: 'magnet', name: '인양 자석', icon: 'magnet', desc: '금화 인양 범위 +20%', max: 6, cost: 120, step: 1.85 },
    { id: 'start', name: '출항 자금', icon: 'coin', desc: '출항 금화 +25', max: 6, cost: 110, step: 1.8 },
    { id: 'level', name: '출항 등급', icon: 'level', desc: '시작 레벨 +1', max: 3, cost: 420, step: 3.0 },
    { id: 'escort', name: '영구 호위함', icon: 'escort', desc: '출항 시 호위 슬루프 1척', max: 1, cost: 900, step: 1 }
  ];

  function yardCost(u) {
    var i = meta.up[u.id] || 0;
    return Math.round(u.cost * Math.pow(u.step, i));
  }

  /* ---------------- 저장 ---------------- */
  var KEY = 'iron-sails-save-v1';
  var RUN_KEY = 'iron-sails-run-v1';
  var meta = null;
  function freshMeta() {
    return {
      gold: 0, up: {}, caps: { jack: 1, lina: 0, bram: 0 },
      best: { zone: 0, time: 0, kills: 0, endless: 0, runs: 0, boss: 0 },
      endless: false, seenShip: false,
      settings: { music: true, sfx: true },
      version: VERSION
    };
  }
  function loadMeta() {
    meta = freshMeta();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          meta.gold = o.gold | 0;
          meta.up = o.up || {};
          meta.caps = Object.assign(meta.caps, o.caps || {});
          meta.best = Object.assign(meta.best, o.best || {});
          meta.endless = !!o.endless;
          meta.seenShip = !!o.seenShip;
          meta.settings = Object.assign(meta.settings, o.settings || {});
        }
      }
    } catch (e) { }
    return meta;
  }
  function saveMeta() {
    try { localStorage.setItem(KEY, JSON.stringify(meta)); } catch (e) { }
  }
  function capCost(id) {
    var n = meta.caps[id] || 0;
    if (n) return 0;
    return id === 'lina' ? 700 : id === 'bram' ? 1100 : 0;
  }

  var CAPTION = '조타와 현측 사격, 단 하나의 돌격 버튼.';

  return {
    VERSION: VERSION, TAU: TAU, clamp: clamp, lerp: lerp, rand: rand, pick: pick, dist: dist, angDiff: angDiff,
    WEAPONS: WEAPONS, PASSIVES: PASSIVES, EVOLUTIONS: EVOLUTIONS, CAPTAINS: CAPTAINS,
    HULLS: HULLS, hullFor: hullFor, ENEMIES: ENEMIES, BOSSES: BOSSES, ZONES: ZONES, YARD: YARD,
    yardCost: yardCost, KEY: KEY, RUN_KEY: RUN_KEY, meta: meta, loadMeta: loadMeta, saveMeta: saveMeta, freshMeta: freshMeta,
    capCost: capCost, CAPTION: CAPTION,
    get M() { return meta; }
  };
})();
