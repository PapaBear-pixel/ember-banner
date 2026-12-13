// ai.js — enemy decision-making: pick the tile and target that hurt most
// while standing somewhere defensible.
import { movementRange, terrainAt, inRange, manhattan } from './grid.js';
import { forecast } from './combat.js';

// Score one candidate: move to (x,y), optionally strike target.
function scoreOption(map, units, unit, x, y, target) {
  const t = terrainAt(map, x, y);
  let score = (t ? t.def * 2.2 + t.avoid * 0.08 : 0);
  if (target) {
    const f = forecast(map, units, unit, x, y, target);
    score += f.dmg * (f.hit / 100) * 3;
    if (f.kills) score += 60;                       // finish the wounded
    if (target.hp <= f.dmg + 4) score += 12;        // focus weak units
    if (target.cls === 'mage' || target.cls === 'archer') score += 6;
    score -= f.counterDmg * (f.counterHit / 100) * 1.6;
    if (f.diesToCounter) score -= 45;
  } else {
    // No target in reach: advance on the nearest foe, prefer cover.
    const foes = units.filter(u => u.hp > 0 && u.side !== unit.side);
    const nearest = Math.min(...foes.map(f => manhattan({ x, y }, f)));
    score -= nearest * 2.4;
    // Ranged units keep a little distance rather than hugging the line.
    if (unit.minRange > 1 && nearest < 2) score -= 8;
  }
  return score;
}

// Returns {x, y, target|null} — where to move and whom to strike.
export function chooseEnemyAction(map, units, unit) {
  const range = movementRange(map, units, unit);
  const foes = units.filter(u => u.hp > 0 && u.side !== unit.side);
  let best = null;
  for (const node of range.values()) {
    const idle = scoreOption(map, units, unit, node.x, node.y, null);
    if (!best || idle > best.score) {
      best = { x: node.x, y: node.y, target: null, score: idle };
    }
    for (const foe of foes) {
      if (!inRange(map, unit, node.x, node.y, foe)) continue;
      const s = scoreOption(map, units, unit, node.x, node.y, foe);
      if (s > best.score) best = { x: node.x, y: node.y, target: foe, score: s };
    }
  }
  return best;
}

// Bosses hold their ground until a foe comes close, then hunt.
export function bossShouldActivate(map, units, boss) {
  const foes = units.filter(u => u.hp > 0 && u.side !== boss.side);
  return foes.some(f => manhattan(boss, f) <= 6) || boss.hp < boss.maxHp;
}
