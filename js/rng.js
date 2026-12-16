'use strict';

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class RNG {
  constructor(seed) {
    this.f = mulberry32(typeof seed === 'string' ? hashStr(seed) : (seed >>> 0));
  }
  next() { return this.f(); }
  range(a, b) { return a + this.f() * (b - a); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  pick(arr) { return arr[Math.floor(this.f() * arr.length)]; }
  chance(p) { return this.f() < p; }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.f() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}

const FIRST_NAMES = [
  'Кай', 'Рэй', 'Виктор', 'Ника', 'Юки', 'Мила', 'Декс', 'Ая', 'Лео', 'Зои',
  'Марк', 'Син', 'Эмма', 'Глеб', 'Хана', 'Кира', 'Джин', 'Алиса', 'Мей', 'Слава',
  'Тэм', 'Борис', 'Иви', 'Радик', 'Ноа', 'Лика', 'Осаму', 'Веста', 'Игнас', 'Дана'
];

const LAST_NAMES = [
  'Танака', 'Волков', 'Круз', 'Штейн', 'Оде', 'Морияма', 'Гарин', 'Бек', 'Сато', 'Ким',
  'Рид', 'Новак', 'Эстрада', 'Дорн', 'Лау', 'Пак', 'Веск', 'Юри', 'Хейз', 'Морозов'
];

const PUNK_NICKS = [
  'Глюк', 'Хекс', 'Байт', 'Ржавый', 'Нейрон', 'Вольт', 'Пиксель', 'Шрам',
  'Сайд', 'Барс', 'Мямля', 'Фаза', 'Крошка', 'Дым', 'Кислота', 'Вирус'
];

const CORP_PREFIX = ['Аро', 'Некс', 'Омни', 'Кайро', 'Вел', 'Хиро', 'Зен', 'Тесс', 'Мор', 'Сибер', 'Кронос', 'Люм'];
const CORP_SUFFIX = ['тек', 'корп', 'Индастриз', 'Дайн', 'Системс', 'Био', 'Динамика', 'Нетворкс', 'групп'];

const CORP_COLORS = ['#22e0e0', '#ff2bd6', '#ffd23c', '#7a5cff', '#57ff8a', '#ff7a3c'];

const BUILDING_WORDS = {
  office: ['Бизнес-центр', 'Плаза', 'Башня', 'Центр'],
  apartment: ['ЖК', 'Квартал', 'Дома', 'Гнездо'],
  factory: ['Завод', 'Фабрика', 'Цех', 'Комбинат'],
  squat: ['Заброшка', 'Сквот', 'Рушнина', 'Дыра'],
  club: ['Клуб', 'Подвал', 'Ангар'],
  bar: ['Бар', 'Кабак', 'Наливайка'],
  shop: ['Магазин', 'Лавка', 'Точка'],
  clinic: ['Клиника', 'Риппер-док', 'Лаборатория'],
  warehouse: ['Склад', 'Хаб', 'Депо'],
  corp_hq: ['Тауэр', 'Штаб-квартира', 'Шпиль', 'Цитадель']
};

const PLACE_WORDS = ['«Спарк»', '«Мираж»', '«Обсидиан»', '«Хром»', '«Азимут»', '«Дельта»', '«Голем»', '«Вспышка»', '«Титан»', '«Полночь»', '«Нео»', '«Кобальт»'];

function genPersonName(rng) {
  return rng.pick(FIRST_NAMES) + ' ' + rng.pick(LAST_NAMES);
}

function genNick(rng) {
  return rng.pick(PUNK_NICKS);
}

function genCorpName(rng) {
  return rng.pick(CORP_PREFIX) + rng.pick(CORP_SUFFIX);
}

function genBuildingName(rng, type) {
  const words = BUILDING_WORDS[type] || ['Место'];
  return rng.pick(words) + ' ' + rng.pick(PLACE_WORDS);
}
