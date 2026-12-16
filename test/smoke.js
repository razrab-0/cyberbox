'use strict';

const fs = require('fs');
const vm = require('vm');

const ctxStub = new Proxy({}, {
  get(t, p) {
    if (p === 'createRadialGradient') return () => ({ addColorStop() {} });
    if (p === 'canvas') return { width: 1280, height: 720 };
    if (p in t) return t[p];
    return () => undefined;
  },
  set(t, p, v) { t[p] = v; return true; }
});

function makeEl(id) {
  const children = [];
  const el = {
    id, children, style: {},
    classList: {
      s: new Set(['hidden']),
      add(c) { this.s.add(c); },
      remove(c) { this.s.delete(c); },
      contains(c) { return this.s.has(c); }
    },
    textContent: '', innerHTML: '',
    appendChild(c) { children.push(c); c.parentNode = el; return c; },
    removeChild(c) { const i = children.indexOf(c); if (i >= 0) children.splice(i, 1); },
    get firstChild() { return children[0] || null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    getContext() { return ctxStub; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; },
    onclick: null,
    width: 300, height: 300
  };
  return el;
}

const els = {};
const store = {};
let domReady = null;
let rafCb = null;

const sandbox = {
  console, Math, Date, JSON, Uint8Array, Set, Map, RegExp, parseInt, isNaN, isFinite,
  Number, String, Array, Object, Error, Boolean, Promise,
  setTimeout, clearTimeout,
  document: {
    createElement(tag) { return makeEl(tag); },
    getElementById(id) { if (!els[id]) els[id] = makeEl(id); return els[id]; },
    querySelectorAll() { return []; }
  },
  window: {
    addEventListener(type, fn) { if (type === 'DOMContentLoaded') domReady = fn; },
    innerWidth: 1280, innerHeight: 720
  },
  localStorage: {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  },
  requestAnimationFrame: (cb) => { rafCb = cb; }
};
sandbox.globalThis = sandbox;
sandbox.domReadyHolder = () => { if (domReady) { const fn = domReady; domReady = null; fn(); } };
sandbox.rafStep = (t) => { if (rafCb) { const cb = rafCb; rafCb = null; cb(t); } };
sandbox.log = (msg) => console.log('  ' + msg);
vm.createContext(sandbox);

for (const f of fs.readdirSync('js').sort()) {
  if (!f.endsWith('.js')) continue;
  const code = fs.readFileSync('js/' + f, 'utf8');
  vm.runInContext(code, sandbox, { filename: f });
}

vm.runInContext(`
  domReadyHolder();
  if (!G.city) throw new Error('город не сгенерирован');
  if (!G.atlas) throw new Error('атлас не построен');
  log('мир инициализирован');
`, sandbox, { filename: 'smoke-init.js' });

function step(script, name) {
  vm.runInContext('(function(){\n' + script + '\n})();', sandbox, { filename: name });
}

step(`
  document.getElementById('intro-choices').children[0].onclick();
  if (!G.started) throw new Error('старт не сработал');
  if (!G.missions.length) throw new Error('миссии не сгенерированы');
  log('игра запущена, миссий: ' + G.missions.length);
`, 'smoke-start.js');

step(`
  for (let i = 1; i <= 60; i++) rafStep(i * 16);
  log('60 кадров без ошибок, игрок: ' + G.player.x.toFixed(1) + ',' + G.player.y.toFixed(1) + ' карта ' + G.player.map);
`, 'smoke-frames.js');

step(`
  const p0 = { x: G.player.x, y: G.player.y };
  let moved = false;
  for (const key of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) {
    keys[key] = true;
    for (let i = 1; i <= 30; i++) rafStep(1000 + i * 16);
    keys[key] = false;
    if (Math.abs(G.player.x - p0.x) > 0.1 || Math.abs(G.player.y - p0.y) > 0.1) { moved = true; break; }
  }
  if (!moved) throw new Error('игрок не двигается ни в одну сторону');
  log('движение работает');
`, 'smoke-move.js');

step(`
  const b = G.city.hq;
  enterBuilding(b);
  if (G.player.map !== b.intKey(0)) throw new Error('вход в здание не сработал');
  const inter = interiorOf(G.city, G.player.map);
  if (!inter.walkable(Math.floor(G.player.x), Math.floor(G.player.y))) throw new Error('игрок застрял в стене');
  for (let i = 1; i <= 20; i++) rafStep(2000 + i * 16);
  if (b.floors > 1) {
    changeFloor(1);
    if (G.player.map !== b.intKey(1)) throw new Error('лестница вверх не сработала');
    changeFloor(-1);
    if (G.player.map !== b.intKey(0)) throw new Error('лестница вниз не сработала');
    log('этажи работают: ' + b.name + ' этажей=' + b.floors);
  }
  exitBuilding();
  if (G.player.map !== 'city') throw new Error('выход не сработал');
  log('вход/выход в здания работают');
`, 'smoke-buildings.js');

step(`
  const worker = G.npcs.find(n => n.role === 'corp_worker' && !n.dead);
  if (!worker) throw new Error('нет corp_worker');
  dlgOpen(worker);
  const opts = document.getElementById('dlg-opts');
  for (let click = 0; click < 6 && DLG.active; click++) {
    const o = opts.children.find(c => c.onclick && !String(c.className).includes('dim'));
    if (!o) break;
    o.onclick();
  }
  if (DLG.active) dlgClose();
  log('диалоги работают');
`, 'smoke-dialogue.js');

step(`
  const worker = G.npcs.find(n => n.role === 'corp_worker' && !n.dead && n.corp);
  DLG.bribe = 500;
  G.player.credits = 5000;
  G.player.side = 'punk';
  dlgEspionage(worker);
  const chip = G.player.inv.find(it => it.kind === 'chip');
  if (!chip && !worker.compromised) log('шпионаж: неудача (это нормально, бросок)');
  else log('шпионаж: чип получен, компромат записан');
  dlgClose();
`, 'smoke-spy.js');

step(`
  const shop = G.npcs.find(n => n.role === 'shopkeeper' && !n.dead);
  if (shop) {
    G.player.credits = 5000;
    UI.openTrade(shop);
    const body = document.getElementById('shop-body');
    let bought = false;
    for (const r of body.children) {
      const btn = r.children && r.children[1];
      if (btn && btn.onclick && !String(btn.className).includes('dis')) { btn.onclick(); bought = true; break; }
    }
    UI.closePanels();
    log('торговля работает (покупка: ' + bought + ')');
  }
  const doc = G.npcs.find(n => n.role === 'ripperdoc' && !n.dead);
  if (doc) {
    G.player.credits = 50000;
    UI.openImplants(doc);
    const body = document.getElementById('implants-body');
    let installed = false;
    for (const r of body.children) {
      const btn = r.children && r.children[1];
      if (btn && btn.onclick && !String(btn.className).includes('dis')) { btn.onclick(); installed = true; break; }
    }
    UI.closePanels();
    log('импланты работают (установка: ' + installed + ', слоты: ' + G.player.implants.length + ')');
  }
`, 'smoke-shops.js');

step(`
  const target = G.npcs.find(n => !n.dead && n.map === G.player.map && n !== G.player);
  G.player.weapons.push('pistol');
  G.player.wi = G.player.weapons.length - 1;
  G.player.ammo = 50;
  if (target) {
    G.player.x = target.x + 2; G.player.y = target.y;
    playerAttackWorld(target.x, target.y);
    if (target.dead || target.hp < target.maxhp || G.tracers.length) log('бой работает');
    else log('бой: промах (бросок)');
  }
  target.hostile = true;
  const hp0 = G.player.hp;
  for (let i = 1; i <= 40; i++) rafStep(3000 + i * 16);
  log('бой работает: hp ' + hp0 + ' -> ' + Math.round(G.player.hp) + ', розыск ' + G.wanted);
`, 'smoke-combat.js');

step(`
  saveGame();
  if (!localStorage.getItem('neoncity_save')) throw new Error('сохранение не записано');
  const savedSeed = G.seed;
  loadGame();
  if (G.seed !== savedSeed) throw new Error('сид не восстановлен');
  if (!G.started) throw new Error('загрузка не восстановила старт');
  for (let i = 1; i <= 20; i++) rafStep(5000 + i * 16);
  log('сохранение/загрузка работают');
`, 'smoke-save.js');

step(`
  UI.inventory();
  UI.closePanels();
  UI.actionMenu(getActions());
  UI.closePanels();
  for (let i = 1; i <= 30; i++) rafStep(6000 + i * 16);
  log('UI и финальные кадры без ошибок');
`, 'smoke-final.js');

console.log('SMOKE TEST PASSED');
