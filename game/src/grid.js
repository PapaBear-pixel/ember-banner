// grid.js — terrain, board geometry, movement ranges and pathfinding.
export const TERRAIN = {
  '.': { name: 'Plain',   cost: 1, def: 0, avoid: 0,  pass: true },
  'R': { name: 'Road',    cost: 1, def: 0, avoid: 0,  pass: true },
  'F': { name: 'Forest',  cost: 2, def: 2, avoid: 15, pass: true },
  'H': { name: 'Hill',    cost: 2, def: 1, avoid: 10, pass: true, rangeBonus: 1 },
  'V': { name: 'Village', cost: 1, def: 2, avoid: 10, pass: true, heal: 6 },
  'G': { name: 'Gate',    cost: 1, def: 2, avoid: 10, pass: true, seize: true },
  'B': { name: 'Bridge',  cost: 1, def: 0, avoid: 0,  pass: true },
  '~': { name: 'River',   cost: 99, def: 0, avoid: 0, pass: false },
  'M': { name: 'Crag',    cost: 99, def: 0, avoid: 0, pass: false },
};

export function parseMap(rows) {
  return { w: rows[0].length, h: rows.length, rows };
}
export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
  return TERRAIN[map.rows[y][x]];
}
export function tileKey(x, y) { return x + ',' + y; }
export function manhattan(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function unitAt(units, x, y) {
  return units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Enemies block passage; allies may be passed
// through but not stopped on. Returns Map key -> {x,y,cost,prev}.
export function movementRange(map, units, unit) {
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  const seen = new Map([[tileKey(unit.x, unit.y), start]]);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const t = terrainAt(map, nx, ny);
      if (!t || !t.pass) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = tileKey(nx, ny);
      if (!seen.has(k) || seen.get(k).cost > cost) {
        const node = { x: nx, y: ny, cost, prev: cur };
        seen.set(k, node);
        queue.push(node);
      }
    }
  }
  // Remove tiles occupied by allies (can pass, cannot stop).
  for (const [k, node] of seen) {
    const occ = unitAt(units, node.x, node.y);
    if (occ && occ !== unit) seen.delete(k);
  }
  return seen;
}

export function pathTo(range, x, y) {
  let node = range.get(tileKey(x, y));
  if (!node) return null;
  const path = [];
  while (node) { path.unshift({ x: node.x, y: node.y }); node = node.prev; }
  return path;
}

// Tiles a unit could strike from a given tile (range band, hill extends max).
export function attackTilesFrom(map, unit, x, y) {
  const t = terrainAt(map, x, y);
  const bonus = (t && t.rangeBonus && unit.maxRange > 1) ? t.rangeBonus : 0;
  const tiles = [];
  for (let dx = -unit.maxRange - bonus; dx <= unit.maxRange + bonus; dx++) {
    for (let dy = -unit.maxRange - bonus; dy <= unit.maxRange + bonus; dy++) {
      const d = Math.abs(dx) + Math.abs(dy);
      if (d >= unit.minRange && d <= unit.maxRange + bonus) {
        const tx = x + dx, ty = y + dy;
        if (tx >= 0 && ty >= 0 && tx < map.w && ty < map.h) tiles.push({ x: tx, y: ty });
      }
    }
  }
  return tiles;
}

// Union of attack tiles over every tile the unit can move to (threat overlay).
export function threatTiles(map, units, unit) {
  const range = movementRange(map, units, unit);
  const set = new Map();
  for (const node of range.values()) {
    for (const t of attackTilesFrom(map, unit, node.x, node.y)) {
      set.set(tileKey(t.x, t.y), t);
    }
  }
  return [...set.values()];
}

export function effectiveMaxRange(map, unit, x, y) {
  const t = terrainAt(map, x, y);
  return unit.maxRange + ((t && t.rangeBonus && unit.maxRange > 1) ? t.rangeBonus : 0);
}
export function inRange(map, attacker, ax, ay, target) {
  const d = Math.abs(ax - target.x) + Math.abs(ay - target.y);
  return d >= attacker.minRange && d <= effectiveMaxRange(map, attacker, ax, ay);
}
