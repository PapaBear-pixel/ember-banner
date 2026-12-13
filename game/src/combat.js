// combat.js — damage forecasts and strike resolution.
import { terrainAt, inRange, manhattan } from './grid.js';
import { gainXp } from './units.js';

// Flanking: +2 damage if another ally of the attacker stands beside the target.
export function flankBonus(units, attacker, defender) {
  const allyBeside = units.some(u =>
    u.hp > 0 && u !== attacker && u.side === attacker.side &&
    manhattan(u, defender) === 1);
  return allyBeside ? (attacker.cls === 'scout' ? 4 : 2) : 0;
}

export function strikeDamage(map, units, attacker, ax, ay, defender, isCounter) {
  const t = terrainAt(map, defender.x, defender.y);
  let dmg = attacker.atk - defender.def - (t ? t.def : 0);
  dmg += flankBonus(units, attacker, defender);
  if (isCounter && attacker.cls === 'spearman') dmg += 3;
  return Math.max(1, dmg);
}

export function hitChance(map, defender) {
  const t = terrainAt(map, defender.x, defender.y);
  return 92 - (t ? t.avoid : 0);
}

// Full forecast shown before the player commits: both blows, hit chances,
// and whether either side dies.
export function forecast(map, units, attacker, ax, ay, defender) {
  const dmg = strikeDamage(map, units, attacker, ax, ay, defender, false);
  const hit = hitChance(map, defender);
  const canCounter = inRange(map, defender, defender.x, defender.y,
    { x: ax, y: ay });
  const counterDmg = canCounter
    ? strikeDamage(map, units, defender, defender.x, defender.y,
        { ...attacker, x: ax, y: ay }, true)
    : 0;
  return {
    dmg, hit, canCounter,
    counterDmg, counterHit: canCounter ? hitChance(map, { x: ax, y: ay }) : 0,
    kills: dmg >= defender.hp,
    diesToCounter: canCounter && dmg < defender.hp && counterDmg >= attacker.hp,
    flank: flankBonus(units, attacker, defender),
    terrainDef: (terrainAt(map, defender.x, defender.y) || {}).def || 0,
  };
}

// Resolve one exchange. rng() in [0,1). Returns event list for animation:
// {type:'hit'|'miss'|'counter'|'death'|'level', unit, amount, x, y}
export function resolveCombat(map, units, attacker, defender, rng) {
  const events = [];
  const f = forecast(map, units, attacker, attacker.x, attacker.y, defender);
  const swing = (from, to, dmg, hit, isCounter) => {
    if (rng() * 100 < hit) {
      to.hp = Math.max(0, to.hp - dmg);
      events.push({ type: isCounter ? 'counter' : 'hit', unit: to, amount: dmg, x: to.x, y: to.y });
      if (to.hp === 0) {
        events.push({ type: 'death', unit: to, x: to.x, y: to.y });
        from.kills++;
      }
    } else {
      events.push({ type: 'miss', unit: to, amount: 0, x: to.x, y: to.y });
    }
  };
  swing(attacker, defender, f.dmg, f.hit, false);
  if (defender.hp > 0 && f.canCounter) {
    swing(defender, attacker, f.counterDmg, f.counterHit, true);
  }
  // Experience: fighting teaches, killing teaches more.
  if (attacker.side === 'player' && attacker.hp > 0) {
    if (gainXp(attacker, defender.hp === 0 ? 55 : 28)) {
      events.push({ type: 'level', unit: attacker, x: attacker.x, y: attacker.y });
    }
  }
  if (defender.side === 'player' && defender.hp > 0) {
    if (gainXp(defender, attacker.hp === 0 ? 55 : 20)) {
      events.push({ type: 'level', unit: defender, x: defender.x, y: defender.y });
    }
  }
  return events;
}

export function healAmount(healer) { return 11; }
export function applyHeal(healer, target) {
  const amount = Math.min(healAmount(healer), target.maxHp - target.hp);
  target.hp += amount;
  if (healer.side === 'player') gainXp(healer, 25);
  return amount;
}
