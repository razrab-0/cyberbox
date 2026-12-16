'use strict';

const TRAITS = ['жадный', 'преданный', 'нервный', 'дерзкий', 'болтливый', 'мрачный', 'хитрый', 'добрый', 'трусливый', 'честный'];

const ROLES = {
  resident: 'житель', worker: 'рабочий', corp_worker: 'сотрудник', security: 'охрана',
  punk: 'панк', shopkeeper: 'продавец', ripperdoc: 'рипер-док', bartender: 'бармен',
  fixer: 'фиксер', handler: 'куратор', cop: 'полицейский', boss: 'главарь', captain: 'капитан охраны'
};

const SKIN = ['#e8b48a', '#d9a077', '#b97c50', '#8a5a38', '#f0c9a2'];
const HAIR = ['#1a1a1a', '#3a2a1a', '#c93a6e', '#22e0e0', '#e8e8ee', '#ffd23c', '#7a5cff', '#54382a'];
const JACKETS = ['#2a3a4e', '#4e2a3a', '#2a4e3a', '#3a2a4e', '#5a5a6e', '#7a3a2a', '#22606e', '#6e2250'];
const PANTS = ['#1e2630', '#302226', '#22301e', '#2c2438', '#3c3c46'];

const NPC_SPEED = 2.4;

let NPC_ID = 0;

class NPC {
  constructor() {
    this.id = NPC_ID++;
    this.name = '';
    this.role = 'resident';
    this.corp = null;
    this.traits = [];
    this.home = null;
    this.work = null;
    this.hang = null;
    this.map = 'city';
    this.x = 0; this.y = 0;
    this.dir = 0;
    this.phase = 0;
    this.hp = 100;
    this.maxhp = 100;
    this.credits = 50;
    this.dead = false;
    this.compromised = false;
    this.hostile = false;
    this.cool = 0;
    this.colors = null;
    this.seedTag = '';
    this.missionTag = null;
  }
  label() {
    return this.role === 'punk' || this.role === 'boss' || this.role === 'fixer' ? this.name : this.name;
  }
  roleLabel() { return ROLES[this.role] || this.role; }
}

function spotFrom(interior, kind, used, rng) {
  const list = interior.spots[kind] || interior.spots.free;
  for (const [x, y] of list) {
    const k = interior.bid + ':' + interior.floor + ':' + x + ',' + y;
    if (!used.has(k)) { used.add(k); return { x: x, y: y }; }
  }
  const free = interior.spots.free;
  if (free.length) {
    const p = free[rng.int(0, free.length - 1)];
    return { x: p[0], y: p[1] };
  }
  return { x: 1, y: 1 };
}

function outsideSpot(city, b, rng) {
  for (let i = 0; i < 30; i++) {
    const x = b.entry.x + rng.int(-3, 3);
    const y = b.entry.y + rng.int(-3, 3);
    if (city.walkable(x, y)) return { x: x, y: y };
  }
  return { x: b.entry.x, y: b.entry.y };
}

function generateNPCs(city, seed) {
  NPC_ID = 0;
  const rng = new RNG('npcs:' + seed);
  const npcs = [];
  const used = new Set();

  function mk(role, colors) {
    const n = new NPC();
    n.role = role;
    n.seedTag = 'n' + n.id;
    const r2 = new RNG('who:' + seed + ':' + n.id);
    n.traits = r2.shuffle(TRAITS).slice(0, 2);
    n.name = (role === 'punk' || role === 'boss' || role === 'fixer') ? genNick(r2) : genPersonName(r2);
    n.credits = r2.int(20, 400);
    n.colors = colors || {
      skin: r2.pick(SKIN), hair: r2.pick(HAIR),
      jacket: r2.pick(JACKETS), pants: r2.pick(PANTS)
    };
    return n;
  }

  for (const b of city.buildings) {
    for (let f = 0; f < b.floors; f++) {
      const key = b.intKey(f);
      const inter = interiorOf(city, key);
      if (!inter) continue;

      if (b.type === 'apartment') {
        const count = rng.int(1, 2);
        for (let i = 0; i < count; i++) {
          const n = mk(rng.chance(0.2) ? 'punk' : 'resident');
          const s = spotFrom(inter, 'bed', used, rng);
          n.home = { key: key, x: s.x, y: s.y };
          n.map = key; n.x = s.x; n.y = s.y;
          if (rng.chance(0.55)) {
            const wb = city.buildings[rng.int(0, city.buildings.length - 1)];
            if (wb.type === 'office' || wb.type === 'corp_hq' || wb.type === 'factory' || wb.type === 'shop') {
              const wf = wb.type === 'factory' ? 0 : rng.int(0, wb.floors - 1);
              const wkey = wb.intKey(wf);
              const winter = interiorOf(city, wkey);
              const wkind = wb.type === 'factory' ? 'machine' : 'desk';
              const ws = spotFrom(winter, wkind, used, rng);
              n.work = { key: wkey, x: ws.x, y: ws.y };
              if (wb.type === 'office' || wb.type === 'corp_hq') {
                n.role = 'corp_worker';
                n.corp = wb.corp || (city.hq ? city.hq.corp : null);
              } else if (wb.type === 'shop') {
                n.role = 'shopkeeper';
              } else {
                n.role = 'worker';
              }
            }
          }
          n.hang = streetHang(city, rng);
          npcs.push(n);
        }
      } else if (b.type === 'office' || b.type === 'corp_hq') {
        const perFloor = b.type === 'corp_hq' ? rng.int(3, 5) : rng.int(2, 4);
        const count = f === 0 ? perFloor + 2 : perFloor;
        for (let i = 0; i < count; i++) {
          const n = mk('corp_worker');
          const s = spotFrom(inter, 'desk', used, rng);
          n.work = { key: key, x: s.x, y: s.y };
          n.map = key; n.x = s.x; n.y = s.y;
          n.corp = b.corp || (city.hq ? city.hq.corp : null);
          const hb = city.buildings.filter(x2 => x2.type === 'apartment');
          if (hb.length) {
            const h = hb[rng.int(0, hb.length - 1)];
            const hf = rng.int(0, h.floors - 1);
            const hkey = h.intKey(hf);
            const hinter = interiorOf(city, hkey);
            const hs = spotFrom(hinter, 'bed', used, rng);
            n.home = { key: hkey, x: hs.x, y: hs.y };
          } else {
            n.home = { key: 'city', x: b.entry.x, y: b.entry.y };
          }
          n.hang = streetHang(city, rng);
          npcs.push(n);
        }
        if (f === 0 || (b.type === 'corp_hq' && f === 1)) {
          const n = mk('security');
          n.hp = n.maxhp = 130;
          n.credits = rng.int(100, 300);
          const s = spotFrom(inter, 'free', used, rng);
          n.work = { key: key, x: s.x, y: s.y };
          n.map = key; n.x = s.x; n.y = s.y;
          n.corp = b.corp;
          n.home = null;
          n.hang = null;
          npcs.push(n);
        }
      } else if (b.type === 'factory' || b.type === 'warehouse') {
        const count = rng.int(3, 6);
        for (let i = 0; i < count; i++) {
          const n = mk('worker');
          const s = spotFrom(inter, 'machine', used, rng);
          n.work = { key: key, x: s.x, y: s.y };
          n.map = key; n.x = s.x; n.y = s.y;
          const hb = city.buildings.filter(x2 => x2.type === 'apartment' || x2.type === 'squat');
          if (hb.length) {
            const h = hb[rng.int(0, hb.length - 1)];
            const hkey = h.intKey(rng.int(0, h.floors - 1));
            const hinter = interiorOf(city, hkey);
            const hs = spotFrom(hinter, 'bed', used, rng);
            n.home = { key: hkey, x: hs.x, y: hs.y };
          } else {
            n.home = { key: 'city', x: b.entry.x, y: b.entry.y };
          }
          n.hang = streetHang(city, rng);
          npcs.push(n);
        }
      } else if (b.type === 'squat') {
        const count = rng.int(3, 6);
        for (let i = 0; i < count; i++) {
          const n = mk('punk');
          n.hp = n.maxhp = 70 + rng.int(0, 40);
          const s = spotFrom(inter, 'crate', used, rng);
          n.home = { key: key, x: s.x, y: s.y };
          n.map = key; n.x = s.x; n.y = s.y;
          n.work = null;
          n.hang = streetHang(city, rng);
          npcs.push(n);
        }
      } else if (b.type === 'shop') {
        const n = mk('shopkeeper');
        const s = spotFrom(inter, 'counter', used, rng);
        n.work = { key: key, x: s.x, y: s.y };
        n.map = key; n.x = s.x; n.y = s.y;
        n.home = null;
        n.hang = null;
        n.credits = 500;
        npcs.push(n);
      } else if (b.type === 'clinic') {
        const n = mk('ripperdoc');
        const s = spotFrom(inter, 'counter', used, rng);
        n.work = { key: key, x: s.x, y: s.y };
        n.map = key; n.x = s.x; n.y = s.y;
        n.home = null;
        n.hang = null;
        n.credits = 800;
        npcs.push(n);
      } else if (b.type === 'bar' || b.type === 'club') {
        const n = mk('bartender');
        const s = spotFrom(inter, 'bar', used, rng);
        n.work = { key: key, x: s.x, y: s.y };
        n.map = key; n.x = s.x; n.y = s.y;
        n.home = null;
        n.hang = null;
        npcs.push(n);
      }
    }
  }

  const bossSquat = city.squats.slice().sort((a, b) => b.w * b.h * b.floors - a.w * a.h * a.floors)[0];
  if (bossSquat) {
    const boss = mk('boss');
    boss.name = 'Главарь ' + boss.name;
    boss.hp = boss.maxhp = 160;
    boss.credits = 600;
    const key = bossSquat.intKey(0);
    const inter = interiorOf(city, key);
    const s = spotFrom(inter, 'crate', used, rng);
    boss.home = { key: key, x: s.x, y: s.y };
    boss.map = key; boss.x = s.x; boss.y = s.y;
    boss.hang = null;
    npcs.push(boss);
  }

  const fixerHome = city.bars.length ? city.bars[0] : (city.squats[0] || city.hq);
  if (fixerHome) {
    const fixer = mk('fixer');
    fixer.credits = 2000;
    const key = fixerHome.intKey(0);
    const inter = interiorOf(city, key);
    const s = spotFrom(inter, 'free', used, rng);
    fixer.home = { key: key, x: s.x, y: s.y };
    fixer.map = key; fixer.x = s.x; fixer.y = s.y;
    fixer.hang = null;
    npcs.push(fixer);
  }

  if (city.hq) {
    const handler = mk('handler');
    handler.corp = city.hq.corp;
    handler.credits = 3000;
    const key = city.hq.intKey(0);
    const inter = interiorOf(city, key);
    const s = spotFrom(inter, 'free', used, rng);
    handler.work = { key: key, x: s.x, y: s.y };
    handler.map = key; handler.x = s.x; handler.y = s.y;
    handler.home = null;
    handler.hang = null;
    npcs.push(handler);
  }

  const cap = npcs.find(n => n.role === 'security' && n.corp === (city.hq && city.hq.corp));
  if (cap) {
    cap.role = 'captain';
    cap.name = 'Капитан ' + cap.name;
    cap.hp = cap.maxhp = 160;
  }

  return npcs;
}

function streetHang(city, rng) {
  for (let i = 0; i < 40; i++) {
    const x = rng.int(2, city.w - 3);
    const y = rng.int(2, city.h - 3);
    if (city.t(x, y) === T.SIDEWALK || city.t(x, y) === T.PLAZA) return { key: 'city', x: x, y: y };
  }
  return { key: 'city', x: 5, y: 5 };
}

function npcScheduleTarget(npc, hour) {
  if (npc.role === 'security' || npc.role === 'captain' || npc.role === 'shopkeeper' ||
      npc.role === 'ripperdoc' || npc.role === 'bartender' || npc.role === 'handler') {
    if (npc.work && hour >= 7 && hour < 23) return npc.work;
    return npc.work || npc.home || { key: 'city', x: npc.x, y: npc.y };
  }
  if (hour >= 9 && hour < 18 && npc.work) return npc.work;
  if (hour >= 18 && hour < 24 && npc.hang) return npc.hang;
  if (hour >= 7 && hour < 9 && npc.hang && !npc.work) return npc.hang;
  if (npc.home) return npc.home;
  if (npc.work) return npc.work;
  return { key: 'city', x: npc.x, y: npc.y };
}
