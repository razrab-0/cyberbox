'use strict';

function playerImplant(key) {
  return G.player.implants.includes(key);
}

function addItem(it) {
  G.player.inv.push(it);
  UI.hud();
}

function adjustRep(key, delta) {
  const p = G.player;
  p.rep[key] = (p.rep[key] || 0) + delta;
  UI.hud();
}

function bumpWanted(n) {
  G.wanted = Math.max(0, G.wanted + n);
  UI.hud();
}

function repLabel() {
  const p = G.player;
  if (p.side === 'punk') return 'ПАНКИ +' + (p.rep.punks || 0);
  if (p.side === 'corp') {
    const hq = G.city.hq;
    const cid = hq ? hq.corp : 'c0';
    const c = G.city.corps.find(x => x.id === cid);
    return (c ? c.name : 'КОРП') + ' +' + (p.rep[cid] || 0);
  }
  return 'СВОБОДНЫЙ';
}

function addTracer(x1, y1, x2, y2) {
  G.tracers.push({ x1: x1, y1: y1, x2: x2, y2: y2, t: 0.12 });
}

function playerWeapon() {
  const p = G.player;
  return WEAPONS[p.weapons[p.wi] || 'fists'] || WEAPONS.fists;
}

function playerAttackWorld(tx, ty) {
  const p = G.player;
  const w = playerWeapon();
  if (p.cool > 0) return;
  const px = p.x, py = p.y;
  const range = w.range;
  let target = null, best = 1e9;
  for (const n of G.npcs) {
    if (n.dead || n.map !== p.map) continue;
    const d = Math.hypot(n.x - tx, n.y - ty);
    if (d < 1.1 && d < best) { best = d; target = n; }
  }
  if (!target) return;
  const dist = Math.hypot(target.x - px, target.y - py);
  if (dist > range) { UI.log('Слишком далеко для «' + w.name + '».', 'bad'); return; }
  if (w.melee) {
    p.cool = w.cd;
    const dmg = Math.round((w.dmg[0] + Math.random() * (w.dmg[1] - w.dmg[0])) + (playerImplant('wolverine') ? 8 : 0));
    addTracer(px, py, target.x, target.y);
    if (Math.random() < 0.85) damageNPC(target, dmg);
    else UI.log('Промах.', 'bad');
  } else {
    if (p.ammo <= 0) { UI.log('Нет энергоячеек. Купи в магазине.', 'bad'); return; }
    p.ammo--;
    p.cool = w.cd;
    addTracer(px, py, target.x, target.y);
    if (Math.random() < 0.75) {
      const dmg = Math.round(w.dmg[0] + Math.random() * (w.dmg[1] - w.dmg[0]));
      damageNPC(target, dmg);
    } else {
      UI.log('Промах.', 'bad');
    }
  }
}

function damageNPC(npc, dmg) {
  npc.hp -= dmg;
  npc.hostile = true;
  UI.log(npc.name + ': -' + dmg + ' HP.', 'bad');
  alertSecurity(npc.map, npc.x, npc.y, 10);
  if (npc.hp <= 0) killNPC(npc);
}

function killNPC(npc) {
  npc.dead = true;
  npc.hostile = false;
  G.pickups.push({
    id: 'drop' + npc.id + '_' + Math.floor(Math.random() * 1e6),
    map: npc.map, x: npc.x, y: npc.y,
    kind: 'credits', amount: npc.credits
  });
  if (Math.random() < 0.3) {
    G.pickups.push({ id: 'dropw' + npc.id, map: npc.map, x: npc.x + 0.5, y: npc.y, kind: 'medkit' });
  }
  UI.log(npc.name + ' мёртв.', 'bad');
  if (npc.corp) adjustRep(npc.corp, -10);
  if (npc.role === 'punk' || npc.role === 'boss') adjustRep('punks', -10);
  if (npc.role === 'cop') bumpWanted(2);
  checkMissions();
}

function alertSecurity(mapKey, x, y, radius) {
  for (const n of G.npcs) {
    if (n.dead || n.hostile) continue;
    if (n.map !== mapKey) continue;
    if (n.role !== 'security' && n.role !== 'captain') continue;
    if (Math.hypot(n.x - x, n.y - y) <= radius) {
      n.hostile = true;
    }
  }
}

function npcShootPlayer(npc) {
  const w = WEAPONS.pistol;
  const dmg = Math.round((w.dmg[0] + Math.random() * (w.dmg[1] - w.dmg[0])) * 0.7);
  addTracer(npc.x, npc.y, G.player.x, G.player.y);
  if (Math.random() < 0.6) hurtPlayer(dmg, npc);
  else UI.log(npc.name + ' промахнулся.');
}

function hurtPlayer(dmg, from) {
  const p = G.player;
  const armor = p.implants.reduce((a, k) => a + (IMPLANTS[k].armor || 0), 0);
  const real = Math.max(1, Math.round(dmg - armor * 0.5));
  p.hp -= real;
  UI.log('Ты получил ' + real + ' урона.', 'bad');
  if (p.hp <= 0) playerDie(from);
  UI.hud();
}

function playerDie(from) {
  const p = G.player;
  p.dead = true;
  UI.log('Ты отключился. Кто-то дотащил тебя до клиники…', 'bad');
  setTimeout(() => respawnClinic(), 1200);
}

function respawnClinic() {
  const p = G.player;
  const clinic = G.city.clinics[0] || G.city.hq || G.city.buildings[0];
  p.map = 'city';
  p.x = clinic.entry.x;
  p.y = clinic.entry.y;
  p.hp = p.maxhp;
  p.credits = Math.floor(p.credits * 0.7);
  p.dead = false;
  G.wanted = 0;
  for (const n of G.npcs) n.hostile = false;
  UI.log('Ты в сознании. С тебя взяли 30% кредитов за лечение.', 'good');
  UI.hud();
}

function updateCombat(dt) {
  const p = G.player;
  if (p.cool > 0) p.cool -= dt;

  for (let i = G.tracers.length - 1; i >= 0; i--) {
    G.tracers[i].t -= dt;
    if (G.tracers[i].t <= 0) G.tracers.splice(i, 1);
  }

  if (p.dead) return;

  for (const n of G.npcs) {
    if (n.dead) continue;
    if (n.cool > 0) n.cool -= dt;
    if (!n.hostile || n.map !== p.map) continue;
    const dx = p.x - n.x, dy = p.y - n.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 7) { n.hostile = false; continue; }
    if (dist > 4.5) {
      const sp = NPC_SPEED * 1.1 * dt;
      const nx = n.x + dx / dist * sp;
      const ny = n.y + dy / dist * sp;
      if (mapWalkable(n.map, Math.floor(nx), Math.floor(n.y))) n.x = nx;
      if (mapWalkable(n.map, Math.floor(n.x), Math.floor(ny))) n.y = ny;
    } else if (n.cool <= 0) {
      n.cool = 1.2;
      npcShootPlayer(n);
    }
  }

  if (G.wanted >= 4 && p.map === 'city') {
    G.copTimer = (G.copTimer || 0) - dt;
    if (G.copTimer <= 0) {
      G.copTimer = 12;
      spawnCop();
    }
  }
}

function spawnCop() {
  const p = G.player;
  for (let i = 0; i < 40; i++) {
    const x = p.x + (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 8);
    const y = p.y + (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 8);
    if (!G.city.walkable(Math.floor(x), Math.floor(y))) continue;
    const cop = new NPC();
    cop.role = 'cop';
    cop.name = 'Офицер ' + genPersonName(new RNG('cop' + Math.random()));
    cop.hp = cop.maxhp = 120;
    cop.hostile = true;
    cop.map = 'city';
    cop.x = x; cop.y = y;
    cop.colors = { skin: '#d9a077', hair: '#1a1a1a', jacket: '#22304e', pants: '#1e2630' };
    G.npcs.push(cop);
    UI.log('Полиция прибыла!', 'bad');
    return;
  }
}
