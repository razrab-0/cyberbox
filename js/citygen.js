'use strict';

const T = {
  ROAD: 0, SIDEWALK: 1, GRASS: 2, WATER: 3, ROOF: 4, DOOR: 5, CROSS: 6, PLAZA: 7
};

const WALK_CITY = new Set([T.ROAD, T.SIDEWALK, T.GRASS, T.CROSS, T.PLAZA, T.DOOR]);

const BTYPES = ['corp_hq', 'office', 'factory', 'apartment', 'squat', 'club', 'bar', 'shop', 'clinic', 'warehouse'];

const CORP_FLOORS = { corp_hq: [8, 12], office: [4, 8], factory: [1, 2], apartment: [4, 9], squat: [1, 2], club: [1, 2], bar: [1, 1], shop: [1, 1], clinic: [1, 2], warehouse: [1, 1] };

class Building {
  constructor(id, x, y, w, h, type, district) {
    this.id = id;
    this.x = x; this.y = y;
    this.w = w; this.h = h;
    this.type = type;
    this.district = district;
    this.floors = 1;
    this.name = '';
    this.corp = null;
    this.door = { x: x, y: y };
    this.entry = { x: x, y: y };
    this.variant = 0;
    this.interiors = [];
    this.roofProps = [];
  }
  intKey(f) { return 'b' + this.id + 'f' + f; }
}

class City {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.tiles = new Uint8Array(w * h);
    this.buildings = [];
    this.corps = [];
    this.trees = new Set();
    this.clinics = [];
    this.bars = [];
    this.shops = [];
    this.squats = [];
    this.hq = null;
  }
  t(x, y) { return this.tiles[y * this.w + x]; }
  set(x, y, v) { this.tiles[y * this.w + x] = v; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  walkable(x, y) {
    if (!this.inb(x, y)) return false;
    if (this.trees.has(y * this.w + x)) return false;
    return WALK_CITY.has(this.tiles[y * this.w + x]);
  }
  buildingAt(x, y) {
    for (const b of this.buildings) {
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b;
    }
    return null;
  }
  buildingById(id) { return this.buildings.find(b => b.id === id) || null; }
}

function genCorps(rng) {
  const used = new Set();
  const corps = [];
  for (let i = 0; i < 4; i++) {
    let name = genCorpName(rng);
    let guard = 0;
    while (used.has(name) && guard++ < 20) name = genCorpName(rng);
    used.add(name);
    corps.push({ id: 'c' + i, name: name, color: CORP_COLORS[i % CORP_COLORS.length], hq: null });
  }
  return corps;
}

function districtOf(W, H, bx, by, bw, bh) {
  const cx = bx + bw / 2, cy = by + bh / 2;
  const dx = Math.abs(cx - W / 2) / (W / 2);
  const dy = Math.abs(cy - H / 2) / (H / 2);
  const d = Math.max(dx, dy);
  if (cx > W * 0.74) return 'industrial';
  if (d < 0.3) return 'downtown';
  if (d > 0.72) return 'slums';
  return 'residential';
}

function pickType(rng, district, area) {
  const roll = rng.next();
  if (district === 'downtown') {
    if (area >= 220 && roll < 0.25) return 'corp_hq';
    if (roll < 0.55) return 'office';
    if (roll < 0.7) return 'shop';
    if (roll < 0.8) return 'club';
    if (roll < 0.9) return 'clinic';
    return 'bar';
  }
  if (district === 'residential') {
    if (roll < 0.68) return 'apartment';
    if (roll < 0.8) return 'shop';
    if (roll < 0.9) return 'bar';
    return 'clinic';
  }
  if (district === 'industrial') {
    if (roll < 0.45) return 'factory';
    if (roll < 0.7) return 'warehouse';
    if (roll < 0.82) return 'bar';
    return 'squat';
  }
  if (roll < 0.4) return 'squat';
  if (roll < 0.6) return 'bar';
  if (roll < 0.75) return 'club';
  if (roll < 0.9) return 'shop';
  return 'clinic';
}

function subdivide(rng, bx, by, bw, bh, cb, alleyTile) {
  if (bw >= 12 && bh >= 12) {
    const wx = bx + rng.int(4, bw - 5);
    const wy = by + rng.int(4, bh - 5);
    for (let x = wx; x < bx + bw; x++) cb.alley(x, wy, alleyTile);
    for (let y = by; y < by + bh; y++) cb.alley(wx, y, alleyTile);
    subdivide(rng, bx, by, wx - bx, wy - by, cb, alleyTile);
    subdivide(rng, wx + 1, by, bx + bw - wx - 1, wy - by, cb, alleyTile);
    subdivide(rng, bx, wy + 1, wx - bx, by + bh - wy - 1, cb, alleyTile);
    subdivide(rng, wx + 1, wy + 1, bx + bw - wx - 1, by + bh - wy - 1, cb, alleyTile);
  } else if (bw >= 12) {
    const wx = bx + rng.int(4, bw - 5);
    for (let y = by; y < by + bh; y++) cb.alley(wx, y, alleyTile);
    subdivide(rng, bx, by, wx - bx, bh, cb, alleyTile);
    subdivide(rng, wx + 1, by, bx + bw - wx - 1, bh, cb, alleyTile);
  } else if (bh >= 12) {
    const wy = by + rng.int(4, bh - 5);
    for (let x = bx; x < bx + bw; x++) cb.alley(x, wy, alleyTile);
    subdivide(rng, bx, by, bw, wy - by, cb, alleyTile);
    subdivide(rng, bx, wy + 1, bw, by + bh - wy - 1, cb, alleyTile);
  } else {
    cb.lot(bx, by, bw, bh);
  }
}

function generateCity(seed) {
  const rng = new RNG('city:' + seed);
  const W = 96, H = 96;
  const city = new City(W, H);
  city.corps = genCorps(rng);
  city.tiles.fill(T.GRASS);

  const vStrips = [], hStrips = [];
  function corridors() {
    const strips = [];
    let p = 3;
    while (p + 12 < W) {
      strips.push({ from: p - 1, to: p + 3 });
      p += 14 + rng.int(0, 8);
    }
    return strips;
  }
  vStrips.push(...corridors());
  hStrips.push(...corridors());

  for (const s of vStrips) {
    for (let j = 0; j < H; j++) {
      for (let i = s.from + 1; i <= s.from + 3; i++) if (i >= 0 && i < W) city.set(i, j, T.ROAD);
      if (s.from >= 0) city.set(s.from, j, T.SIDEWALK);
      if (s.from + 4 < W) city.set(s.from + 4, j, T.SIDEWALK);
    }
  }
  for (const s of hStrips) {
    for (let i = 0; i < W; i++) {
      for (let j = s.from + 1; j <= s.from + 3; j++) if (j >= 0 && j < H) city.set(i, j, T.ROAD);
      if (s.from >= 0) city.set(i, s.from, T.SIDEWALK);
      if (s.from + 4 < H) city.set(i, s.from + 4, T.SIDEWALK);
    }
  }

  function blocksFrom(strips, span) {
    const res = [];
    let start = 0;
    for (const s of strips) {
      const end = s.from - 1;
      if (end - start + 1 >= 6) res.push([start, end - start + 1]);
      start = s.to + 1;
    }
    if (span - start >= 6) res.push([start, span - start]);
    return res;
  }
  const xBlocks = blocksFrom(vStrips, W);
  const yBlocks = blocksFrom(hStrips, H);

  let bid = 0;
  for (const [bx, bw] of xBlocks) {
    for (const [by, bh] of yBlocks) {
      const district = districtOf(W, H, bx, by, bw, bh);
      const alleyTile = district === 'downtown' ? T.PLAZA : T.GRASS;
      const lots = [];
      subdivide(rng, bx, by, bw, bh, {
        alley: (x, y, t) => city.set(x, y, t),
        lot: (lx, ly, lw, lh) => lots.push([lx, ly, lw, lh])
      }, alleyTile);

      for (const [lx, ly, lw, lh] of lots) {
        const roll = rng.next();
        if (roll < 0.13 || lw < 6 || lh < 6) {
          const t = district === 'downtown' ? T.PLAZA : T.GRASS;
          for (let x = lx; x < lx + lw; x++) for (let y = ly; y < ly + lh; y++) city.set(x, y, t);
          continue;
        }
        const area = lw * lh;
        const type = pickType(rng, district, area);
        const b = new Building(bid++, lx, ly, lw, lh, type, district);
        b.variant = rng.int(0, 1);
        city.buildings.push(b);
        for (let x = lx; x < lx + lw; x++) for (let y = ly; y < ly + lh; y++) city.set(x, y, T.ROOF);
      }
    }
  }

  const hqCandidates = city.buildings.filter(b => b.type === 'corp_hq');
  if (hqCandidates.length === 0) {
    const offices = city.buildings.filter(b => b.type === 'office' && b.district === 'downtown');
    const pool = offices.length ? offices : city.buildings.filter(b => b.type === 'office');
    if (pool.length) {
      pool.sort((a, b2) => b2.w * b2.h - a.w * a.h);
      pool[0].type = 'corp_hq';
      hqCandidates.push(pool[0]);
    }
  }
  if (hqCandidates.length) {
    hqCandidates.sort((a, b) => b.w * b.h - a.w * a.h);
    const hq = hqCandidates[0];
    city.hq = hq;
    hq.corp = city.corps[0].id;
    city.corps[0].hq = hq.id;
    for (let i = 1; i < hqCandidates.length; i++) {
      hqCandidates[i].type = 'office';
      hqCandidates[i].corp = city.corps[1 + (i % 3)].id;
    }
  }

  for (const b of city.buildings) {
    if (b.type === 'corp_hq') continue;
    if (b.type === 'office' || b.type === 'warehouse') b.corp = city.corps[rng.int(1, 3)].id;
  }

  const hq = city.hq;
  if (hq) {
    for (const b of city.buildings) {
      if (b.type !== 'squat') continue;
      const near = !(b.x > hq.x + hq.w + 2 || b.x + b.w < hq.x - 3 || b.y > hq.y + hq.h + 2 || b.y + b.h < hq.y - 3);
      if (near) {
        b.type = 'bar';
        b.corp = null;
      }
    }
  }

  function count(type) { return city.buildings.filter(b => b.type === type).length; }
  const reserved = new Set();
  function upgradeTo(need, prefer) {
    if (count(need) > 0) return;
    let pool = prefer.map(t => city.buildings.filter(b => b.type === t && !reserved.has(b.id))).reduce((a, x) => a.concat(x), []);
    if (!pool.length) pool = city.buildings.filter(b => !reserved.has(b.id));
    pool.sort((a, b) => a.w * a.h - b.w * b.h);
    if (pool.length) {
      const b = pool[0];
      b.type = need;
      reserved.add(b.id);
      if (need !== 'office' && need !== 'warehouse') b.corp = null;
    }
  }
  upgradeTo('clinic', ['shop', 'office']);
  upgradeTo('bar', ['shop', 'office']);
  if (count('bar') < 2) upgradeTo('bar', ['shop', 'office']);
  upgradeTo('squat', ['bar', 'warehouse']);
  if (count('shop') < 2) upgradeTo('shop', ['bar', 'office']);
  if (count('squat') === 0) upgradeTo('squat', ['bar', 'shop']);

  if (!city.hq) {
    const pool = city.buildings.slice().sort((a, b) => b.w * b.h - a.w * a.h);
    city.hq = pool[0];
    city.hq.type = 'corp_hq';
    city.hq.corp = city.corps[0].id;
    city.corps[0].hq = city.hq.id;
  }

  for (const b of city.buildings) {
    const fl = CORP_FLOORS[b.type];
    b.floors = rng.int(fl[0], fl[1]);
    b.interiors = new Array(b.floors).fill(null);
    b.name = genBuildingName(rng, b.type);
    if (b.type === 'corp_hq') b.name = city.corps.find(c => c.id === b.corp).name + ' Tower';
    else if (b.corp && (b.type === 'office' || b.type === 'warehouse')) b.name = city.corps.find(c => c.id === b.corp).name + ' — ' + b.name;
  }

  for (const b of city.buildings) placeDoor(city, b, rng);

  const treeRng = new RNG('trees:' + seed);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      if (city.t(x, y) !== T.GRASS) continue;
      let nearRoad = false;
      for (let dy = -2; dy <= 2 && !nearRoad; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (city.inb(x + dx, y + dy) && city.t(x + dx, y + dy) === T.ROAD) { nearRoad = true; break; }
      }
      if (!nearRoad && treeRng.chance(0.08)) city.trees.add(y * W + x);
    }
  }

  city.clinics = city.buildings.filter(b => b.type === 'clinic');
  city.bars = city.buildings.filter(b => b.type === 'bar');
  city.shops = city.buildings.filter(b => b.type === 'shop');
  city.squats = city.buildings.filter(b => b.type === 'squat');

  return city;
}

function placeDoor(city, b, rng) {
  const candidates = [];
  for (let x = b.x; x < b.x + b.w; x++) {
    candidates.push([x, b.y + b.h - 1, x, b.y + b.h]);
    candidates.push([x, b.y, x, b.y - 1]);
  }
  for (let y = b.y; y < b.y + b.h; y++) {
    candidates.push([b.x, y, b.x - 1, y]);
    candidates.push([b.x + b.w - 1, y, b.x + b.w, y]);
  }
  const ok = candidates.filter(([, , ox, oy]) => city.inb(ox, oy) && city.walkable(ox, oy));
  let pick;
  if (ok.length) pick = ok[rng.int(0, ok.length - 1)];
  else pick = [b.x, b.y, b.x - 1, b.y];
  const dx = pick[0], dy = pick[1];
  city.set(dx, dy, T.DOOR);
  b.door = { x: dx, y: dy };
  b.entry = { x: pick[2], y: pick[3] };
  if (city.buildingAt(pick[2], pick[3])) {
    for (let d = 1; d < 4; d++) {
      const nx = pick[2] + (dx === b.x ? -d : dx === b.x + b.w - 1 ? d : 0);
      if (!city.buildingAt(nx, pick[3])) { b.entry = { x: nx, y: pick[3] }; break; }
    }
  }
}
