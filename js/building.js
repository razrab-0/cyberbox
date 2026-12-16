'use strict';

const IT = {
  FLOOR: 0, WALL: 1, DOOR_EXIT: 2, STAIRS_UP: 3, STAIRS_DOWN: 4, DESK: 5, CHAIR: 6,
  BED: 7, TERMINAL: 8, MACHINE: 9, CRATE: 10, PLANT: 11, COUNTER: 12, CLINCHAIR: 13,
  TABLE: 14, BARC: 15, SOFA: 16, RUG: 17, SHELF: 18, SERVER: 19, TAG: 20
};

const WALK_INT = new Set([IT.FLOOR, IT.RUG, IT.DOOR_EXIT, IT.STAIRS_UP, IT.STAIRS_DOWN, IT.CHAIR]);

const TILE_OF = {
  fl_office: 'fl_office', fl_home: 'fl_home', fl_ind: 'fl_ind',
  fl_club: 'fl_club', fl_squat: 'fl_squat', fl_clinic: 'fl_clinic'
};

class Interior {
  constructor(b, floorIdx) {
    this.bid = b.id;
    this.floor = floorIdx;
    this.w = b.w;
    this.h = b.h;
    this.tiles = new Uint8Array(b.w * b.h);
    this.spots = { desk: [], bed: [], counter: [], crate: [], bar: [], machine: [], free: [] };
    this.door = { x: 0, y: 0 };
    this.buildingType = b.type;
  }
  t(x, y) { return this.tiles[y * this.w + x]; }
  set(x, y, v) { this.tiles[y * this.w + x] = v; }
  walkable(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return WALK_INT.has(this.t(x, y));
  }
  collectSpots() {
    const s = this.spots;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const v = this.t(x, y);
      if (v === IT.DESK || v === IT.TERMINAL) s.desk.push([x, y]);
      else if (v === IT.BED) s.bed.push([x, y]);
      else if (v === IT.COUNTER || v === IT.BARC) s.counter.push([x, y]);
      else if (v === IT.CRATE) s.crate.push([x, y]);
      else if (v === IT.MACHINE) s.machine.push([x, y]);
      else if (v === IT.FLOOR) s.free.push([x, y]);
    }
    for (const k of ['desk', 'bed', 'counter', 'crate', 'machine', 'free']) {
      if (s[k].length === 0) s[k] = s.free.slice();
    }
  }
}

function interiorOf(city, key) {
  const m = /^b(\d+)f(\d+)$/.exec(key);
  if (!m) return null;
  const b = city.buildingById(+m[1]);
  if (!b) return null;
  const f = +m[2];
  if (f < 0 || f >= b.floors) return null;
  if (!b.interiors[f]) b.interiors[f] = generateFloor(city, b, f);
  return b.interiors[f];
}

function buildingOfKey(city, key) {
  const m = /^b(\d+)f(\d+)$/.exec(key);
  return m ? city.buildingById(+m[1]) : null;
}

function floorOfKey(key) {
  const m = /^b(\d+)f(\d+)$/.exec(key);
  return m ? +m[2] : -1;
}

function generateFloor(city, b, floorIdx) {
  const rng = new RNG('floor:' + b.id + ':' + floorIdx);
  const m = new Interior(b, floorIdx);
  m.tiles.fill(IT.FLOOR);
  for (let x = 0; x < m.w; x++) { m.set(x, 0, IT.WALL); m.set(x, m.h - 1, IT.WALL); }
  for (let y = 0; y < m.h; y++) { m.set(0, y, IT.WALL); m.set(m.w - 1, y, IT.WALL); }
  const dx = b.door.x - b.x, dy = b.door.y - b.y;
  m.set(dx, dy, IT.DOOR_EXIT);
  m.door = { x: dx, y: dy };

  const put = (x, y, t) => {
    if (x > 0 && y > 0 && x < m.w - 1 && y < m.h - 1 && m.t(x, y) === IT.FLOOR) m.set(x, y, t);
  };
  const midY = Math.floor(m.h / 2);
  const type = b.type;

  if (floorIdx === 0) {
    if (type === 'corp_hq') {
      put(dx, dy < midY ? dy + 2 : dy - 2, IT.COUNTER);
      put(dx < m.w / 2 ? m.w - 2 : 1, 1, IT.PLANT);
      put(dx < m.w / 2 ? m.w - 4 : 3, 1, IT.PLANT);
      for (let y = 3; y < m.h - 2; y += 3) {
        for (let x = 2; x < m.w - 2; x += 3) {
          if (y === midY || y === midY - 1) continue;
          put(x, y, IT.DESK);
          if (rng.chance(0.4)) put(x, y, IT.TERMINAL);
          put(x, y + 1, IT.CHAIR);
        }
      }
      for (let x = m.w - 4; x < m.w - 1; x++) for (let y = 1; y < 4; y++) put(x, y, IT.SERVER);
      put(dx < m.w / 2 ? m.w - 3 : 2, m.h - 2, IT.SOFA);
    } else if (type === 'office') {
      for (let y = 3; y < m.h - 2; y += 3) {
        for (let x = 2; x < m.w - 2; x += 3) {
          if (y === midY || y === midY - 1) continue;
          put(x, y, IT.DESK);
          if (rng.chance(0.3)) put(x, y, IT.TERMINAL);
          put(x, y + 1, IT.CHAIR);
        }
      }
    } else if (type === 'factory') {
      for (let y = 2; y < m.h - 2; y += 3) {
        for (let x = 2; x < m.w - 3; x += 4) {
          if (y === midY || y === midY - 1) continue;
          put(x, y, IT.MACHINE);
          put(x + 1, y, IT.MACHINE);
        }
      }
      put(1, 1, IT.TERMINAL);
      put(m.w - 2, m.h - 2, IT.CRATE);
      put(m.w - 3, m.h - 2, IT.CRATE);
    } else if (type === 'apartment') {
      const uw = 5;
      for (let ux = 1; ux + uw <= m.w - 1; ux += uw) {
        put(ux + 1, 1, IT.BED);
        put(ux + 3, 1, IT.TABLE);
        put(ux + uw - 1, 1, IT.PLANT);
        put(ux + 1, midY - 2, IT.SOFA);
        put(ux + 3, midY - 2, IT.TERMINAL);
      }
      for (let y = midY + 1; y < m.h - 1; y += 3) for (let x = 2; x < m.w - 2; x += 4) put(x, y, IT.CRATE);
    } else if (type === 'squat') {
      for (let i = 0; i < Math.floor(m.w * m.h / 14); i++) {
        put(rng.int(1, m.w - 2), rng.int(1, m.h - 2), rng.pick([IT.CRATE, IT.SOFA, IT.RUG, IT.TABLE]));
      }
      for (let x = 1; x < m.w - 1; x++) if (m.t(x, 0) === IT.WALL && rng.chance(0.25)) m.set(x, 0, IT.TAG);
    } else if (type === 'club') {
      for (let y = midY - 3; y <= midY + 3; y += 2) for (let x = 3; x < m.w - 3; x += 2) put(x, y, IT.RUG);
      for (let x = 2; x < m.w - 4; x++) put(x, 1, IT.BARC);
      put(m.w - 2, m.h - 2, IT.SOFA);
      put(m.w - 3, m.h - 2, IT.TABLE);
    } else if (type === 'bar') {
      for (let x = 2; x < m.w - 4; x++) put(x, 1, IT.BARC);
      for (let i = 0; i < 4; i++) {
        const tx = rng.int(2, m.w - 3), ty = rng.int(midY, m.h - 3);
        put(tx, ty, IT.TABLE);
        put(tx + 1, ty, IT.CHAIR);
        put(tx, ty + 1, IT.CHAIR);
      }
    } else if (type === 'shop') {
      for (let y = 3; y <= midY + 1; y += 3) for (let x = 2; x < m.w - 2; x += 2) put(x, y, IT.SHELF);
      put(dx, dy < midY ? dy + 2 : dy - 2, IT.COUNTER);
    } else if (type === 'clinic') {
      put(2, 2, IT.COUNTER);
      put(3, 2, IT.COUNTER);
      put(2, 4, IT.CLINCHAIR);
      put(6, 4, IT.CLINCHAIR);
      put(m.w - 3, m.h - 3, IT.BED);
      put(m.w - 2, 1, IT.PLANT);
      put(1, m.h - 2, IT.SHELF);
    } else {
      for (let y = 3; y < m.h - 2; y += 4) for (let x = 3; x < m.w - 3; x += 5) put(x, y, IT.CRATE);
    }
  } else {
    if (type === 'apartment') {
      const uw = 5;
      for (let ux = 1; ux + uw <= m.w - 1; ux += uw) {
        put(ux + 1, 1, IT.BED);
        put(ux + 3, 1, IT.TABLE);
        put(ux + 1, m.h - 3, IT.SOFA);
        if (rng.chance(0.5)) put(ux + 3, m.h - 3, IT.PLANT);
      }
    } else if (type === 'corp_hq' || type === 'office') {
      for (let y = 3; y < m.h - 2; y += 3) {
        for (let x = 2; x < m.w - 2; x += 3) {
          if (y === midY || y === midY - 1) continue;
          put(x, y, IT.DESK);
          if (rng.chance(0.35)) put(x, y, IT.TERMINAL);
          put(x, y + 1, IT.CHAIR);
        }
      }
      if (type === 'corp_hq') {
        for (let x = m.w - 4; x < m.w - 1; x++) for (let y = 1; y < 4; y++) put(x, y, IT.SERVER);
      }
      if (type === 'corp_hq' && floorIdx === b.floors - 1) {
        for (let x = 2; x < m.w - 2; x++) for (let y = 3; y < m.h - 3; y++) m.set(x, y, IT.FLOOR);
        put(4, 3, IT.DESK);
        put(4, 3, IT.TERMINAL);
        put(6, 3, IT.CHAIR);
        put(3, 6, IT.SOFA);
        put(8, 6, IT.PLANT);
        put(2, 8, IT.TABLE);
      }
    } else if (type === 'factory') {
      for (let y = 2; y < m.h - 2; y += 3) {
        for (let x = 2; x < m.w - 3; x += 4) {
          if (y === midY || y === midY - 1) continue;
          put(x, y, IT.MACHINE);
        }
      }
    } else if (type === 'squat' || type === 'club') {
      for (let i = 0; i < Math.floor(m.w * m.h / 12); i++) {
        put(rng.int(1, m.w - 2), rng.int(1, m.h - 2), rng.pick([IT.CRATE, IT.SOFA, IT.RUG, IT.TABLE, IT.TERMINAL]));
      }
      for (let x = 1; x < m.w - 1; x++) if (m.t(x, 0) === IT.WALL && rng.chance(0.2)) m.set(x, 0, IT.TAG);
    } else if (type === 'clinic') {
      put(2, 2, IT.COUNTER);
      put(5, 2, IT.CLINCHAIR);
      put(m.w - 3, m.h - 3, IT.BED);
    } else {
      for (let y = 3; y < m.h - 2; y += 4) for (let x = 3; x < m.w - 3; x += 5) put(x, y, IT.CRATE);
    }
  }

  if (floorIdx < b.floors - 1) {
    placeStairs(m, rng, IT.STAIRS_UP);
  }
  if (floorIdx > 0) {
    placeStairs(m, rng, IT.STAIRS_DOWN);
  }

  m.collectSpots();
  return m;
}

function placeStairs(m, rng, kind) {
  for (let tries = 0; tries < 80; tries++) {
    const x = rng.int(1, m.w - 2);
    const y = rng.int(1, m.h - 2);
    if (m.t(x, y) !== IT.FLOOR) continue;
    if (Math.abs(x - m.door.x) + Math.abs(y - m.door.y) < 2) continue;
    m.set(x, y, kind);
    return;
  }
}
