'use strict';

const WEAPONS = {
  fists: { name: 'Кулаки', dmg: [2, 5], range: 1.2, cd: 0.45, melee: true },
  knife: { name: 'Нож «Клык»', dmg: [6, 10], range: 1.3, cd: 0.4, melee: true, price: 150 },
  katana: { name: 'Катана «Хи-но-Тора»', dmg: [14, 22], range: 1.4, cd: 0.55, melee: true, price: 900 },
  pistol: { name: 'Пистолет «Юнит-7»', dmg: [8, 14], range: 7, cd: 0.5, price: 400, ammo: true },
  smg: { name: 'ПП «Шершень»', dmg: [5, 9], range: 6, cd: 0.16, price: 1200, ammo: true },
  shotgun: { name: 'Дробовик «Гроза»', dmg: [16, 30], range: 4, cd: 0.9, price: 1800, ammo: true },
  laser: { name: 'Лазер «Молния-К»', dmg: [18, 26], range: 9, cd: 0.7, price: 3500, ammo: true }
};

const WEAPON_KEYS = ['fists', 'knife', 'katana', 'pistol', 'smg', 'shotgun', 'laser'];

const IMPLANTS = {
  dermal: { name: 'Дермальная броня', desc: '+30 брони', price: 1500, armor: 30 },
  reflex: { name: 'Рефлекс-бустер', desc: '+25% к скорости', price: 1200, speed: 1.25 },
  optics: { name: 'Оптика «Кироши»', desc: 'Дальше видно на миникарте и в бою', price: 900, sight: 1.3 },
  neural: { name: 'Нейрочип', desc: '+30% к взлому и шпионажу', price: 1400, hack: 0.3 },
  wolverine: { name: 'Клинки «Волчок»', desc: '+8 урона в ближнем бою', price: 1600, melee: 8 },
  titan: { name: 'Позвоночник «Титан»', desc: '+60 брони', price: 3200, armor: 60 }
};

const MEDKIT = { name: 'Аптечка', heal: 40 };
const SPRAY = { name: 'Баллон краски' };
const CELL_PACK = { name: 'Энергоячейки ×20', ammo: 20 };

const SHOP_STOCK = [
  { key: 'knife', kind: 'weapon', price: 150 },
  { key: 'pistol', kind: 'weapon', price: 400 },
  { key: 'smg', kind: 'weapon', price: 1200 },
  { key: 'medkit', kind: 'item', price: 80 },
  { key: 'cells', kind: 'item', price: 60 }
];

const BACK_ALLEY_STOCK = [
  { key: 'katana', kind: 'weapon', price: 900 },
  { key: 'shotgun', kind: 'weapon', price: 1800 },
  { key: 'laser', kind: 'weapon', price: 3500 },
  { key: 'medkit', kind: 'item', price: 60 },
  { key: 'spray', kind: 'item', price: 40 }
];

const CLINIC_STOCK = [
  { key: 'dermal', kind: 'implant', price: 1500 },
  { key: 'reflex', kind: 'implant', price: 1200 },
  { key: 'optics', kind: 'implant', price: 900 },
  { key: 'neural', kind: 'implant', price: 1400 },
  { key: 'wolverine', kind: 'implant', price: 1600 },
  { key: 'titan', kind: 'implant', price: 3200 },
  { key: 'medkit', kind: 'item', price: 80 }
];

function makeChip(corpId, corpName, value) {
  return { kind: 'chip', name: 'Датачип ' + corpName, corp: corpId, value: value };
}

function chipValue(chip) {
  return chip.value || 300;
}

function itemName(it) {
  if (it.kind === 'chip') return it.name;
  if (it.key === 'medkit') return MEDKIT.name;
  if (it.key === 'spray') return SPRAY.name;
  if (it.key === 'cells') return CELL_PACK.name;
  return it.key;
}
