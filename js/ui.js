'use strict';

const UI = {
  el: {},
  init() {
    const ids = ['hud', 'hpfill', 'hptext', 'armorfill', 'cred', 'clock', 'sidetag', 'wanted',
      'minimap', 'maplabel', 'weapbar', 'prompt', 'log', 'dlg', 'inv', 'inv-body',
      'shop', 'shop-title', 'shop-body', 'implants', 'implants-body', 'actionmenu',
      'actionmenu-body', 'intro', 'help', 'intro-story', 'intro-choices'];
    for (const id of ids) this.el[id.replace(/-(\w)/g, (m, c) => c.toUpperCase())] = document.getElementById(id);
    this.mapCanvas = this.el.minimap;
    this.mapCtx = this.mapCanvas.getContext('2d');
    document.querySelectorAll('.x').forEach(x => {
      x.onclick = () => this.closePanels();
    });
  },

  closePanels() {
    for (const id of ['inv', 'shop', 'implants', 'actionmenu', 'help']) {
      this.el[id].classList.add('hidden');
    }
  },

  anyPanelOpen() {
    if (DLG.active) return true;
    return ['inv', 'shop', 'implants', 'actionmenu', 'help'].some(id => !this.el[id].classList.contains('hidden'));
  },

  log(msg, cls) {
    if (!msg) return;
    const d = document.createElement('div');
    if (cls) d.className = cls;
    d.textContent = msg;
    this.el.log.appendChild(d);
    while (this.el.log.children.length > 6) this.el.log.removeChild(this.el.log.firstChild);
    setTimeout(() => d.classList.add('fade'), 6000);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 7200);
  },

  hud() {
    const p = G.player;
    this.el.hpfill.style.width = Math.max(0, p.hp / p.maxhp * 100) + '%';
    this.el.hptext.textContent = Math.max(0, Math.round(p.hp));
    const armor = p.implants.reduce((a, k) => a + (IMPLANTS[k].armor || 0), 0);
    this.el.armorfill.style.width = Math.min(100, armor) + '%';
    this.el.cred.textContent = '₡' + p.credits;
    const h = Math.floor(G.hour), m = Math.floor((G.hour - h) * 60);
    this.el.clock.textContent = (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    this.el.sidetag.textContent = repLabel();
    this.el.wanted.textContent = G.wanted > 0 ? 'РОЗЫСК ' + '★'.repeat(Math.min(5, G.wanted)) : '';
    this.el.maplabel.textContent = p.map === 'city' ? 'ГОРОД' : buildingOfKey(G.city, p.map).name + ' · этаж ' + (floorOfKey(p.map) + 1);
  },

  prompt(text) {
    if (!text) { this.el.prompt.classList.add('hidden'); return; }
    this.el.prompt.textContent = text;
    this.el.prompt.classList.remove('hidden');
  },

  weapons() {
    const p = G.player;
    const bar = this.el.weapbar;
    bar.innerHTML = '';
    p.weapons.forEach((key, i) => {
      const w = WEAPONS[key];
      const d = document.createElement('div');
      d.className = 'wslot' + (i === p.wi ? ' active' : '');
      const ammo = w.ammo ? ' ⚡' + p.ammo : '';
      d.innerHTML = '<span class="key">' + (i + 1) + '</span> <b>' + w.name + '</b>' + ammo;
      d.onclick = () => { p.wi = i; this.weapons(); };
      bar.appendChild(d);
    });
  },

  minimapPrerender() {
    const city = G.city;
    const c = makeCanvas(city.w, city.h);
    const ctx = c.getContext('2d');
    const colors = {
      [T.ROAD]: '#22242c', [T.SIDEWALK]: '#3a3d47', [T.GRASS]: '#15251a',
      [T.WATER]: '#122a55', [T.PLAZA]: '#41434e', [T.DOOR]: '#ffd23c'
    };
    for (let y = 0; y < city.h; y++) for (let x = 0; x < city.w; x++) {
      const v = city.t(x, y);
      ctx.fillStyle = colors[v] || '#15251a';
      ctx.fillRect(x, y, 1, 1);
    }
    const typeColor = {
      corp_hq: '#2b6a94', office: '#1e4a5e', factory: '#5e4a2a', apartment: '#5e5340',
      squat: '#6e2a4e', club: '#5e2a8e', bar: '#8e2a6e', shop: '#2a8e6e',
      clinic: '#c8ccd4', warehouse: '#4e4e5e'
    };
    for (const b of city.buildings) {
      ctx.fillStyle = typeColor[b.type] || '#3a3a42';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    this.cityMap = c;
  },

  minimapDraw() {
    if (!G.player) return;
    const city = G.city;
    const ctx = this.mapCtx;
    const S = 168;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, S, S);
    if (this.cityMap) ctx.drawImage(this.cityMap, 0, 0, city.w, city.h, 0, 0, S, S);
    const k = S / city.w;
    const p = G.player;
    for (const m of G.missions) {
      if (m.state !== 'offered') continue;
      const t = m.target;
      if (!t || t.map !== 'city') continue;
      if (Math.floor(Date.now() / 400) % 2 === 0) {
        ctx.fillStyle = '#ff2bd6';
        ctx.fillRect(t.x * k - 2, t.y * k - 2, 5, 5);
      }
    }
    ctx.fillStyle = '#22e0e0';
    ctx.fillRect(p.x * k - 1.5, p.y * k - 1.5, 4, 4);
    const view = 12 * k * (playerImplant('optics') ? 1.3 : 1);
    ctx.strokeStyle = 'rgba(34,224,224,0.5)';
    ctx.strokeRect(p.x * k - view / 2, p.y * k - view / 2, view, view);
  },

  inventory() {
    const p = G.player;
    const body = this.el.invBody;
    body.innerHTML = '';
    const stats = document.createElement('p');
    stats.innerHTML = 'HP: ' + Math.round(p.hp) + '/' + p.maxhp +
      ' · Кредиты: <span style="color:#ffd23c">₡' + p.credits + '</span>' +
      ' · Энергоячейки: ' + p.ammo +
      ' · Слоты имплантов: ' + p.implants.length + '/4';
    stats.className = 'dim';
    body.appendChild(stats);

    const mkRow = (label, sub, btnLabel, cb, dis) => {
      const r = document.createElement('div');
      r.className = 'row';
      const l = document.createElement('div');
      l.innerHTML = label + (sub ? '<small>' + sub + '</small>' : '');
      r.appendChild(l);
      const b = document.createElement('div');
      b.className = 'btn' + (dis ? ' dis' : '');
      b.textContent = btnLabel;
      if (!dis) b.onclick = cb;
      r.appendChild(b);
      body.appendChild(r);
    };

    if (!p.inv.length) {
      const e = document.createElement('p');
      e.className = 'dim';
      e.textContent = 'Сумка пуста.';
      body.appendChild(e);
    }
    p.inv.forEach((it, i) => {
      if (it.kind === 'chip') {
        mkRow('💾 ' + it.name, 'ценность ' + chipValue(it) + ' ₡ — продай фиксеру или куратору', '—', null, true);
      } else if (it.key === 'medkit') {
        mkRow('🩹 ' + MEDKIT.name, 'восстанавливает ' + MEDKIT.heal + ' HP', 'Использовать', () => {
          p.hp = Math.min(p.maxhp, p.hp + MEDKIT.heal);
          p.inv.splice(i, 1);
          UI.log('Аптечка использована.', 'good');
          UI.hud(); UI.inventory();
        });
      } else if (it.key === 'spray') {
        mkRow('🎨 ' + SPRAY.name, 'нужен для меток на стенах', '—', null, true);
      } else {
        mkRow('📦 ' + itemName(it), '', '—', null, true);
      }
    });

    const wtitle = document.createElement('p');
    wtitle.style.marginTop = '10px';
    wtitle.textContent = 'ОРУЖИЕ (клик — экипировать):';
    wtitle.className = 'dim';
    body.appendChild(wtitle);
    p.weapons.forEach((key, i) => {
      const w = WEAPONS[key];
      mkRow('⚔ ' + w.name, 'урон ' + w.dmg[0] + '–' + w.dmg[1] + (w.ammo ? ' · нужны ячейки' : ''),
        (i === p.wi ? '✔' : 'Взять'), () => { p.wi = i; UI.weapons(); UI.inventory(); });
    });

    const ititle = document.createElement('p');
    ititle.style.marginTop = '10px';
    ititle.textContent = 'ИМПЛАНТЫ:';
    ititle.className = 'dim';
    body.appendChild(ititle);
    if (!p.implants.length) {
      const e = document.createElement('p');
      e.className = 'dim';
      e.textContent = 'Пока никаких. Загляни к риппер-доку.';
      body.appendChild(e);
    }
    p.implants.forEach(k => {
      const im = IMPLANTS[k];
      mkRow('⚡ ' + im.name, im.desc, '—', null, true);
    });

    this.el.inv.classList.remove('hidden');
  },

  openTrade(npc) {
    const p = G.player;
    const body = this.el.shopBody;
    this.el.shopTitle.textContent = npc.name + ' — ТОРГОВЛЯ';
    body.innerHTML = '';
    const stock = npc.role === 'bartender' ? BACK_ALLEY_STOCK : SHOP_STOCK;

    const mkRow = (label, sub, btnLabel, cb, dis) => {
      const r = document.createElement('div');
      r.className = 'row';
      const l = document.createElement('div');
      l.innerHTML = label + (sub ? '<small>' + sub + '</small>' : '');
      r.appendChild(l);
      const b = document.createElement('div');
      b.className = 'btn' + (dis ? ' dis' : '');
      b.textContent = btnLabel;
      if (!dis) b.onclick = cb;
      r.appendChild(b);
      body.appendChild(r);
    };

    for (const s of stock) {
      if (s.kind === 'weapon') {
        const w = WEAPONS[s.key];
        const owned = p.weapons.includes(s.key);
        mkRow('⚔ ' + w.name, w.dmg[0] + '–' + w.dmg[1] + ' урона · ' + s.price + ' ₡', owned ? 'Есть' : 'Купить',
          () => {
            if (p.credits < s.price) return UI.log('Не хватает кредитов.', 'bad');
            p.credits -= s.price;
            p.weapons.push(s.key);
            UI.log('Куплено: ' + w.name, 'good');
            UI.hud(); UI.weapons(); UI.openTrade(npc);
          }, owned || p.credits < s.price);
      } else if (s.key === 'cells') {
        mkRow('⚡ ' + CELL_PACK.name, s.price + ' ₡', 'Купить', () => {
          if (p.credits < s.price) return UI.log('Не хватает кредитов.', 'bad');
          p.credits -= s.price;
          p.ammo += 20;
          UI.log('+20 энергоячеек.', 'good');
          UI.hud(); UI.weapons(); UI.openTrade(npc);
        }, p.credits < s.price);
      } else if (s.key === 'medkit') {
        mkRow('🩹 ' + MEDKIT.name, s.price + ' ₡', 'Купить', () => {
          if (p.credits < s.price) return UI.log('Не хватает кредитов.', 'bad');
          p.credits -= s.price;
          addItem({ key: 'medkit' });
          UI.log('Куплено: аптечка.', 'good');
          UI.hud(); UI.openTrade(npc);
        }, p.credits < s.price);
      } else if (s.key === 'spray') {
        mkRow('🎨 ' + SPRAY.name, s.price + ' ₡', 'Купить', () => {
          if (p.credits < s.price) return UI.log('Не хватает кредитов.', 'bad');
          p.credits -= s.price;
          addItem({ key: 'spray' });
          UI.log('Куплен баллон краски.', 'good');
          UI.hud(); UI.openTrade(npc);
        }, p.credits < s.price);
      }
    }

    const chips = p.inv.filter(it => it.kind === 'chip');
    if (chips.length) {
      const t = document.createElement('p');
      t.style.marginTop = '10px';
      t.textContent = 'ПРОДАТЬ ДАТАЧИПЫ:';
      t.className = 'dim';
      body.appendChild(t);
      p.inv.forEach((it, i) => {
        if (it.kind !== 'chip') return;
        mkRow('💾 ' + it.name, 'ценность ' + chipValue(it) + ' ₡', 'Продать', () => {
          p.credits += chipValue(it);
          p.inv.splice(i, 1);
          UI.log('Продано за ' + chipValue(it) + ' ₡.', 'good');
          UI.hud(); UI.openTrade(npc);
        });
      });
    }

    this.el.shop.classList.remove('hidden');
  },

  openImplants(npc) {
    const p = G.player;
    const body = this.el.implantsBody;
    body.innerHTML = '';
    const info = document.createElement('p');
    info.innerHTML = 'Кредиты: <span style="color:#ffd23c">₡' + p.credits + '</span> · Слоты: ' + p.implants.length + '/4';
    info.className = 'dim';
    body.appendChild(info);

    for (const key of Object.keys(IMPLANTS)) {
      if (CLINIC_STOCK.find(s => s.key === key && s.kind === 'implant') === undefined) continue;
      const im = IMPLANTS[key];
      const owned = p.implants.includes(key);
      const r = document.createElement('div');
      r.className = 'row';
      const l = document.createElement('div');
      l.innerHTML = '⚡ ' + im.name + '<small>' + im.desc + ' · ' + im.price + ' ₡</small>';
      r.appendChild(l);
      const b = document.createElement('div');
      b.className = 'btn' + (owned || p.credits < im.price || p.implants.length >= 4 ? ' dis' : '');
      b.textContent = owned ? 'Установлен' : 'Купить';
      if (!owned) b.onclick = () => {
        if (p.credits < im.price) return UI.log('Не хватает кредитов.', 'bad');
        if (p.implants.length >= 4) return UI.log('Нет свободных слотов.', 'bad');
        p.credits -= im.price;
        p.implants.push(key);
        UI.log('Установлен имплант: ' + im.name, 'good');
        UI.hud(); UI.openImplants(npc);
      };
      r.appendChild(b);
      body.appendChild(r);
    }

    this.el.implants.classList.remove('hidden');
  },

  actionMenu(actions) {
    const body = this.el.actionmenuBody;
    body.innerHTML = '';
    actions.forEach((a, i) => {
      const r = document.createElement('div');
      r.className = 'row';
      const l = document.createElement('div');
      l.innerHTML = a.label;
      r.appendChild(l);
      const b = document.createElement('div');
      b.className = 'btn';
      b.textContent = 'Действие';
      b.onclick = () => { this.closePanels(); a.act(); };
      r.appendChild(b);
      body.appendChild(r);
    });
    if (!actions.length) {
      const e = document.createElement('p');
      e.className = 'dim';
      e.textContent = 'Рядом нет ничего интересного.';
      body.appendChild(e);
    }
    this.el.actionmenu.classList.remove('hidden');
  }
};
