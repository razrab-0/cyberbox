'use strict';

const G = {
  atlas: null,
  city: null,
  npcs: [],
  pickups: [],
  missions: [],
  tracers: [],
  glowSpots: [],
  hour: 8,
  wanted: 0,
  secPerHour: 45,
  seed: 0,
  started: false,
  player: null
};

const keys = {};
let lastTime = 0;

function mapWalkable(map, x, y) {
  if (map === 'city') return G.city.walkable(x, y);
  const inter = interiorOf(G.city, map);
  return inter ? inter.walkable(x, y) : false;
}

function initWorld() {
  G.seed = (Date.now() % 1e9) ^ (Math.random() * 1e6 | 0);
  G.city = generateCity(G.seed);
  G.npcs = generateNPCs(G.city, G.seed);

  for (const b of G.city.buildings) {
    if (b.type === 'corp_hq') {
      b.roofProps.push({ x: b.x + (b.w >> 1), y: b.y + (b.h >> 1), kind: 'roof_heli' });
    }
    const prng = new RNG('roof:' + b.id);
    for (let i = 0; i < Math.floor(b.w * b.h / 18); i++) {
      const x = b.x + prng.int(0, b.w - 1);
      const y = b.y + prng.int(0, b.h - 1);
      if (x === b.door.x && y === b.door.y) continue;
      if (b.roofProps.some(q => Math.abs(q.x - x) < 3 && Math.abs(q.y - y) < 3)) continue;
      b.roofProps.push({ x: x, y: y, kind: prng.chance(0.5) ? 'prop_ac' : 'prop_vent' });
    }
    if (b.type === 'corp_hq' || b.type === 'club' || b.type === 'bar' || b.type === 'clinic') {
      const corp = b.corp ? G.city.corps.find(c => c.id === b.corp) : null;
      const col = corp ? corp.color : '#ff2bd6';
      G.glowSpots.push({ x: b.door.x + 0.5, y: b.door.y + 0.5, c: hexGlow(col) });
    }
  }
  G.glowSpots.push({ x: G.city.w / 2, y: G.city.h / 2, c: 'rgba(34,224,224,0.35)' });
}

function hexGlow(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 'rgba(' + r + ',' + g + ',' + b + ',0.5)';
}

function makePlayer(side) {
  const p = {
    x: 0, y: 0, map: 'city', dir: 0, phase: 0,
    hp: 100, maxhp: 100, dead: false,
    credits: 0, ammo: 0,
    side: side,
    rep: { punks: 0 },
    weapons: ['fists'],
    wi: 0,
    inv: [],
    implants: [],
    cool: 0,
    colors: { skin: '#e8b48a', hair: '#22e0e0', jacket: '#8e2a6e', pants: '#1e2630' }
  };
  if (side === 'punk') {
    p.credits = 250;
    p.weapons = ['fists', 'knife'];
    p.wi = 1;
    p.inv.push({ key: 'spray' });
    p.rep.punks = 30;
    for (const c of G.city.corps) p.rep[c.id] = -10;
    const sq = G.city.squats[0] || G.city.buildings[0];
    p.x = sq.entry.x; p.y = sq.entry.y;
  } else if (side === 'corp') {
    p.credits = 1000;
    p.weapons = ['fists', 'pistol'];
    p.wi = 1;
    p.ammo = 30;
    const hq = G.city.hq;
    p.rep[hq.corp] = 20;
    p.rep.punks = -20;
    p.x = hq.entry.x; p.y = hq.entry.y;
  } else {
    p.credits = 500;
    p.weapons = ['fists', 'pistol'];
    p.wi = 1;
    p.ammo = 20;
    const mid = { x: G.city.w / 2 | 0, y: G.city.h / 2 | 0 };
    for (let i = 0; i < 200; i++) {
      const x = mid.x + (Math.random() * 30 - 15 | 0);
      const y = mid.y + (Math.random() * 30 - 15 | 0);
      if (G.city.walkable(x, y)) { p.x = x; p.y = y; break; }
    }
  }
  return p;
}

function genMissions() {
  const M = [];
  const hq = G.city.hq;
  const corp = G.city.corps.find(c => c.id === hq.corp);
  const fixer = G.npcs.find(n => n.role === 'fixer');
  const handler = G.npcs.find(n => n.role === 'handler');
  const captain = G.npcs.find(n => n.role === 'captain');
  const boss = G.npcs.find(n => n.role === 'boss');

  const topKey = hq.intKey(hq.floors - 1);
  const topInter = interiorOf(G.city, topKey);
  const tspot = topInter.spots.desk[0] || topInter.spots.free[0] || [2, 2];
  G.pickups.push({
    id: 'chip_m1', map: topKey, x: tspot[0], y: tspot[1],
    kind: 'chip', chipId: 'm1', corp: corp.id, corpName: corp.name, value: 700
  });
  M.push({
    id: 'm1', side: 'punk', type: 'deliver', state: 'hidden',
    title: 'Слить данные ' + corp.name,
    desc: 'Проникни в ' + hq.name + ' (этаж ' + hq.floors + '), возьми датачип с серверов и отнеси его фиксеру.',
    reward: 800, chipId: 'm1', repPenalty: corp.id,
    target: { map: topKey, x: tspot[0], y: tspot[1] }
  });

  const hspot = { map: 'city', x: hq.entry.x, y: hq.entry.y };
  M.push({
    id: 'm2', side: 'punk', type: 'tag', state: 'hidden',
    title: 'Метка на стене ' + corp.name,
    desc: 'Купи баллон краски и пометь стену ' + hq.name + '. Затем вернись к фиксеру.',
    reward: 500, target: hspot
  });

  if (captain) {
    M.push({
      id: 'm3', side: 'punk', type: 'kill', state: 'hidden',
      title: 'Ликвидация капитана охраны',
      desc: 'Капитан охраны ' + corp.name + ' слишком ретивый. Устрани его.',
      reward: 1200, targetNpc: captain.id, repPenalty: corp.id,
      target: { map: captain.map, x: captain.x, y: captain.y }
    });
  }

  const squat = G.city.squats[0];
  if (squat) {
    const skey = squat.intKey(0);
    const sinter = interiorOf(G.city, skey);
    const sspot = sinter.spots.crate[0] || sinter.spots.free[0] || [2, 2];
    G.pickups.push({
      id: 'chip_m4', map: skey, x: sspot[0], y: sspot[1],
      kind: 'chip', chipId: 'm4', corp: corp.id, corpName: corp.name, value: 500
    });
    M.push({
      id: 'm4', side: 'corp', type: 'deliver', state: 'hidden',
      title: 'Возврат имущества',
      desc: 'Украденный датачип ' + corp.name + ' засветился в «' + squat.name + '». Верни его куратору.',
      reward: 800, chipId: 'm4', repPenalty: 'punks',
      target: { map: skey, x: sspot[0], y: sspot[1] }
    });
  }

  if (boss) {
    M.push({
      id: 'm5', side: 'corp', type: 'kill', state: 'hidden',
      title: 'Ликвидация главаря',
      desc: 'Главарь панков в «' + (squat ? squat.name : 'сквоте') + '» мешает бизнесу. Устрани его.',
      reward: 1000, targetNpc: boss.id, repPenalty: 'punks',
      target: { map: boss.map, x: boss.x, y: boss.y }
    });
  }

  const factory = G.city.buildings.find(b => b.type === 'factory') || G.city.buildings.find(b => b.type === 'office');
  if (factory) {
    const fkey = factory.intKey(0);
    const finter = interiorOf(G.city, fkey);
    const fspot = finter.spots.desk.find(([x, y]) => finter.t(x, y) === IT.TERMINAL) || finter.spots.desk[0] || [2, 2];
    M.push({
      id: 'm6', side: 'corp', type: 'audit', state: 'hidden',
      title: 'Аудит: ' + factory.name,
      desc: 'Взломай терминал в ' + factory.name + ' и слей данные аудита. Вернись к куратору.',
      reward: 600, target: { map: fkey, x: fspot[0], y: fspot[1] }
    });
  }

  G.missions = M;
}

function checkMissions() {
  const p = G.player;
  if (!p) return;
  for (const m of G.missions) {
    if (m.state !== 'offered') continue;
    if (m.type === 'deliver') {
      const has = p.inv.some(it => it.kind === 'chip' && it.chipId === m.chipId);
      if (has) {
        m.state = 'ready';
        UI.log('Датачип у тебя. Вернись к заказчику за оплатой.', 'good');
      }
    } else if (m.type === 'kill') {
      const t = G.npcs.find(n => n.id === m.targetNpc);
      if (t && t.dead) {
        m.state = 'ready';
        UI.log('Цель устранена. Вернись к заказчику.', 'good');
      }
    }
  }
}

function doTag(m) {
  const p = G.player;
  const idx = p.inv.findIndex(i => i.key === 'spray');
  if (idx < 0) return UI.log('Нужен баллон краски.', 'bad');
  p.inv.splice(idx, 1);
  m.state = 'ready';
  adjustRep('punks', 8);
  adjustRep(G.city.hq.corp, -8);
  UI.log('Стена помечена. Вернись к фиксеру за оплатой.', 'good');
}

function hackTerminal(map, x, y) {
  const p = G.player;
  const chance = 55 + (playerImplant('neural') ? 30 : 0);
  if (Math.random() * 100 < chance) {
    UI.log('Взлом удался.', 'good');
    const m = G.missions.find(q => q.type === 'audit' && q.state === 'offered' && q.target.map === map && q.target.x === x && q.target.y === y);
    if (m) {
      m.state = 'ready';
      UI.log('Данные аудита скачаны. Вернись к куратору.', 'good');
    } else {
      const found = 50 + Math.floor(Math.random() * 200);
      p.credits += found;
      UI.log('Найдено ' + found + ' ₡ на счетах.', 'good');
      adjustRep(G.city.hq.corp, -3);
    }
  } else {
    UI.log('Взлом провален! Сработала сигнализация.', 'bad');
    bumpWanted(1);
    alertSecurity(map, x, y, 14);
  }
  UI.hud();
}

function enterBuilding(b) {
  const key = b.intKey(0);
  const inter = interiorOf(G.city, key);
  const d = inter.door;
  const spots = [[d.x, d.y + 1], [d.x, d.y - 1], [d.x + 1, d.y], [d.x - 1, d.y]];
  let pos = [d.x, d.y];
  for (const [x, y] of spots) {
    if (inter.walkable(x, y)) { pos = [x, y]; break; }
  }
  G.player.map = key;
  G.player.x = pos[0];
  G.player.y = pos[1];
  UI.log('Ты вошёл: ' + b.name + '.', 'good');
  UI.hud();
}

function exitBuilding() {
  const b = buildingOfKey(G.city, G.player.map);
  G.player.map = 'city';
  G.player.x = b.entry.x;
  G.player.y = b.entry.y;
  UI.hud();
}

function changeFloor(dir) {
  const b = buildingOfKey(G.city, G.player.map);
  const cur = floorOfKey(G.player.map);
  const nf = cur + dir;
  if (nf < 0 || nf >= b.floors) return;
  const key = b.intKey(nf);
  const inter = interiorOf(G.city, key);
  const want = dir > 0 ? IT.STAIRS_DOWN : IT.STAIRS_UP;
  let pos = null;
  for (let y = 0; y < inter.h && !pos; y++) for (let x = 0; x < inter.w; x++) {
    if (inter.t(x, y) === want) { pos = [x, y]; break; }
  }
  if (!pos) pos = inter.spots.free[0] || [1, 1];
  G.player.map = key;
  G.player.x = pos[0];
  G.player.y = pos[1];
  UI.log('Этаж ' + (nf + 1) + '.', 'good');
  UI.hud();
}

function getActions() {
  const acts = [];
  const p = G.player;
  const px = Math.floor(p.x), py = Math.floor(p.y);

  for (const n of G.npcs) {
    if (n.dead || n.hostile || n.map !== p.map) continue;
    if (Math.hypot(n.x - p.x, n.y - p.y) < 1.5) {
      acts.push({ label: 'Поговорить с ' + n.name + ' (' + n.roleLabel() + ')', act: () => dlgOpen(n) });
      break;
    }
  }

  if (p.map === 'city') {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = px + dx, y = py + dy;
      if (!G.city.inb(x, y)) continue;
      if (G.city.t(x, y) !== T.DOOR) continue;
      const b = G.city.buildingAt(x, y);
      if (b) acts.push({ label: 'Войти: ' + b.name, act: () => enterBuilding(b) });
    }
    const tag = G.missions.find(m => m.type === 'tag' && m.state === 'offered');
    if (tag && p.inv.some(i => i.key === 'spray') &&
        Math.hypot(p.x - tag.target.x, p.y - tag.target.y) < 5) {
      acts.push({ label: 'Пометить стену корпорации (спрей)', act: () => doTag(tag) });
    }
  } else {
    const inter = interiorOf(G.city, p.map);
    const b = buildingOfKey(G.city, p.map);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = px + dx, y = py + dy;
      if (x < 0 || y < 0 || x >= inter.w || y >= inter.h) continue;
      const v = inter.t(x, y);
      if (v === IT.DOOR_EXIT) acts.push({ label: 'Выйти на улицу', act: exitBuilding });
      else if (v === IT.STAIRS_UP) acts.push({ label: 'Подняться на этаж выше', act: () => changeFloor(1) });
      else if (v === IT.STAIRS_DOWN) acts.push({ label: 'Спуститься на этаж ниже', act: () => changeFloor(-1) });
      else if (v === IT.TERMINAL) acts.push({ label: 'Взломать терминал', act: () => hackTerminal(p.map, x, y) });
      else if (v === IT.CLINCHAIR && b.type === 'clinic') {
        const doc = G.npcs.find(n => n.role === 'ripperdoc' && n.map === p.map && !n.dead);
        if (doc) acts.push({ label: 'Установить имплант', act: () => { dlgClose(); UI.openImplants(doc); } });
      }
    }
  }
  return acts;
}

function updateNPCs(dt) {
  const hour = G.hour;
  const p = G.player;
  for (const n of G.npcs) {
    if (n.dead || n.hostile) continue;
    const tgt = npcScheduleTarget(n, hour);
    if (n.map !== tgt.key) {
      const sameMap = n.map === p.map;
      const dist = sameMap ? Math.hypot(n.x - p.x, n.y - p.y) : 1e9;
      if (!sameMap || dist > 24) { n.map = tgt.key; n.x = tgt.x; n.y = tgt.y; }
      continue;
    }
    if (n.map === p.map && Math.hypot(n.x - p.x, n.y - p.y) > 28) {
      n.x = tgt.x; n.y = tgt.y;
      continue;
    }
    const dx = tgt.x - n.x, dy = tgt.y - n.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.4) {
      n.phase = 0;
      if (Math.random() < dt * 0.3) {
        const sx = [-1, 0, 1][Math.floor(Math.random() * 3)];
        const sy = [-1, 0, 1][Math.floor(Math.random() * 3)];
        if (mapWalkable(n.map, Math.floor(n.x + sx), Math.floor(n.y + sy))) {
          n.x += sx * 0.5; n.y += sy * 0.5;
          n.phase += dt;
        }
      }
      continue;
    }
    const sp = NPC_SPEED * dt;
    const sx = Math.sign(dx), sy = Math.sign(dy);
    let moved = false;
    if (Math.abs(dx) > 0.15 && mapWalkable(n.map, Math.floor(n.x + sx * sp * 2), Math.floor(n.y))) {
      n.x += sx * sp; moved = true;
      n.dir = sx > 0 ? 3 : 2;
    } else if (Math.abs(dy) > 0.15 && mapWalkable(n.map, Math.floor(n.x), Math.floor(n.y + sy * sp * 2))) {
      n.y += sy * sp; moved = true;
      n.dir = sy > 0 ? 0 : 1;
    }
    n.phase = moved ? n.phase + dt : Math.max(0, n.phase - dt);
  }
}

function updatePlayer(dt) {
  const p = G.player;
  if (p.dead) return;
  let mx = 0, my = 0;
  if (keys.KeyW || keys.ArrowUp) my -= 1;
  if (keys.KeyS || keys.ArrowDown) my += 1;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (mx === 0 && my === 0) { p.phase = Math.max(0, p.phase - dt); return; }

  const speed = 4.2 * (playerImplant('reflex') ? 1.25 : 1) * dt;
  const len = Math.hypot(mx, my);
  mx /= len; my /= len;

  if (mx !== 0) {
    const nx = p.x + mx * speed;
    if (mapWalkable(p.map, Math.floor(nx + Math.sign(mx) * 0.3), Math.floor(p.y - 0.3)) &&
        mapWalkable(p.map, Math.floor(nx + Math.sign(mx) * 0.3), Math.floor(p.y + 0.3))) {
      p.x = nx;
    }
    p.dir = mx > 0 ? 3 : 2;
  }
  if (my !== 0) {
    const ny = p.y + my * speed;
    if (mapWalkable(p.map, Math.floor(p.x - 0.3), Math.floor(ny + Math.sign(my) * 0.3)) &&
        mapWalkable(p.map, Math.floor(p.x + 0.3), Math.floor(ny + Math.sign(my) * 0.3))) {
      p.y = ny;
    }
    p.dir = my > 0 ? 0 : 1;
  }
  p.phase += dt;

  for (const pk of G.pickups) {
    if (pk.taken || pk.map !== p.map) continue;
    if (Math.hypot(pk.x - p.x, pk.y - p.y) < 0.6) {
      pk.taken = true;
      if (pk.kind === 'credits') {
        p.credits += pk.amount;
        UI.log('Подобрано ' + pk.amount + ' ₡.', 'good');
      } else if (pk.kind === 'chip') {
        addItem(makeChip(pk.corp, pk.corpName, pk.value));
        p.inv[p.inv.length - 1].chipId = pk.chipId;
        UI.log('Подобран датачип!', 'good');
      } else if (pk.kind === 'medkit') {
        addItem({ key: 'medkit' });
        UI.log('Подобрана аптечка.', 'good');
      }
      UI.hud();
    }
  }
}

function updateTime(dt) {
  G.hour = (G.hour + dt / G.secPerHour) % 24;
  G.wantedClock = (G.wantedClock || 0) + dt / G.secPerHour;
  if (G.wantedClock >= 2) {
    G.wantedClock = 0;
    if (G.wanted > 0) { G.wanted--; UI.hud(); }
  }
}

function saveGame() {
  if (!G.player) return;
  const p = G.player;
  const data = {
    seed: G.seed,
    hour: G.hour,
    wanted: G.wanted,
    player: {
      x: p.x, y: p.y, map: p.map, hp: p.hp, credits: p.credits, ammo: p.ammo,
      side: p.side, rep: p.rep, weapons: p.weapons, wi: p.wi, inv: p.inv, implants: p.implants
    },
    missions: G.missions.map(m => ({ id: m.id, state: m.state })),
    npcs: G.npcs.filter(n => n.dead || n.compromised).map(n => ({ id: n.id, dead: n.dead, compromised: n.compromised })),
    taken: G.pickups.filter(pk => pk.taken).map(pk => pk.id)
  };
  try {
    localStorage.setItem('neoncity_save', JSON.stringify(data));
    UI.log('Игра сохранена.', 'good');
  } catch (e) {
    UI.log('Сохранение не удалось.', 'bad');
  }
}

function loadGame() {
  let data;
  try {
    data = JSON.parse(localStorage.getItem('neoncity_save'));
  } catch (e) { data = null; }
  if (!data) return UI.log('Сохранений нет.', 'bad');
  G.seed = data.seed;
  G.hour = data.hour;
  G.wanted = data.wanted || 0;
  G.city = generateCity(G.seed);
  G.npcs = generateNPCs(G.city, G.seed);
  G.tracers = [];
  G.pickups = [];
  G.glowSpots = [];
  rebuildDecor();
  startGame(data.player.side, true);
  const p = G.player;
  Object.assign(p, data.player);
  for (const s of data.missions || []) {
    const m = G.missions.find(q => q.id === s.id);
    if (m) m.state = s.state;
  }
  for (const s of data.npcs || []) {
    const n = G.npcs.find(q => q.id === s.id);
    if (n) { n.dead = s.dead; n.compromised = s.compromised; }
  }
  for (const id of data.taken || []) {
    const pk = G.pickups.find(q => q.id === id);
    if (pk) pk.taken = true;
  }
  UI.log('Игра загружена.', 'good');
  UI.hud();
  UI.weapons();
}

function rebuildDecor() {
  for (const b of G.city.buildings) {
    if (b.type === 'corp_hq') {
      b.roofProps.push({ x: b.x + (b.w >> 1), y: b.y + (b.h >> 1), kind: 'roof_heli' });
    }
    const prng = new RNG('roof:' + b.id);
    for (let i = 0; i < Math.floor(b.w * b.h / 18); i++) {
      const x = b.x + prng.int(0, b.w - 1);
      const y = b.y + prng.int(0, b.h - 1);
      if (x === b.door.x && y === b.door.y) continue;
      if (b.roofProps.some(q => Math.abs(q.x - x) < 3 && Math.abs(q.y - y) < 3)) continue;
      b.roofProps.push({ x: x, y: y, kind: prng.chance(0.5) ? 'prop_ac' : 'prop_vent' });
    }
    if (b.type === 'corp_hq' || b.type === 'club' || b.type === 'bar' || b.type === 'clinic') {
      const corp = b.corp ? G.city.corps.find(c => c.id === b.corp) : null;
      G.glowSpots.push({ x: b.door.x + 0.5, y: b.door.y + 0.5, c: hexGlow(corp ? corp.color : '#ff2bd6') });
    }
  }
}

function startGame(side, silent) {
  G.player = makePlayer(side);
  if (!silent) {
    genMissions();
  } else {
    genMissions();
  }
  G.started = true;
  document.getElementById('intro').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  UI.hud();
  UI.weapons();
  if (!silent) {
    UI.log(side === 'punk' ? 'Город принял тебя, уличный воин. Ищи фиксерa.' :
      side === 'corp' ? 'Корпорация приветствует новый актив. Куратор ждёт в штабе.' :
      'Свободный агент. Город не прощает ошибок.');
    UI.log('Подсказка: ищи людей с подсказкой [E] и заходи в здания через двери.');
  }
}

function setupIntro() {
  document.getElementById('intro-story').textContent =
    '2049. NEON CITY живёт по своим законам: мегакорпорации скупают этажи и людей, панки держат окраины, ' +
    'а риппер-доки за пару кредитов сделают из тебя машину. У каждого жителя — имя, работа и характер. ' +
    'У многих — слабости. Корпоративный шпионаж начинается с одного разговора…';
  const box = document.getElementById('intro-choices');
  const choices = [
    { cls: 'c-punk', name: 'ПАНК', desc: 'Нож, баллон краски, связь с фиксером. Корпораты тебя ненавидят. ₡250', side: 'punk' },
    { cls: 'c-corp', name: 'КОРПОРАТ', desc: 'Пистолет, 30 ячеек, связь с куратором. Панки тебя ненавидят. ₡1000', side: 'corp' },
    { cls: 'c-free', name: 'СВОБОДНЫЙ АГЕНТ', desc: 'Пистолет и ₡500. Никаких обязательств — играй на обе стороны.', side: 'free' }
  ];
  for (const c of choices) {
    const d = document.createElement('div');
    d.className = 'choice ' + c.cls;
    d.innerHTML = '<b>' + c.name + '</b><span>' + c.desc + '</span>';
    d.onclick = () => startGame(c.side);
    box.appendChild(d);
  }
}

function bindInput() {
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (!G.started) return;
    if (e.code === 'KeyE') {
      if (DLG.active) {
        const opts = document.querySelectorAll('.dlg-opt');
        for (const o of opts) if (!o.className.includes('dim')) { o.click(); break; }
        return;
      }
      const acts = getActions();
      if (acts.length) { UI.closePanels(); acts[0].act(); }
    } else if (e.code === 'KeyI') {
      if (DLG.active) return;
      UI.closePanels();
      UI.inventory();
    } else if (e.code === 'Tab') {
      e.preventDefault();
      if (DLG.active) return;
      UI.closePanels();
      UI.actionMenu(getActions());
    } else if (e.code === 'KeyH') {
      const h = document.getElementById('help');
      if (h.classList.contains('hidden')) { UI.closePanels(); h.classList.remove('hidden'); }
      else UI.closePanels();
    } else if (e.code === 'Escape') {
      if (DLG.active) dlgClose(); else UI.closePanels();
    } else if (e.code === 'F5') {
      e.preventDefault();
      saveGame();
    } else if (e.code === 'F9') {
      e.preventDefault();
      loadGame();
    } else if (e.code.startsWith('Digit')) {
      const i = +e.code.slice(5) - 1;
      if (G.player && i < G.player.weapons.length) {
        G.player.wi = i;
        UI.weapons();
      }
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  const canvas = document.getElementById('game');
  canvas.addEventListener('mousedown', (e) => {
    if (!G.started || UI.anyPanelOpen()) return;
    const r = canvas.getBoundingClientRect();
    const wx = (e.clientX - r.left - canvas.width / 2) / cam.zoom + cam.x;
    const wy = (e.clientY - r.top - canvas.height / 2) / cam.zoom + cam.y;
    playerAttackWorld(wx / TILE, wy / TILE);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    cam.zoom = Math.max(cam.min, Math.min(cam.max, cam.zoom * (e.deltaY < 0 ? 1.12 : 0.89)));
  }, { passive: false });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
}

function resizeCanvas() {
  const canvas = document.getElementById('game');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);

function loop(t) {
  const dt = Math.min(0.05, (t - lastTime) / 1000 || 0.016);
  lastTime = t;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  if (G.started && G.player && !UI.anyPanelOpen()) {
    updatePlayer(dt);
    updateNPCs(dt);
    updateCombat(dt);
    updateTime(dt);
    checkMissions();

    const acts = getActions();
    UI.prompt(acts.length ? '[E] ' + acts[0].label : null);

    const p = G.player;
    cam.x += (p.x * TILE + 16 - cam.x) * Math.min(1, dt * 8);
    cam.y += (p.y * TILE + 16 - cam.y) * Math.min(1, dt * 8);
  } else if (G.started && G.player) {
    UI.prompt(null);
  }

  if (G.city) {
    render(ctx, canvas.width, canvas.height);
    if (G.started && G.player) {
      G.mmTimer = (G.mmTimer || 0) + dt;
      if (G.mmTimer > 0.25) {
        G.mmTimer = 0;
        UI.minimapDraw();
        UI.hud();
      }
    }
  }
  requestAnimationFrame(loop);
}

function main() {
  resizeCanvas();
  UI.init();
  G.atlas = buildAtlas();
  initWorld();
  UI.minimapPrerender();
  setupIntro();
  bindInput();
  requestAnimationFrame(loop);
}

window.addEventListener('DOMContentLoaded', main);
