'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');

const sandbox = { console, Math, Date, JSON, Uint8Array, Set, Map, RegExp, parseInt, isNaN, isFinite, Number, String, Array, Object, Error };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const files = ['rng.js', 'citygen.js', 'building.js', 'items.js', 'npcgen.js'];
for (const f of files) {
  const code = fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');
  vm.runInContext(code, sandbox, { filename: f });
}

vm.runInContext(`
  function runTest(seed) {
    const city = generateCity(seed);
    const problems = [];

    if (!city.hq) problems.push('нет штаб-квартиры');
    if (city.clinics.length < 1) problems.push('нет клиник');
    if (city.bars.length < 1) problems.push('нет баров');
    if (city.squats.length < 1) problems.push('нет сквотов');
    if (city.shops.length < 1) problems.push('нет магазинов');
    if (city.buildings.length < 8) problems.push('слишком мало зданий');

    for (const b of city.buildings) {
      if (b.floors < 1) problems.push('здание ' + b.id + ' без этажей');
      if (!b.name) problems.push('здание ' + b.id + ' без имени');
      let doorOk = false;
      for (let dy = -1; dy <= 1 && !doorOk; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (city.walkable(b.door.x + dx, b.door.y + dy)) { doorOk = true; break; }
      }
      if (!doorOk) problems.push('здание ' + b.id + ' без доступа к двери');
      for (let f = 0; f < b.floors; f++) {
        const inter = interiorOf(city, b.intKey(f));
        if (!inter) { problems.push('нет интерьера ' + b.intKey(f)); break; }
        if (inter.t(inter.door.x, inter.door.y) !== IT.DOOR_EXIT) problems.push('нет выхода в ' + b.intKey(f));
        if (f < b.floors - 1 && !inter.tiles.includes(IT.STAIRS_UP)) problems.push('нет лестницы вверх в ' + b.intKey(f));
        if (f > 0 && !inter.tiles.includes(IT.STAIRS_DOWN)) problems.push('нет лестницы вниз в ' + b.intKey(f));
      }
    }

    const hq = city.hq;
    if (hq) {
      for (const b of city.buildings) {
        if (b.type !== 'squat') continue;
        const near = !(b.x > hq.x + hq.w + 2 || b.x + b.w < hq.x - 3 || b.y > hq.y + hq.h + 2 || b.y + b.h < hq.y - 3);
        if (near) problems.push('сквот ' + b.id + ' соседствует со штабом ' + hq.id);
      }
    }

    const npcs = generateNPCs(city, seed);
    if (npcs.length < 40) problems.push('слишком мало НПС: ' + npcs.length);
    const roles = new Set(npcs.map(n => n.role));
    for (const need of ['corp_worker', 'punk', 'shopkeeper', 'ripperdoc', 'bartender']) {
      if (!roles.has(need)) problems.push('нет роли ' + need);
    }
    for (const n of npcs) {
      if (!n.name) problems.push('НПС без имени');
      if (!n.traits || n.traits.length !== 2) problems.push('НПС без характера');
      const locOk = (loc) => loc === null || loc.key === 'city' || !!interiorOf(city, loc.key);
      if (!locOk(n.home) || !locOk(n.work)) problems.push('НПС ' + n.id + ' с битой локацией');
      const t = npcScheduleTarget(n, 12);
      if (t.key !== 'city' && !interiorOf(city, t.key)) problems.push('НПС ' + n.id + ' битое расписание');
      const t2 = npcScheduleTarget(n, 21);
      if (t2.key !== 'city' && !interiorOf(city, t2.key)) problems.push('НПС ' + n.id + ' битое расписание 2');
    }

    let walkable = 0;
    for (let y = 0; y < city.h; y++) for (let x = 0; x < city.w; x++) if (city.walkable(x, y)) walkable++;
    if (walkable < city.w * city.h * 0.3) problems.push('город почти непроходим');

    return { problems, counts: {
      buildings: city.buildings.length, npcs: npcs.length,
      hq: !!city.hq, clinics: city.clinics.length, bars: city.bars.length,
      squats: city.squats.length, shops: city.shops.length
    }, roles: Array.from(roles) };
  }

  let allOk = true;
  for (const seed of ['test1', 'test2', 'test3', 12345, 999999]) {
    const r = runTest(String(seed));
    if (r.problems.length) {
      allOk = false;
      console.log('SEED ' + seed + ': FAIL');
      for (const p of [...new Set(r.problems)].slice(0, 10)) console.log('  - ' + p);
    } else {
      console.log('SEED ' + seed + ': OK ' + JSON.stringify(r.counts));
    }
  }
  if (!allOk) throw new Error('headless test failed');
`, sandbox, { filename: 'test.js' });

console.log('HEADLESS TEST PASSED');
