/* ===================================================================
   IRON SAILS — data.js
   콘텐츠 표: 무기·패시브·진화·함장·선체·적·보스·해역·조선소·저장
   =================================================================== */
'use strict';

var D = (function () {
  var VERSION = '1.4.0';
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

  /* ---------------- 해적 보물 8종 (전투 유물) ---------------- */
  var RELICS = {
    ghostcrew: { name: '유령 선원', icon: 'ghostcrew', color: '#b7f0ff', desc: '매초 선체 1.2 회복 · 모든 무기 공속 +8%' },
    ricochet: { name: '도탄 포탄', icon: 'ricochet', color: '#ffd166', desc: '포탄이 명중하면 가장 가까운 다른 적에게 한 번 튕겨 60% 피해' },
    boltchain: { name: '번개 작살', icon: 'boltchain', color: '#8ce0ff', desc: '치명타가 터지면 주변 2척에 번개가 옮겨 붙어 45% 피해' },
    goldbullet: { name: '황금 탄환', icon: 'goldbullet', color: '#ffe08a', desc: '적을 격침할 때마다 금화 +1' },
    steelram: { name: '강철 뱃머리', icon: 'steelram', color: '#c9d3e0', desc: '돌격 쿨다운 -30% · 돌격 명중 시 전방 충격파' },
    flametrail: { name: '화염 항적', icon: 'flametrail', color: '#ff9a4d', desc: '항해 경로에 불길이 남아 지나온 적을 태운다' },
    kegmaster: { name: '화약통 명인', icon: 'kegmaster', color: '#ffb066', desc: '기뢰 폭발 피해 +60% · 폭발 반경 +25% · 기뢰 2배 등장' },
    windward: { name: '순풍의 인장', icon: 'windward', color: '#8ce0ff', desc: '순풍 해류 버프 +50% · 해류가 더 자주 흐른다' }
  };

  /* ---------------- 바다 기믹 3종 (도감 설명) ---------------- */
  var GIMMICKS = [
    { id: 'current', name: '순풍 해류', icon: 'current', color: '#8ce0ff', desc: '밝은 물결 띠를 타면 이동 +35% · 장전 +20%. 적을 따돌리거나 들이받기 좋다.' },
    { id: 'mine', name: '해상 기뢰', icon: 'mine', color: '#ffb066', desc: '떠 있는 기뢰·화약통. 포탄이나 돌격으로 건드리면 크게 폭발해 주변 적함을 불태운다. 플레이어는 안전.' },
    { id: 'drift', name: '표류 보물', icon: 'drift', color: '#ffd166', desc: '바다를 떠도는 보급 상자. 수리 · 자석 흡수 · 금화 중 하나를 준다. 가장자리 마커를 따라가자.' }
  ];

  /* ---------------- 함장 ---------------- */
  var CAPTAINS = {
    jack: {
      name: '해적 선장 잭', short: '잭', sprite: 'cap_jack', color: '#ffd166',
      trait: '현측 대포 피해 +20% · 폭발 범위 +10%', start: 'broadside',
      desc: '옆구리를 틀어 일제 사격을 꽂는 정통 해적. 포탄이 떨어지면 작게 터진다.',
      perk: { broadside: 1.2, portSplash: 1 }
    },
    lina: {
      name: '폭풍 항해사 리나', short: '리나', sprite: 'cap_lina', color: '#8ce0ff',
      trait: '기동 +12% · 선회 +20% · 2연발 작살', start: 'harpoon',
      desc: '돛과 닻줄을 다뤄 적을 묶고 도는 사냥꾼. 작살을 한 번에 두 자루 던진다.',
      perk: { speed: 1.12, turn: 1.2, harpoon: 1.2, twinHarpoon: 1 }
    },
    bram: {
      name: '철갑 제독 브람', short: '브람', sprite: 'cap_bram', color: '#b9c4d6',
      trait: '선체 +30 · 돌격 피해 +50% · 돌격 충격파', start: 'ram',
      desc: '철갑을 두르고 들이받는 것이 최고의 예포. 충각이 닿으면 충격파가 터진다.',
      perk: { hp: 30, ram: 1.5, ramShock: 1 }
    }
  };

  /* ---------------- 선체 단계 ---------------- */
  var HULLS = [
    { at: 1, id: 'sloop', name: '슬루프', sprite: 'ship_sloop', w: 62, ports: 1, hp: 0, dmg: 0, beam: 0.175 },
    { at: 4, id: 'brig', name: '브리건틴', sprite: 'ship_brig', w: 76, ports: 2, hp: 26, dmg: 0.10, beam: 0.160 },
    { at: 8, id: 'galleon', name: '전열함', sprite: 'ship_galleon', w: 96, ports: 3, hp: 64, dmg: 0.22, beam: 0.135 }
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
      id: 'emerald', name: '에메랄드 여울', en: 'EMERALD SHALLOWS', time: 150,
      sea: '#0f6f7d', sea2: '#0a4f63', foam: '#cdf6ef', sky: 'turquoise',
      enemies: ['sloop', 'sloop', 'ram', 'barge'], boss: 'kraken',
      desc: '낮의 여울. 해적 무리가 얕은 물을 휘젓는다.',
      reward: 120
    },
    {
      id: 'volcano', name: '석양 화산 해협', en: 'EMBER STRAIT', time: 150,
      sea: '#5a3020', sea2: '#7a3a1c', foam: '#ffd9a8', sky: 'sunset',
      enemies: ['fire', 'iron', 'sloop', 'barge', 'ram'], boss: 'volcano',
      desc: '노을이 타는 해협. 화공선과 철갑함이 길을 막는다.',
      reward: 220
    },
    {
      id: 'frozen', name: '얼어붙은 유령해', en: 'FROZEN HAUNT', time: 150,
      sea: '#16495c', sea2: '#0d3446', foam: '#d8fbff', sky: 'glacier',
      enemies: ['iron', 'galleon', 'ram', 'fire', 'sloop'], boss: 'ghost',
      desc: '유빙 사이로 유령선이 떠다니는 북해.',
      reward: 360
    }
  ];

  /* ---------------- 오늘의 항해 (Daily Voyage) ---------------- */
  var DAILY_MODS = [
    { id: 'tailwind', name: '순풍', short: '항해 속도 +25%', color: '#8ce0ff', desc: '돛이 부풀어 배가 빨라집니다.' },
    { id: 'fog', name: '짙은 안개', short: '시야가 좁아집니다', color: '#cfe3ef', desc: '안개가 깔려 멀리 보이지 않습니다.' },
    { id: 'treasure', name: '보물의 바다', short: '금화 2배', color: '#ffd166', desc: '떨어진 금화가 두 배로 쌓입니다.' },
    { id: 'swarm', name: '해적의 날', short: '적 함대 1.5배', color: '#ff8f7a', desc: '해적 떼가 떼로 몰려옵니다.' },
    { id: 'gale', name: '거센 바람', short: '적이 빠르고 선회가 둔함', color: '#b7a6ff', desc: '적함이 빨라지고 키가 무거워집니다.' },
    { id: 'iron', name: '철갑 함대', short: '철갑함이 몰려옴', color: '#b9c4d6', desc: '단단한 철갑함이 자주 나옵니다.' }
  ];
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0);
  }
  function todayKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function dailyModsFor(key) {
    var seed = hashStr('iron-sails-daily-' + key);
    var pool = DAILY_MODS.slice();
    var out = [];
    for (var k = 0; k < 2; k++) {
      seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      var r = ((t ^ t >>> 14) >>> 0) / 4294967296;
      var idx = Math.floor(r * pool.length) % pool.length;
      out.push(pool.splice(idx, 1)[0]);
    }
    return out;
  }

  /* ---------------- 도감 ---------------- */
  var ENEMY_INFO = {
    sloop: '해적 무리의 발. 옆구리를 향해 예고 사격을 흩뿌린다.',
    ram: '닻을 떼고 곧장 들이받는 쾌속정. 얇지만 빠르다.',
    barge: '멀리서 박격포를 쏘아 올리는 바지선. 착탄 지점을 피하자.',
    fire: '불을 싣고 부딪히려 달려드는 화공선. 붙기 전에 격침.',
    iron: '철판을 두른 중무장함. 정면에서 쏟아지는 일제 사격이 아프다.',
    galleon: '포문을 가득 채운 박격포 갤리온. 해역의 실질적 중간 보스.',
  };
  function codexEntries() {
    var out = [];
    HULLS.forEach(function (h) {
      out.push({ grp: 'hull', id: h.id, name: h.name, sprite: h.sprite, kind: 'sprite',
        desc: '선체 ' + h.ports + '문 · ' + (h.at === 1 ? '출항 등급' : 'Lv ' + h.at + ' 도달 시 진화') });
    });
    Object.keys(WEAPONS).forEach(function (id) {
      var w = WEAPONS[id];
      out.push({ grp: 'wep', id: id, name: w.name, icon: w.icon, kind: 'icon', desc: w.desc + ' (' + w.evoDesc + ')' });
    });
    Object.keys(EVOLUTIONS).forEach(function (id) {
      var e = EVOLUTIONS[id];
      out.push({ grp: 'evo', id: id, name: e.name, icon: e.icon, kind: 'icon', desc: e.desc });
    });
    Object.keys(ENEMIES).forEach(function (id) {
      var e = ENEMIES[id];
      out.push({ grp: 'enemy', id: id, name: e.name, sprite: e.sprite, kind: 'sprite', desc: ENEMY_INFO[id] || '' });
    });
    Object.keys(BOSSES).forEach(function (id) {
      var b = BOSSES[id];
      out.push({ grp: 'boss', id: id, name: b.name, sprite: b.sprite, kind: 'sprite', desc: b.title + ' · 해역의 끝에서 기다린다. HP 절반에서 격노.' });
    });
    Object.keys(RELICS).forEach(function (id) {
      var r = RELICS[id];
      out.push({ grp: 'relic', id: id, name: r.name, icon: r.icon, kind: 'icon', desc: r.desc });
    });
    GIMMICKS.forEach(function (g) {
      out.push({ grp: 'gimmick', id: g.id, name: g.name, icon: g.icon, kind: 'icon', desc: g.desc });
    });
    ZONES.forEach(function (z, i) {
      out.push({ grp: 'zone', id: z.id, name: z.name, zone: i, kind: 'zone', desc: z.desc + ' · 보스 ' + BOSSES[z.boss].name });
    });
    return out;
  }
  var CODEX = codexEntries();

  /* ---------------- 업적 20 ---------------- */
  var ACH = [
    { id: 'first_sail', name: '첫 항해', desc: '항해를 시작했다', kind: 'runs', n: 1 },
    { id: 'kill_50', name: '해적 사냥꾼', desc: '누적 50척 격침', kind: 'kills', n: 50 },
    { id: 'kill_300', name: '바다의 공포', desc: '누적 300척 격침', kind: 'kills', n: 300 },
    { id: 'kill_1000', name: '전설의 함장', desc: '누적 1000척 격침', kind: 'kills', n: 1000 },
    { id: 'reach2', name: '항로 개척', desc: '2해역 도달', kind: 'zone', n: 2 },
    { id: 'reach3', name: '유령해의 끝', desc: '3해역 도달', kind: 'zone', n: 3 },
    { id: 'clear1', name: '첫 해역 돌파', desc: '보스를 처음 격침', kind: 'bosses', n: 1 },
    { id: 'clear3', name: '대항해 완주', desc: '해역 3곳을 모두 돌파', kind: 'clears', n: 3 },
    { id: 'endless', name: '끝없는 항해', desc: '끝없는 대항해 해금', kind: 'endless', n: 1 },
    { id: 'lv10', name: '브리건틴 함장', desc: '한 항해에서 Lv10', kind: 'maxLv', n: 10 },
    { id: 'lv16', name: '전열함의 주인', desc: '한 항해에서 Lv16', kind: 'maxLv', n: 16 },
    { id: 'hull3', name: '전열함', desc: '전열함까지 진화', kind: 'hull', n: 3 },
    { id: 'evo1', name: '첫 진화', desc: '무기를 한 번 진화', kind: 'evos', n: 1 },
    { id: 'evo6', name: '진화 수집가', desc: '진화 6종을 모두 달성', kind: 'evoSet', n: 6 },
    { id: 'gold1000', name: '황금 항해', desc: '한 항해에서 금화 1000', kind: 'gold', n: 1000 },
    { id: 'boss3', name: '보스 사냥꾼', desc: '보스 3종을 모두 격침', kind: 'bossSet', n: 3 },
    { id: 'daily3', name: '오늘도 항해', desc: '오늘의 항해 3회', kind: 'dailies', n: 3 },
    { id: 'caps3', name: '선원 모집', desc: '함장 3명 영입', kind: 'caps', n: 3 },
    { id: 'yard10', name: '조선소 단골', desc: '조선소 강화 10회', kind: 'yards', n: 10 },
    { id: 'codex15', name: '바다의 기록자', desc: '도감 15종 등록', kind: 'codex', n: 15 },
    { id: 'relic4', name: '보물 사냥꾼', desc: '한 항해에서 해적 보물 4종', kind: 'relics', n: 4 },
    { id: 'mine10', name: '기뢰 명인', desc: '기뢰 폭발로 누적 10척 격침', kind: 'mineKills', n: 10 }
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
  function freshStat() {
    return {
      runs: 0, kills: 0, bossKills: {}, clears: 0, maxLv: 1, evos: {}, evoSet: {},
      hullMax: 1, goldBest: 0, dailies: 0, yards: 0, codex: {}, mineKills: 0, relicSet: {}
    };
  }
  function freshMeta() {
    return {
      gold: 0, up: {}, caps: { jack: 1, lina: 0, bram: 0 },
      best: { zone: 0, time: 0, kills: 0, endless: 0, runs: 0, boss: 0 },
      endless: false, seenShip: false,
      stat: freshStat(), ach: {}, daily: { key: '', best: null, runs: 0 },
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
          meta.stat = Object.assign(freshStat(), o.stat || {});
          meta.stat.bossKills = o.stat && o.stat.bossKills ? o.stat.bossKills : {};
          meta.stat.evos = o.stat && o.stat.evos ? o.stat.evos : {};
          meta.stat.evoSet = o.stat && o.stat.evoSet ? o.stat.evoSet : {};
          meta.stat.codex = o.stat && o.stat.codex ? o.stat.codex : {};
          meta.ach = o.ach || {};
          meta.daily = Object.assign({ key: '', best: null, runs: 0 }, o.daily || {});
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
    RELICS: RELICS, GIMMICKS: GIMMICKS,
    HULLS: HULLS, hullFor: hullFor, ENEMIES: ENEMIES, BOSSES: BOSSES, ZONES: ZONES, YARD: YARD,
    DAILY_MODS: DAILY_MODS, todayKey: todayKey, dailyModsFor: dailyModsFor, hashStr: hashStr,
    CODEX: CODEX, ACH: ACH,
    yardCost: yardCost, KEY: KEY, RUN_KEY: RUN_KEY, meta: meta, loadMeta: loadMeta, saveMeta: saveMeta, freshMeta: freshMeta,
    capCost: capCost, CAPTION: CAPTION,
    get M() { return meta; }
  };
})();
