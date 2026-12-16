'use strict';

const cam = { x: 0, y: 0, zoom: 1.6, min: 0.5, max: 3 };

const IT_NAME = {};
IT_NAME[IT.FLOOR] = 'fl_office';
IT_NAME[IT.WALL] = 'iwall';
IT_NAME[IT.TAG] = 'tag';
IT_NAME[IT.DOOR_EXIT] = 'door_exit';
IT_NAME[IT.STAIRS_UP] = 'stairs_up';
IT_NAME[IT.STAIRS_DOWN] = 'stairs_down';
IT_NAME[IT.DESK] = 'desk';
IT_NAME[IT.CHAIR] = 'chair';
IT_NAME[IT.BED] = 'bed';
IT_NAME[IT.TERMINAL] = 'terminal';
IT_NAME[IT.MACHINE] = 'machine';
IT_NAME[IT.CRATE] = 'crate';
IT_NAME[IT.PLANT] = 'plant';
IT_NAME[IT.COUNTER] = 'counter';
IT_NAME[IT.CLINCHAIR] = 'clinchair';
IT_NAME[IT.TABLE] = 'table';
IT_NAME[IT.BARC] = 'barc';
IT_NAME[IT.SOFA] = 'sofa';
IT_NAME[IT.RUG] = 'rug';
IT_NAME[IT.SHELF] = 'shelf';
IT_NAME[IT.SERVER] = 'server';

const PICKUP_COLORS = {
  chip: '#ffd23c', medkit: '#ff3b5c', credits: '#57ff8a', spray: '#ff2bd6'
};

function tileVariant(x, y) {
  return (Math.imul(x + 7, 73856093) ^ Math.imul(y + 3, 19349663)) >>> 0;
}

function drawHuman(ctx, cx, cy, dir, phase, cols) {
  const bob = Math.sin(phase * 10) * 1.2;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 10, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  const legOff = Math.sin(phase * 10) * 2;
  ctx.fillStyle = cols.pants;
  ctx.fillRect(cx - 4, cy + 3 + (legOff > 0 ? legOff : 0), 3, 6);
  ctx.fillRect(cx + 1, cy + 3 + (legOff < 0 ? -legOff : 0), 3, 6);

  ctx.fillStyle = cols.jacket;
  ctx.fillRect(cx - 6, cy - 6 + bob, 12, 10);
  ctx.fillStyle = cols.skin;
  if (dir === 2) {
    ctx.fillRect(cx - 8, cy - 5 + bob, 2, 7);
    ctx.fillRect(cx + 6, cy - 5 + bob, 2, 7);
  } else {
    ctx.fillRect(cx - 8, cy - 5 + bob, 2, 7);
    ctx.fillRect(cx + 6, cy - 5 + bob, 2, 7);
  }

  ctx.fillStyle = cols.skin;
  ctx.fillRect(cx - 4, cy - 13 + bob, 8, 8);
  ctx.fillStyle = cols.hair;
  if (dir === 0) {
    ctx.fillRect(cx - 4, cy - 14 + bob, 8, 4);
  } else {
    ctx.fillRect(cx - 4, cy - 14 + bob, 8, 8);
  }
  if (dir === 0) {
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(cx - 3, cy - 9 + bob, 2, 2);
    ctx.fillRect(cx + 1, cy - 9 + bob, 2, 2);
  }
}

function render(ctx, VW, VH) {
  const p = G.player;
  const city = G.city;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#05060a';
  ctx.fillRect(0, 0, VW, VH);
  if (!p) return;

  cam.x = Math.max(0, Math.min(city.w * TILE, cam.x));
  cam.y = Math.max(0, Math.min(city.h * TILE, cam.y));

  ctx.imageSmoothingEnabled = false;
  const scale = cam.zoom;
  const ox = VW / 2 - cam.x * scale;
  const oy = VH / 2 - cam.y * scale;
  ctx.setTransform(scale, 0, 0, scale, ox, oy);

  const x0 = Math.max(0, Math.floor((cam.x - VW / 2 / scale) / TILE) - 1);
  const y0 = Math.max(0, Math.floor((cam.y - VH / 2 / scale) / TILE) - 1);
  const x1 = Math.min(city.w - 1, Math.ceil((cam.x + VW / 2 / scale) / TILE) + 1);
  const y1 = Math.min(city.h - 1, Math.ceil((cam.y + VH / 2 / scale) / TILE) + 1);

  const A = G.atlas;
  const ac = A.canvas;

  function blit(name, dx, dy) {
    const i = A.idx(name);
    ctx.drawImage(ac, (i % 32) * 32, Math.floor(i / 32) * 32, 32, 32, dx * TILE, dy * TILE, TILE, TILE);
  }

  const inside = p.map !== 'city';

  if (!inside) {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const v = city.t(x, y);
        const vr = tileVariant(x, y);
        if (v === T.ROAD) {
          const l = city.t(x - 1, y) === T.ROAD, r = city.t(x + 1, y) === T.ROAD;
          const u = city.t(x, y - 1) === T.ROAD, d = city.t(x, y + 1) === T.ROAD;
          if (l && r && !(u && d)) blit('road_h', x, y);
          else if (u && d && !(l && r)) blit('road_v', x, y);
          else blit('road', x, y);
        } else if (v === T.SIDEWALK) blit('sidewalk', x, y);
        else if (v === T.PLAZA) blit('plaza', x, y);
        else if (v === T.WATER) blit('water', x, y);
        else if (v === T.ROOF) {
          const b = city.buildingAt(x, y);
          blit(b ? A.roofOf[b.type] : 'roof_concrete', x, y);
          if (b) {
            const prop = b.roofProps.find(q => q.x === x && q.y === y);
            if (prop) blit(prop.kind, x, y);
          }
        } else if (v === T.DOOR) {
          const b = city.buildingAt(x, y);
          blit(A.doorOf[b ? b.variant % 2 : 0], x, y);
        } else {
          blit(A.grassVariants[vr % A.grassVariants.length], x, y);
        }
        if (v === T.GRASS && city.trees.has(y * city.w + x)) blit('tree', x, y);
      }
    }
  } else {
    const inter = interiorOf(city, p.map);
    const b = buildingOfKey(city, p.map);
    const iw = inter.w, ih = inter.h;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x >= iw || y >= ih) { blit('iwall', x, y); continue; }
        const v = inter.t(x, y);
        if (v === IT.FLOOR) blit(A.floorOf[b.type], x, y);
        else blit(IT_NAME[v] || 'iwall', x, y);
      }
    }
  }

  for (const pk of G.pickups) {
    if (pk.map !== p.map || pk.taken) continue;
    if (pk.x < x0 || pk.x > x1 || pk.y < y0 || pk.y > y1) continue;
    const cx = pk.x * TILE + 16, cy = pk.y * TILE + 16;
    ctx.fillStyle = PICKUP_COLORS[pk.kind] || '#fff';
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
  }

  for (const n of G.npcs) {
    if (n.dead || n.map !== p.map) continue;
    if (n.x < x0 || n.x > x1 || n.y < y0 || n.y > y1) continue;
    const cx = n.x * TILE + 16, cy = n.y * TILE + 16;
    drawHuman(ctx, cx, cy, n.dir, n.phase, n.colors);
    if (n.hostile) {
      ctx.fillStyle = '#ff3b5c';
      ctx.fillRect(cx - 2, cy - 20, 4, 4);
    }
  }

  const pcx = p.x * TILE + 16, pcy = p.y * TILE + 16;
  drawHuman(ctx, pcx, pcy, p.dir, p.phase, p.colors);

  ctx.lineWidth = 2;
  for (const tr of G.tracers) {
    ctx.strokeStyle = 'rgba(34,224,224,' + Math.max(0, tr.t / 0.12) + ')';
    ctx.beginPath();
    ctx.moveTo(tr.x1 * TILE + 16, tr.y1 * TILE + 16);
    ctx.lineTo(tr.x2 * TILE + 16, tr.y2 * TILE + 16);
    ctx.stroke();
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const hour = G.hour;
  let dark = 0;
  if (hour >= 20 || hour < 5) dark = 0.42;
  else if (hour >= 18) dark = (hour - 18) / 2 * 0.42;
  else if (hour < 7) dark = (7 - hour) / 2 * 0.42;
  if (dark > 0) {
    ctx.fillStyle = 'rgba(8,10,40,' + dark + ')';
    ctx.fillRect(0, 0, VW, VH);
    ctx.globalCompositeOperation = 'lighter';
    for (const g of G.glowSpots) {
      const sx = g.x * TILE * scale + ox;
      const sy = g.y * TILE * scale + oy;
      if (sx < -100 || sy < -100 || sx > VW + 100 || sy > VH + 100) continue;
      const rad = 70 * scale;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      grad.addColorStop(0, g.c);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - rad, sy - rad, rad * 2, rad * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}
