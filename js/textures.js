'use strict';

const TILE = 32;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function rect(c, x, y, w, h, col) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}

function noiseRect(c, x, y, w, h, cols, rng, n) {
  for (let i = 0; i < n; i++) {
    rect(c, x + rng.int(0, w - 1), y + rng.int(0, h - 1), 1, 1, cols[rng.int(0, cols.length - 1)]);
  }
}

function edge(c, col, w) {
  c.strokeStyle = col;
  c.lineWidth = w || 1;
  c.strokeRect(0.5, 0.5, 31, 31);
}

const ROOF_OF = {
  corp_hq: 'roof_glass', office: 'roof_glass2', factory: 'roof_ind',
  apartment: 'roof_apt', squat: 'roof_squat', club: 'roof_club',
  bar: 'roof_club', shop: 'roof_shop', clinic: 'roof_clinic', warehouse: 'roof_concrete'
};

const FLOOR_OF = {
  corp_hq: 'fl_office', office: 'fl_office', factory: 'fl_ind',
  apartment: 'fl_home', squat: 'fl_squat', club: 'fl_club',
  bar: 'fl_club', shop: 'fl_office', clinic: 'fl_clinic', warehouse: 'fl_ind'
};

function buildAtlas() {
  const atlas = makeCanvas(1024, 1024);
  const ctx = atlas.getContext('2d');
  const names = [];
  const map = {};

  function add(name, fn) {
    const i = names.length;
    map[name] = i;
    const cx = (i % 32) * 32;
    const cy = Math.floor(i / 32) * 32;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.rect(0, 0, 32, 32);
    ctx.clip();
    fn(ctx);
    ctx.restore();
    names.push(name);
  }

  const r = new RNG('atlas');

  add('road', (c) => {
    rect(c, 0, 0, 32, 32, '#17171f');
    noiseRect(c, 0, 0, 32, 32, ['#101018', '#1d1d27', '#131320'], r, 60);
  });
  add('road_h', (c) => {
    rect(c, 0, 0, 32, 32, '#17171f');
    noiseRect(c, 0, 0, 32, 32, ['#101018', '#1d1d27'], r, 40);
    rect(c, 2, 15, 10, 2, '#c9a63c');
    rect(c, 20, 15, 10, 2, '#c9a63c');
  });
  add('road_v', (c) => {
    rect(c, 0, 0, 32, 32, '#17171f');
    noiseRect(c, 0, 0, 32, 32, ['#101018', '#1d1d27'], r, 40);
    rect(c, 15, 2, 2, 10, '#c9a63c');
    rect(c, 15, 20, 2, 10, '#c9a63c');
  });
  add('cross', (c) => {
    rect(c, 0, 0, 32, 32, '#17171f');
    for (let i = 0; i < 4; i++) rect(c, 2, 2 + i * 8, 28, 4, '#cfd2d8');
  });
  add('sidewalk', (c) => {
    rect(c, 0, 0, 32, 32, '#2e2e38');
    edge(c, '#3c3c48');
    rect(c, 0, 0, 32, 1, '#454552');
    noiseRect(c, 0, 0, 32, 32, ['#26262f', '#34343f'], r, 30);
  });
  add('grass0', (c) => {
    rect(c, 0, 0, 32, 32, '#17251a');
    noiseRect(c, 0, 0, 32, 32, ['#1d3322', '#121b14', '#23402a'], r, 70);
  });
  add('grass1', (c) => {
    rect(c, 0, 0, 32, 32, '#182619');
    noiseRect(c, 0, 0, 32, 32, ['#1d3322', '#121b14', '#264431'], r, 55);
    rect(c, 8, 20, 2, 3, '#2c5236');
    rect(c, 22, 7, 2, 3, '#2c5236');
  });
  add('grass2', (c) => {
    rect(c, 0, 0, 32, 32, '#16221a');
    noiseRect(c, 0, 0, 32, 32, ['#1d3322', '#101812'], r, 65);
  });
  add('plaza', (c) => {
    rect(c, 0, 0, 32, 32, '#3d3d49');
    edge(c, '#4a4a58');
    rect(c, 0, 0, 32, 1, '#4a4a58');
    rect(c, 0, 0, 1, 32, '#4a4a58');
    noiseRect(c, 0, 0, 32, 32, ['#33333e', '#454552'], r, 40);
  });
  add('water', (c) => {
    rect(c, 0, 0, 32, 32, '#0d1b3a');
    rect(c, 4, 6, 12, 1, '#1c3a6e');
    rect(c, 16, 18, 12, 1, '#1c3a6e');
    rect(c, 8, 26, 10, 1, '#16305c');
  });
  add('tree', (c) => {
    rect(c, 0, 0, 32, 32, '#17251a');
    rect(c, 14, 22, 4, 7, '#3a2a1c');
    rect(c, 7, 5, 18, 16, '#1d4028');
    rect(c, 10, 3, 12, 6, '#255233');
    rect(c, 9, 8, 4, 4, '#31633e');
    rect(c, 19, 13, 4, 4, '#31633e');
  });
  add('door0', (c) => {
    rect(c, 0, 0, 32, 32, '#0c0c14');
    rect(c, 4, 4, 24, 28, '#1c1c28');
    rect(c, 6, 6, 20, 26, '#10101a');
    rect(c, 4, 2, 24, 2, '#22e0e0');
    rect(c, 24, 16, 3, 3, '#ffd23c');
  });
  add('door1', (c) => {
    rect(c, 0, 0, 32, 32, '#0c0c14');
    rect(c, 4, 4, 24, 28, '#281830');
    rect(c, 6, 6, 20, 26, '#160f1c');
    rect(c, 4, 2, 24, 2, '#ff2bd6');
    rect(c, 24, 16, 3, 3, '#ffd23c');
  });

  function roofBase(c, base, dark) {
    rect(c, 0, 0, 32, 32, base);
    edge(c, dark);
    noiseRect(c, 0, 0, 32, 32, [dark], r, 25);
  }
  add('roof_glass', (c) => {
    roofBase(c, '#16324a', '#0e2233');
    for (let i = 4; i < 32; i += 8) rect(c, i, 0, 1, 32, '#1e4a6e');
    for (let i = 4; i < 32; i += 8) rect(c, 0, i, 32, 1, '#1e4a6e');
    rect(c, 6, 6, 4, 4, '#2b6a94');
  });
  add('roof_glass2', (c) => {
    roofBase(c, '#123c33', '#0a261f');
    for (let i = 4; i < 32; i += 8) rect(c, i, 0, 1, 32, '#1a5a4a');
    rect(c, 18, 18, 5, 5, '#226e5c');
  });
  add('roof_ind', (c) => {
    roofBase(c, '#33302c', '#23211e');
    noiseRect(c, 0, 0, 32, 32, ['#5a3a22', '#4a3020'], r, 30);
    rect(c, 4, 4, 10, 3, '#413d38');
    rect(c, 20, 22, 8, 4, '#413d38');
  });
  add('roof_apt', (c) => {
    roofBase(c, '#4d4438', '#38312a');
    for (let i = 0; i < 32; i += 8) rect(c, i, 0, 1, 32, '#40382e');
    for (let i = 0; i < 32; i += 8) rect(c, 0, i, 32, 1, '#40382e');
  });
  add('roof_squat', (c) => {
    roofBase(c, '#3a3230', '#282220');
    noiseRect(c, 0, 0, 32, 32, ['#54382a', '#2c1f1a', '#6a4224'], r, 45);
    rect(c, 6, 8, 8, 2, '#ff2bd6');
    rect(c, 12, 10, 2, 6, '#22e0e0');
  });
  add('roof_club', (c) => {
    roofBase(c, '#241432', '#170d21');
    c.strokeStyle = '#ff2bd6';
    c.strokeRect(6.5, 6.5, 19, 19);
    rect(c, 14, 2, 4, 2, '#22e0e0');
  });
  add('roof_shop', (c) => {
    roofBase(c, '#3d3d46', '#2b2b33');
    rect(c, 0, 13, 32, 5, '#c93a6e');
    rect(c, 0, 14, 32, 1, '#ffd23c');
  });
  add('roof_clinic', (c) => {
    roofBase(c, '#b8bec8', '#8f96a2');
    rect(c, 12, 7, 8, 18, '#d8344e');
    rect(c, 7, 12, 18, 8, '#d8344e');
    rect(c, 14, 9, 4, 14, '#b8bec8');
    rect(c, 9, 14, 14, 4, '#b8bec8');
  });
  add('roof_concrete', (c) => {
    roofBase(c, '#3a3a42', '#2a2a31');
    noiseRect(c, 0, 0, 32, 32, ['#313139', '#44444e'], r, 30);
  });
  add('roof_heli', (c) => {
    roofBase(c, '#1c222c', '#12161e');
    c.strokeStyle = '#ffd23c';
    c.beginPath();
    c.arc(16, 16, 11, 0, Math.PI * 2);
    c.stroke();
    rect(c, 14, 9, 4, 14, '#ffd23c');
    rect(c, 9, 13, 14, 3, '#ffd23c');
  });
  add('prop_ac', (c) => {
    rect(c, 6, 6, 20, 20, '#4a4f58');
    edge(c, '#2b2e34');
    c.strokeStyle = '#2b2e34';
    c.beginPath();
    c.arc(16, 16, 7, 0, Math.PI * 2);
    c.stroke();
    rect(c, 15, 9, 2, 14, '#2b2e34');
    rect(c, 9, 15, 14, 2, '#2b2e34');
  });
  add('prop_vent', (c) => {
    rect(c, 8, 12, 16, 8, '#565b64');
    edge(c, '#33373d');
    for (let i = 0; i < 3; i++) rect(c, 10 + i * 5, 14, 2, 4, '#33373d');
  });

  add('fl_office', (c) => {
    rect(c, 0, 0, 32, 32, '#2a3440');
    for (let i = 0; i < 32; i += 8) rect(c, i, 0, 1, 32, '#232c36');
    for (let i = 0; i < 32; i += 8) rect(c, 0, i, 32, 1, '#232c36');
  });
  add('fl_home', (c) => {
    rect(c, 0, 0, 32, 32, '#4a3826');
    for (let i = 0; i < 32; i += 8) rect(c, 0, i, 32, 1, '#3c2d1f');
    noiseRect(c, 0, 0, 32, 32, ['#54402c', '#423122'], r, 25);
  });
  add('fl_ind', (c) => {
    rect(c, 0, 0, 32, 32, '#33363c');
    edge(c, '#282b30');
    noiseRect(c, 0, 0, 32, 32, ['#2b2e33', '#3b3f46'], r, 35);
    rect(c, 4, 4, 3, 3, '#454a52');
    rect(c, 25, 25, 3, 3, '#454a52');
  });
  add('fl_club', (c) => {
    rect(c, 0, 0, 32, 32, '#1e1428');
    for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
      if ((gx + gy) % 2 === 0) rect(c, gx * 16, gy * 16, 16, 16, '#2a1a3a');
    }
  });
  add('fl_squat', (c) => {
    rect(c, 0, 0, 32, 32, '#2c2a28');
    noiseRect(c, 0, 0, 32, 32, ['#242220', '#363430', '#3e3a34'], r, 50);
  });
  add('fl_clinic', (c) => {
    rect(c, 0, 0, 32, 32, '#aeb4be');
    for (let i = 0; i < 32; i += 16) rect(c, i, 0, 1, 32, '#98a0ac');
    for (let i = 0; i < 32; i += 16) rect(c, 0, i, 32, 1, '#98a0ac');
  });
  add('iwall', (c) => {
    rect(c, 0, 0, 32, 32, '#20242c');
    rect(c, 0, 0, 32, 4, '#2c323c');
    edge(c, '#14171c');
    noiseRect(c, 0, 4, 32, 28, ['#1a1d24', '#262b34'], r, 25);
  });
  add('tag', (c) => {
    rect(c, 0, 0, 32, 32, '#20242c');
    rect(c, 0, 0, 32, 4, '#2c323c');
    rect(c, 5, 12, 18, 3, '#ff2bd6');
    rect(c, 12, 16, 3, 8, '#22e0e0');
    rect(c, 18, 8, 3, 3, '#ffd23c');
  });

  add('desk', (c) => {
    rect(c, 2, 6, 28, 20, '#6b4a2f');
    rect(c, 2, 6, 28, 3, '#7d5838');
    edge(c, '#4a3320');
    rect(c, 6, 12, 8, 6, '#2a2f38');
  });
  add('chair', (c) => {
    rect(c, 10, 10, 12, 12, '#3a4250');
    edge(c, '#282e38');
    rect(c, 12, 22, 8, 6, '#282e38');
  });
  add('bed', (c) => {
    rect(c, 2, 2, 28, 28, '#5a4a5e');
    rect(c, 4, 4, 10, 8, '#cfd2d8');
    rect(c, 4, 14, 24, 14, '#7a3a4e');
    edge(c, '#3a3040');
  });
  add('terminal', (c) => {
    rect(c, 2, 6, 28, 20, '#3a3f4a');
    edge(c, '#23272e');
    rect(c, 6, 9, 20, 12, '#0a1c14');
    rect(c, 8, 11, 12, 2, '#57ff8a');
    rect(c, 8, 15, 16, 1, '#22e0e0');
    rect(c, 8, 17, 9, 1, '#57ff8a');
  });
  add('machine', (c) => {
    rect(c, 1, 1, 30, 30, '#454a52');
    edge(c, '#2b2e34');
    rect(c, 4, 4, 24, 5, '#c9a63c');
    rect(c, 4, 4, 8, 5, '#2b2e34');
    rect(c, 6, 14, 8, 8, '#1a2c22');
    rect(c, 8, 16, 4, 4, '#57ff8a');
    rect(c, 18, 14, 10, 12, '#33373d');
    rect(c, 20, 16, 6, 2, '#ff3b5c');
  });
  add('crate', (c) => {
    rect(c, 3, 3, 26, 26, '#6a5636');
    edge(c, '#463a22');
    c.strokeStyle = '#463a22';
    c.beginPath();
    c.moveTo(3, 3); c.lineTo(29, 29);
    c.moveTo(29, 3); c.lineTo(3, 29);
    c.stroke();
  });
  add('plant', (c) => {
    rect(c, 12, 22, 8, 8, '#8a4a3a');
    rect(c, 9, 8, 14, 14, '#2a6e3c');
    rect(c, 7, 12, 18, 8, '#348349');
    rect(c, 13, 4, 6, 8, '#348349');
  });
  add('counter', (c) => {
    rect(c, 0, 4, 32, 22, '#5a5a66');
    rect(c, 0, 4, 32, 4, '#6e6e7c');
    edge(c, '#3c3c46');
  });
  add('clinchair', (c) => {
    rect(c, 4, 6, 24, 22, '#7a2e3a');
    rect(c, 4, 6, 24, 6, '#8e3846');
    edge(c, '#4a1c24');
    rect(c, 24, 14, 6, 4, '#9aa0aa');
  });
  add('table', (c) => {
    c.fillStyle = '#6e5a3c';
    c.beginPath();
    c.arc(16, 16, 11, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#4a3c28';
    c.stroke();
  });
  add('barc', (c) => {
    rect(c, 0, 6, 32, 20, '#3c2c4a');
    rect(c, 0, 6, 32, 4, '#ff2bd6');
    edge(c, '#241a30');
    rect(c, 4, 12, 6, 4, '#22e0e0');
    rect(c, 14, 12, 6, 4, '#ffd23c');
  });
  add('sofa', (c) => {
    rect(c, 2, 8, 28, 20, '#4a5a6e');
    rect(c, 2, 8, 28, 6, '#5a6e84');
    edge(c, '#32404e');
    rect(c, 4, 16, 11, 10, '#3e4e60');
    rect(c, 17, 16, 11, 10, '#3e4e60');
  });
  add('rug', (c) => {
    rect(c, 1, 1, 30, 30, '#5e2a4e');
    edge(c, '#7a3a68');
    c.strokeStyle = '#7a3a68';
    c.strokeRect(5.5, 5.5, 21, 21);
  });
  add('shelf', (c) => {
    rect(c, 2, 2, 28, 28, '#4a4238');
    rect(c, 4, 6, 24, 4, '#6a5e4e');
    rect(c, 4, 16, 24, 4, '#6a5e4e');
    rect(c, 6, 3, 3, 3, '#c93a6e');
    rect(c, 12, 3, 3, 3, '#22e0e0');
    rect(c, 20, 13, 3, 3, '#ffd23c');
    rect(c, 8, 23, 3, 3, '#57ff8a');
  });
  add('server', (c) => {
    rect(c, 2, 1, 28, 30, '#14161c');
    edge(c, '#0a0c10');
    for (let i = 0; i < 5; i++) {
      rect(c, 5, 4 + i * 5, 22, 3, '#232830');
      rect(c, 7, 5 + i * 5, 2, 1, i % 2 ? '#57ff8a' : '#22e0e0');
      rect(c, 11, 5 + i * 5, 2, 1, '#ff9a3c');
    }
  });
  add('stairs_up', (c) => {
    rect(c, 0, 0, 32, 32, '#3c424c');
    for (let i = 0; i < 4; i++) rect(c, 2, 26 - i * 6, 28, 3, '#525a66');
    rect(c, 14, 4, 4, 14, '#22e0e0');
    rect(c, 10, 8, 4, 4, '#22e0e0');
    rect(c, 18, 8, 4, 4, '#22e0e0');
  });
  add('stairs_down', (c) => {
    rect(c, 0, 0, 32, 32, '#343a44');
    for (let i = 0; i < 4; i++) rect(c, 2, 2 + i * 6, 28, 3, '#464e58');
    rect(c, 14, 14, 4, 14, '#ff9a3c');
    rect(c, 10, 20, 4, 4, '#ff9a3c');
    rect(c, 18, 20, 4, 4, '#ff9a3c');
  });
  add('door_exit', (c) => {
    rect(c, 0, 0, 32, 32, '#20242c');
    rect(c, 4, 4, 24, 28, '#1c1c28');
    rect(c, 6, 6, 20, 26, '#10101a');
    rect(c, 4, 2, 24, 2, '#57ff8a');
    rect(c, 24, 16, 3, 3, '#ffd23c');
  });

  return {
    canvas: atlas,
    idx: (name) => map[name],
    names,
    grassVariants: ['grass0', 'grass1', 'grass2'].map(n => map[n]),
    roofOf: ROOF_OF,
    floorOf: FLOOR_OF,
    doorOf: [map['door0'], map['door1']]
  };
}
