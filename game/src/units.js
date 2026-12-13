// units.js — unit classes, roster creation and levelling.
export const CLASSES = {
  spearman: { label: 'Spearman', glyph: 'Sp', hp: 27, move: 5, atk: 10, def: 4, minRange: 1, maxRange: 1,
    blurb: 'Steady line-holder. +3 damage when countering.' },
  archer:   { label: 'Archer', glyph: 'Ar', hp: 21, move: 5, atk: 9, def: 2, minRange: 2, maxRange: 3,
    blurb: 'Longbow. Hills extend her range.' },
  knight:   { label: 'Knight', glyph: 'Kn', hp: 34, move: 6, atk: 12, def: 6, minRange: 1, maxRange: 1,
    blurb: 'Armoured charger. Huge move, huge hits.' },
  mage:     { label: 'Ember Mage', glyph: 'Mg', hp: 19, move: 5, atk: 13, def: 1, minRange: 1, maxRange: 2,
    blurb: 'Fire at range 1-2. Can mend an ally for 11.' },
  scout:    { label: 'Scout', glyph: 'Sc', hp: 23, move: 7, atk: 8, def: 3, minRange: 1, maxRange: 1,
    blurb: 'Fastest feet in the valley. Flanks hard.' },
  raider:   { label: 'Raider', glyph: 'Ra', hp: 24, move: 5, atk: 9, def: 3, minRange: 1, maxRange: 1, blurb: 'Ash-clan footman.' },
  bowman:   { label: 'Bowman', glyph: 'Bo', hp: 19, move: 5, atk: 8, def: 2, minRange: 2, maxRange: 3, blurb: 'Ash-clan bowman.' },
  brute:    { label: 'Brute', glyph: 'Br', hp: 38, move: 4, atk: 13, def: 5, minRange: 1, maxRange: 1, blurb: 'Slow, and hits like a falling gate.' },
  hexer:    { label: 'Hexer', glyph: 'Hx', hp: 18, move: 5, atk: 11, def: 1, minRange: 1, maxRange: 2, blurb: 'Cinder magic at range 1-2.' },
  warlord:  { label: 'Ash Warlord', glyph: 'WL', hp: 46, move: 5, atk: 14, def: 7, minRange: 1, maxRange: 1, blurb: 'The banner-burner himself.' },
};

let nextId = 1;
export function makeUnit(cls, side, name, x, y, level = 1) {
  const c = CLASSES[cls];
  const bonus = level - 1;
  return {
    id: nextId++, cls, side, name, x, y, level,
    maxHp: c.hp + bonus * 3, hp: c.hp + bonus * 3,
    move: c.move, atk: c.atk + bonus, def: c.def + Math.floor(bonus / 2),
    minRange: c.minRange, maxRange: c.maxRange,
    acted: false, xp: 0, kills: 0, boss: cls === 'warlord',
    drawX: x, drawY: y, flash: 0, lunge: 0, lungeDx: 0, lungeDy: 0,
  };
}

export function startingWarband() {
  return [
    makeUnit('knight', 'player', 'Ser Bram', 0, 0),
    makeUnit('spearman', 'player', 'Wren', 0, 0),
    makeUnit('archer', 'player', 'Tamsin', 0, 0),
    makeUnit('mage', 'player', 'Old Fen', 0, 0),
  ];
}

export function gainXp(unit, amount) {
  unit.xp += amount;
  let levelled = false;
  while (unit.xp >= 100) {
    unit.xp -= 100; unit.level++;
    unit.maxHp += 3; unit.hp = Math.min(unit.maxHp, unit.hp + 6);
    unit.atk += 1; if (unit.level % 2 === 0) unit.def += 1;
    levelled = true;
  }
  return levelled;
}

export function classBlurb(cls) { return CLASSES[cls].blurb; }
export function classLabel(cls) { return CLASSES[cls].label; }
