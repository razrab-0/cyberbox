'use strict';

const DLG = { active: false, npc: null, bribe: 0 };

function dlgOpen(npc) {
  DLG.active = true;
  DLG.npc = npc;
  DLG.bribe = 0;
  document.getElementById('dlg').classList.remove('hidden');
  dlgShow('root');
}

function dlgClose() {
  DLG.active = false;
  DLG.npc = null;
  document.getElementById('dlg').classList.add('hidden');
  if (typeof UI !== 'undefined') UI.closePanels();
}

function dlgShow(nodeId) {
  const npc = DLG.npc;
  const nodes = dlgNodes(npc);
  const node = nodes[nodeId] || nodes.root;
  document.getElementById('dlg-name').textContent = npc.name + ' — ' + npc.roleLabel();
  document.getElementById('dlg-text').textContent = node.text;
  const opts = document.getElementById('dlg-opts');
  opts.innerHTML = '';
  node.options.forEach((o, i) => {
    const div = document.createElement('div');
    div.className = 'dlg-opt' + (o.dim ? ' dim' : '');
    div.textContent = (i + 1) + '. ' + o.label;
    div.onclick = () => {
      if (o.dim) return;
      if (o.act) o.act();
      if (o.next && nodes[o.next]) dlgShow(o.next);
      else if (!o.stay) dlgClose();
    };
    opts.appendChild(div);
  });
  DLG.node = nodeId;
  DLG.nodes = nodes;
}

function dlgGreeting(npc) {
  const t = npc.traits;
  if (npc.hostile) return 'Убирайся, пока живой!';
  if (npc.role === 'shopkeeper') return 'Добро пожаловать. Смотри, не трогай товар руками.';
  if (npc.role === 'ripperdoc') return 'Ну и что у тебя болит? Или снова хром хочешь вживить?';
  if (npc.role === 'bartender') return 'Что будем? Тут наливают до утра.';
  if (npc.role === 'fixer') return 'О. Свежая кровь. У меня всегда есть работёнка, если не боишься.';
  if (npc.role === 'handler') return 'Я куратор. У корпорации всегда есть задачи для тех, кто умеет не задавать вопросов.';
  if (npc.role === 'punk' || npc.role === 'boss') {
    if (t.includes('дерзкий')) return 'Чего пялишься? Мы тут в своём районе.';
    return 'Йо. Корпораты рядом не шастают, так что можешь говорить свободно.';
  }
  if (t.includes('нервный')) return 'Ой! Н-не подходи так резко. У меня и так день не задался.';
  if (t.includes('дерзкий')) return 'Чего надо? У меня обед через пять минут.';
  if (npc.role === 'corp_worker') return 'Я на работе. Если по делу — давай быстро.';
  if (t.includes('болтливый')) return 'О, привет-привет! А я вот как раз о новом импланте мечтаю...';
  return 'Хм. Здравствуй. Что-то нужно?';
}

function dlgNodes(npc) {
  const p = G.player;
  const nodes = {
    root: {
      text: dlgGreeting(npc),
      options: []
    }
  };
  const root = nodes.root.options;

  root.push({ label: 'Как дела?', next: 'small', stay: true });
  root.push({ label: 'Что слышно в городе?', next: 'rumor', stay: true });

  if (npc.role === 'shopkeeper' || npc.role === 'bartender') {
    root.push({ label: npc.role === 'bartender' ? 'Показывай меню.' : 'Покажи товар.', act: () => { dlgClose(); UI.openTrade(npc); } });
  }
  if (npc.role === 'ripperdoc') {
    root.push({ label: 'Мне нужны импланты.', act: () => { dlgClose(); UI.openImplants(npc); } });
  }
  if (npc.role === 'fixer' || npc.role === 'handler') {
    root.push({ label: 'Есть работа?', next: 'missions', stay: true });
    root.push({ label: 'Хочу сдать датучип.', act: () => dlgDeliverChip(npc), stay: true });
  }
  if (npc.corp && (npc.role === 'corp_worker')) {
    root.push({ label: 'Предложить сделку…', next: 'spy', stay: true });
  }
  root.push({ label: 'Уйти.', next: null });

  nodes.small = {
    text: dlgSmallTalk(npc),
    options: [{ label: 'Понятно.', next: 'root', stay: true }]
  };
  nodes.rumor = {
    text: dlgRumor(npc),
    options: [{ label: 'Интересно.', next: 'root', stay: true }]
  };

  if (npc.corp && npc.role === 'corp_worker') {
    const can = !npc.compromised;
    nodes.spy = {
      text: can
        ? 'Сделку? О чём ты?.. Хотя… я слушаю. Только тихо.'
        : 'Ты что, издеваешься? После прошлого раза мне и так грозит аудит.',
      options: []
    };
    if (can) {
      nodes.spy.options.push({
        label: DLG.bribe > 0 ? 'Добавить ещё ' + 500 + ' ₡ к взятке (всего ' + (DLG.bribe + 500) + ' ₡)' : 'Положить на стол 500 ₡',
        act: () => dlgBribe(npc),
        stay: true,
        dim: p.credits < 500
      });
      nodes.spy.options.push({ label: 'Попросить слить данные корпорации.', act: () => dlgEspionage(npc), stay: true });
    }
    nodes.spy.options.push({ label: 'Забудь.', next: 'root', stay: true });
  }

  nodes.missions = {
    text: dlgMissions(npc),
    options: []
  };
  const active = G.missions.find(m => m.state === 'offered');
  const ready = G.missions.find(m => m.state === 'ready');
  if (ready) nodes.missions.options.push({ label: 'Я выполнил задание.', act: () => dlgCompleteMission(npc, ready), stay: true });
  if (active) nodes.missions.options.push({ label: 'Расскажи про задание ещё раз.', act: () => { UI.log(active.desc); }, stay: true });
  const nextQ = G.missions.find(m => m.state === 'hidden');
  if (!active && !ready && nextQ) nodes.missions.options.push({ label: 'Давай, что за дело.', act: () => dlgAcceptMission(npc, nextQ), stay: true });
  if (!active && !ready && !nextQ) nodes.missions.text = 'Пока всё. Заходи позже — что-нибудь да подвалит.';
  nodes.missions.options.push({ label: 'Ясно.', next: 'root', stay: true });

  return nodes;
}

function dlgSmallTalk(npc) {
  const pool = [];
  const t = npc.traits;
  if (t.includes('болтливый')) pool.push('Да как обычно. Кредиты утекают, импланты барахлят. А у тебя как?');
  if (t.includes('мрачный')) pool.push('Живой пока. В этом городе это уже достижение.');
  if (t.includes('жадный')) pool.push('Дела? Дела хорошо, если платят. Плохо — если нет.');
  if (t.includes('нервный')) pool.push('Не спрашивай. Мне кажется, за мной следят. И за тобой, кстати, тоже.');
  if (t.includes('добрый')) pool.push('Держись, друг. Город жёсткий к таким, как мы.');
  if (t.includes('хитрый')) pool.push('Дела идут… скажем так, прибыльно. Не для всех.');
  if (t.includes('трусливый')) pool.push('Тише! Ты не слышал? Там наверху опять чистки.');
  if (t.includes('дерзкий')) pool.push('Отлично! Вчера послал корпоратского вербовщика прямо в канал.');
  if (t.includes('преданный')) pool.push('Работа — семья. Семья — работа. Всё просто.');
  if (t.includes('честный')) pool.push('Честно? Устал. Но кто я такой жаловаться.');
  if (!pool.length) pool.push('Нормально. Не жалуюсь.');
  if (npc.role === 'corp_worker') pool.push('Квартальный отчёт дожимаю. Если не сдам — премии не видать.');
  if (npc.role === 'punk') pool.push('Пока менты не нагрянули — всё отлично.');
  return npc.name + ': ' + pool[Math.floor(Math.random() * pool.length)];
}

function dlgRumor(npc) {
  const corps = G.city.corps;
  const c = corps[Math.floor(Math.random() * corps.length)];
  const pool = [
    'Говорят, ' + c.name + ' тестирует новую слежку. Весь центр в сенсорах.',
    'В ' + (G.city.squats[0] ? '«' + G.city.squats[0].name + '»' : 'сквоте') + ' видели фиксерa с тяжёлой сумкой. Говорят, там военные чипы.',
    'Рипер-доки подняли цены. Говорят, дефицит биогеля.',
    c.name + ' увольняет целый этаж. Люди в панике.',
    'Слышал про implanted-бары в дачных кварталах? Полиция закрывает глаза.',
    'На чёрном рынке датачипы ' + c.name + ' идут дороже обычного. Кто-то воюет за информацию.'
  ];
  return npc.name + ': ' + pool[Math.floor(Math.random() * pool.length)];
}

function dlgBribe(npc) {
  const p = G.player;
  if (p.credits < 500) { UI.log('Не хватает кредитов.', 'bad'); return; }
  p.credits -= 500;
  DLG.bribe += 500;
  UI.log('Ты положил 500 ₡ на стол. Итог: ' + DLG.bribe + ' ₡.');
  dlgShow('spy');
}

function dlgEspionage(npc) {
  const p = G.player;
  const corp = G.city.corps.find(c => c.id === npc.corp);
  let chance = 30 + DLG.bribe * 0.06;
  if (npc.traits.includes('жадный')) chance += 20;
  if (npc.traits.includes('преданный')) chance -= 25;
  if (npc.traits.includes('нервный')) chance += 10;
  if (npc.traits.includes('честный')) chance -= 15;
  if (npc.traits.includes('хитрый')) chance += 10;
  if (p.side === 'punk') chance += 10;
  chance += (playerImplant('neural') ? 15 : 0);
  chance = Math.max(5, Math.min(90, chance));

  const roll = Math.random() * 100;
  if (roll < chance) {
    const value = 300 + Math.floor(Math.random() * 600) + DLG.bribe;
    const chip = makeChip(npc.corp, corp ? corp.name : '???', value);
    addItem(chip);
    npc.compromised = true;
    adjustRep(npc.corp, -15);
    adjustRep('punks', 5);
    UI.log(npc.name + ' передал ' + chip.name + ' (ценность ' + value + ' ₡).', 'good');
    UI.log(corp ? corp.name + ': репутация -15.' : '', 'bad');
    return;
  }
  if (roll < chance - 25 || roll > 97) {
    UI.log(npc.name + ' в панике! Он кричит о помощи.', 'bad');
    adjustRep(npc.corp, -5);
    bumpWanted(1);
    if (typeof alertSecurity === 'function') alertSecurity(npc.map, npc.x, npc.y, 12);
    npc.hostile = false;
  } else {
    UI.log(npc.name + ' отказался: «Нет. Это слишком.»', 'bad');
  }
}

function dlgDeliverChip(npc) {
  const p = G.player;
  const chipIdx = p.inv.findIndex(it => it.kind === 'chip' && !it.delivered);
  if (chipIdx < 0) {
    UI.log('У тебя нет датачипов для сдачи.', 'bad');
    dlgShow('root');
    return;
  }
  const chip = p.inv[chipIdx];
  const mission = G.missions.find(m => m.state === 'ready' && m.type === 'deliver' && p.side === m.side);
  const bonus = mission ? 200 : 0;
  const pay = chipValue(chip) + bonus;
  p.credits += pay;
  p.inv.splice(chipIdx, 1);
  if (npc.role === 'fixer') adjustRep('punks', p.side === 'punk' ? 10 : 2);
  if (npc.role === 'handler') adjustRep(chip.corp, 10);
  if (mission) mission.state = 'done';
  UI.log('Сдано: ' + chip.name + '. Получено ' + pay + ' ₡.', 'good');
  checkMissions();
  dlgShow('root');
}

function dlgMissions(npc) {
  if (npc.role === 'fixer') return 'Работа простая: бьём по корпоратам. Данные, метки, кое-кто из их охраны. Оплата честная — половина сразу.';
  return 'Корпорации нужна грязная работа снаружи. Возврат имущества, аудит, ликвидации. Всё чисто по бумагам.';
}

function dlgAcceptMission(npc, m) {
  m.state = 'offered';
  m.giver = npc.id;
  UI.log('Новое задание: ' + m.title, 'good');
  UI.log(m.desc);
  UI.hud();
}

function dlgCompleteMission(npc, m) {
  m.state = 'done';
  G.player.credits += m.reward;
  if (m.side === 'punk') adjustRep('punks', 12); else adjustRep(G.city.hq ? G.city.hq.corp : 'c0', 12);
  if (m.repPenalty) adjustRep(m.repPenalty, -10);
  UI.log('Задание выполнено: ' + m.title + '. Награда: ' + m.reward + ' ₡.', 'good');
  checkMissions();
  dlgShow('root');
}
