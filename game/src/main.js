// main.js — game controller: screens, input, turn flow and animation.
import { parseMap, movementRange, pathTo, attackTilesFrom, threatTiles,
         inRange, tileKey, terrainAt, unitAt } from './grid.js';
import { makeUnit } from './units.js';
import { forecast, resolveCombat, applyHeal } from './combat.js';
import { chooseEnemyAction, bossShouldActivate } from './ai.js';
import { MAPS } from './maps.js';
import { newCampaign, settleBattle, healWarband, recruit, trainUnit,
         RECRUITS, campaignComplete, starRating } from './campaign.js';
import { drawBattle, drawTitle, drawCampaignScreen, drawEndScreen,
         drawHelp, LAYOUT, pxToTile } from './render.js';
import { sfx, toggleMute, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = parseInt(params.get('seed') || '7', 10) || 7;
function rng() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

const G = {
  screen: 'title', campaign: null, map: null, mapDef: null, units: [],
  phase: 'player', round: 1, selected: null, inspect: null, range: null,
  attackOverlay: [], hover: null, pathPreview: null, forecast: null,
  banner: null, floaters: [], log: [], buttons: [], hoverButton: null,
  showThreat: false, threat: [], activeUnit: null, anim: null,
  movedFrom: null, unitsLost: 0, help: false, permadeathChoice: false,
  endWon: false, endTitle: '', endText: '', endStars: 0, recruitOffer: null,
};

function log(msg) { G.log.push(msg); if (G.log.length > 30) G.log.shift(); }
function banner(text, sub, color, hold) {
  G.banner = { text, sub, color, start: performance.now(), hold: !!hold };
}
function floater(x, y, text, color) {
  G.floaters.push({ x, y, text, color, start: performance.now() });
}

// ---- screen / button setup ------------------------------------------------
function setButtons(list) { G.buttons = list; }
function titleButtons() {
  setButtons([
    { id: 'start', label: '▶  Begin the Campaign', x: 470, y: 470, w: 340, h: 54 },
    { id: 'permadeath', label: (G.permadeathChoice ? '☠ Permadeath: ON' : '☠ Permadeath: OFF'),
      x: 470, y: 538, w: 340, h: 46 },
    { id: 'help', label: 'How to Play', x: 545, y: 598, w: 190, h: 44 },
  ]);
}
function battleButtons() {
  const anyLeft = G.units.some(u => u.side === 'player' && u.hp > 0 && !u.acted);
  setButtons([
    { id: 'endTurn', label: 'End Turn  (E)', x: 18, y: 668, w: 220, h: 46,
      disabled: G.phase !== 'player' || !!G.anim },
    { id: 'wait', label: 'Wait', x: 18, y: 612, w: 104, h: 42,
      disabled: !G.selected || G.phase !== 'player' || !!G.anim },
    { id: 'threat', label: G.showThreat ? 'Threat: ON' : 'Threat (T)', x: 134, y: 612, w: 104, h: 42 },
    { id: 'help', label: '?', x: 204, y: 724, w: 34, h: 34 },
  ]);
  return anyLeft;
}
function campaignButtons() {
  const c = G.campaign;
  const wounded = c.warband.some(u => u.hp < u.maxHp);
  const offer = G.recruitOffer;
  setButtons([
    { id: 'nextBattle', label: '⚔  To Battle: ' + MAPS[c.mapIndex].name.split('. ')[1],
      x: 430, y: 640, w: 420, h: 56 },
    { id: 'healAll', label: 'Mend the warband (' +
        c.warband.filter(u => u.hp < u.maxHp).length * 25 + 'g)',
      x: 120, y: 556, w: 300, h: 46, disabled: !wounded || c.gold < 25 },
    { id: 'recruit', label: offer
        ? `Recruit ${offer.name} the ${offer.cls} (${offer.cost}g)` : 'Warband full',
      x: 470, y: 556, w: 340, h: 46,
      disabled: !offer || c.gold < (offer ? offer.cost : 0) || c.warband.length >= 6 },
    { id: 'train', label: 'Train weakest (90g)', x: 860, y: 556, w: 300, h: 46,
      disabled: c.gold < 90 },
  ]);
}
function endButtons(next) {
  setButtons(next
    ? [{ id: 'toCamp', label: 'Continue to Camp', x: 490, y: 500, w: 300, h: 54 }]
    : [{ id: 'restart', label: 'New Campaign', x: 490, y: 500, w: 300, h: 54 },
       { id: 'toTitle', label: 'Title Screen', x: 530, y: 568, w: 220, h: 46 }]);
}

// ---- battle setup ---------------------------------------------------------
function extraSpawns(map, spawns, count) {
  const out = [...spawns];
  const taken = new Set(spawns.map(s => tileKey(s[0], s[1])));
  let guard = 0;
  while (out.length < count && guard++ < 200) {
    const [bx, by] = spawns[out.length % spawns.length];
    for (const [dx, dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]) {
      const x = bx + dx, y = by + dy;
      const t = terrainAt(map, x, y);
      if (t && t.pass && !taken.has(tileKey(x, y))) {
        out.push([x, y]); taken.add(tileKey(x, y)); break;
      }
    }
  }
  return out;
}

function startBattle(mapIndex) {
  const def = MAPS[mapIndex];
  G.mapDef = def;
  G.map = parseMap(def.rows);
  const spawns = extraSpawns(G.map, def.playerSpawns, G.campaign.warband.length);
  G.units = [];
  G.campaign.warband.forEach((u, i) => {
    u.x = spawns[i][0]; u.y = spawns[i][1];
    u.drawX = u.x; u.drawY = u.y; u.acted = false; u.flash = 0; u.deathFade = 1;
    G.units.push(u);
  });
  const lvl = 1 + Math.floor(mapIndex / 2);
  for (const [cls, name, x, y] of def.enemies) {
    G.units.push(makeUnit(cls, 'enemy', name, x, y, cls === 'warlord' ? 3 : lvl));
  }
  G.phase = 'player'; G.round = 1; G.unitsLost = 0;
  G.selected = null; G.inspect = null; G.range = null; G.forecast = null;
  G.showThreat = false; G.anim = null; G.movedFrom = null;
  G.screen = 'battle';
  log(def.name + ' — ' + def.objectiveText + '.');
  banner('PLAYER PHASE', def.objectiveText, '#9fd0ff');
  sfx.phase();
  battleButtons();
}

function refreshThreat() {
  G.threat = [];
  for (const u of G.units) {
    if (u.side === 'enemy' && u.hp > 0) G.threat.push(...threatTiles(G.map, G.units, u));
  }
}

function selectUnit(u) {
  G.selected = u; G.inspect = u; G.forecast = null; G.movedFrom = null;
  G.range = movementRange(G.map, G.units, u);
  const overlay = new Map();
  for (const node of G.range.values()) {
    for (const t of attackTilesFrom(G.map, u, node.x, node.y)) {
      const occ = unitAt(G.units, t.x, t.y);
      if (occ && occ.side === 'enemy') overlay.set(tileKey(t.x, t.y), t);
    }
  }
  G.attackOverlay = [...overlay.values()];
  sfx.select();
  battleButtons();
}
function clearSelection() {
  G.selected = null; G.range = null; G.attackOverlay = [];
  G.pathPreview = null; G.forecast = null; G.movedFrom = null;
  battleButtons();
}

function targetsFrom(u, x, y) {
  return G.units.filter(e => e.hp > 0 && e.side !== u.side && inRange(G.map, u, x, y, e));
}
function healTargetsFrom(u, x, y) {
  if (u.cls !== 'mage') return [];
  return G.units.filter(a => a.hp > 0 && a !== u && a.side === u.side &&
    a.hp < a.maxHp && Math.abs(a.x - x) + Math.abs(a.y - y) <= 2);
}

// After moving (or choosing to stay), show strike options from this tile.
function offerActions(u) {
  G.range = new Map([[tileKey(u.x, u.y), { x: u.x, y: u.y, cost: 0, prev: null }]]);
  G.attackOverlay = targetsFrom(u, u.x, u.y).map(e => ({ x: e.x, y: e.y }));
  const heals = healTargetsFrom(u, u.x, u.y);
  if (G.attackOverlay.length) log(u.name + ' can strike — click a red enemy for the forecast.');
  else if (heals.length) log(u.name + ' can mend a wounded ally — click them.');
  else log(u.name + ' holds position.');
  battleButtons();
}

function finishUnit(u) {
  u.acted = true;
  if (G.activeUnit === u) G.activeUnit = null;
  clearSelection();
  if (checkBattleEnd()) return;
  if (!G.units.some(p => p.side === 'player' && p.hp > 0 && !p.acted)) {
    startEnemyPhase();
  }
}

// ---- animation queue ------------------------------------------------------
// Steps run one at a time; each has update(dt)->done.
function runAnim(steps, onDone) {
  G.anim = { steps, index: 0, onDone };
}
function updateAnim(dt) {
  if (!G.anim) return;
  const step = G.anim.steps[G.anim.index];
  if (!step) {
    const done = G.anim.onDone;
    G.anim = null;
    if (done) done();
    return;
  }
  if (step(dt)) G.anim.index++;
}
function moveStep(unit, path) {
  let seg = 0, prog = 0;
  return (dt) => {
    if (seg >= path.length - 1) { unit.drawX = unit.x; unit.drawY = unit.y; return true; }
    prog += dt / 130;
    while (prog >= 1 && seg < path.length - 1) { prog -= 1; seg++; }
    const a = path[seg], b = path[Math.min(seg + 1, path.length - 1)];
    unit.drawX = a.x + (b.x - a.x) * Math.min(1, prog);
    unit.drawY = a.y + (b.y - a.y) * Math.min(1, prog);
    if (seg >= path.length - 1) { unit.drawX = unit.x; unit.drawY = unit.y; return true; }
    return false;
  };
}
function pauseStep(ms) {
  let left = ms;
  return (dt) => { left -= dt; return left <= 0; };
}
function lungeStep(unit, target) {
  let t = 0;
  const dx = Math.sign(target.x - unit.x) * 16;
  const dy = Math.sign(target.y - unit.y) * 16;
  return (dt) => {
    t += dt / 260;
    const k = Math.sin(Math.min(1, t) * Math.PI);
    unit.lungeDx = dx * k; unit.lungeDy = dy * k;
    if (t >= 1) { unit.lungeDx = 0; unit.lungeDy = 0; return true; }
    return false;
  };
}

// Strike with animation + floating text, then call done().
function animatedStrike(attacker, defender, done) {
  const events = resolveCombat(G.map, G.units, attacker, defender, rng);
  const steps = [lungeStep(attacker, defender)];
  let applied = false;
  steps.push((dt) => {
    if (!applied) {
      applied = true;
      for (const ev of events) {
        if (ev.type === 'hit' || ev.type === 'counter') {
          floater(ev.x, ev.y, '-' + ev.amount, ev.unit.side === 'player' ? '#ff9a7a' : '#ffd94d');
          ev.unit.flash = 0.9;
          sfx.hit();
          log(attacker.name + (ev.type === 'counter' ? ' takes a counter for ' : ' hits ' +
            defender.name + ' for ') + ev.amount + '.');
        } else if (ev.type === 'miss') {
          floater(ev.x, ev.y, 'MISS', '#cfd8e3');
          sfx.miss();
          log(ev.unit.name + ' dodges the blow!');
        } else if (ev.type === 'death') {
          floater(ev.x, ev.y, '☠ ' + ev.unit.name, '#ff7a5c');
          ev.unit.deathFade = 1;
          sfx.death();
          log(ev.unit.name + ' has fallen.');
          if (ev.unit.side === 'player') G.unitsLost++;
        } else if (ev.type === 'level') {
          floater(ev.x, ev.y, 'LEVEL UP!', '#9fe870');
          sfx.level();
          log(ev.unit.name + ' reaches level ' + ev.unit.level + '!');
        }
      }
    }
    return true;
  });
  steps.push(pauseStep(420));
  runAnim(steps, done);
}

// ---- turn flow ------------------------------------------------------------
function startEnemyPhase() {
  if (checkBattleEnd()) return;
  clearSelection();
  G.phase = 'enemy';
  banner('ENEMY PHASE', 'The Ash-clan moves…', '#ff9a7a');
  sfx.enemyPhase();
  battleButtons();
  const queue = G.units.filter(u => u.side === 'enemy' && u.hp > 0);
  const next = () => {
    if (checkBattleEnd()) return;
    const u = queue.shift();
    if (!u) { startPlayerPhase(); return; }
    if (u.hp <= 0) { next(); return; }
    G.activeUnit = u; G.inspect = u;
    if (u.boss && !bossShouldActivate(G.map, G.units, u)) {
      log(u.name + ' waits upon the gate.');
      runAnim([pauseStep(240)], next);
      return;
    }
    const action = chooseEnemyAction(G.map, G.units, u);
    const range = movementRange(G.map, G.units, u);
    const path = pathTo(range, action.x, action.y) || [{ x: u.x, y: u.y }];
    u.x = action.x; u.y = action.y;
    sfx.move();
    runAnim([moveStep(u, path), pauseStep(140)], () => {
      if (action.target && action.target.hp > 0) {
        animatedStrike(u, action.target, next);
      } else next();
    });
  };
  runAnim([pauseStep(650)], next);
}

function startPlayerPhase() {
  G.round++;
  if (G.mapDef.objective === 'survive' && G.round > G.mapDef.surviveTurns) {
    endBattle(true, 'The village still stands. Reinforcements crest the hill and the raiders scatter.');
    return;
  }
  G.phase = 'player';
  G.activeUnit = null;
  for (const u of G.units) {
    if (u.side !== 'player' || u.hp <= 0) continue;
    u.acted = false;
    const t = terrainAt(G.map, u.x, u.y);
    if (t && t.heal && u.hp < u.maxHp) {
      const healed = Math.min(t.heal, u.maxHp - u.hp);
      u.hp += healed;
      floater(u.x, u.y, '+' + healed, '#9fe870');
      log(u.name + ' mends in the village (+' + healed + ' HP).');
    }
  }
  banner('PLAYER PHASE', 'Round ' + G.round, '#9fd0ff');
  sfx.phase();
  refreshThreat();
  battleButtons();
}

function checkBattleEnd() {
  if (G.screen !== 'battle') return true;
  const playersAlive = G.units.some(u => u.side === 'player' && u.hp > 0);
  const enemiesAlive = G.units.some(u => u.side === 'enemy' && u.hp > 0);
  const bossAlive = G.units.some(u => u.boss && u.hp > 0);
  const seized = G.mapDef.objective === 'seize' && G.units.some(u =>
    u.side === 'player' && u.hp > 0 &&
    (terrainAt(G.map, u.x, u.y) || {}).seize);
  if (!playersAlive) {
    endBattle(false, 'The warband is broken and the banner falls into the ash.');
    return true;
  }
  if (seized) { endBattle(true, 'The gate is yours — the far bank is safe.'); return true; }
  if (G.mapDef.objective === 'boss' && !bossAlive) {
    endBattle(true, 'Kargath falls. The Ash-clan breaks and runs, and the valley breathes again.');
    return true;
  }
  if (G.mapDef.objective === 'rout' && !enemiesAlive) {
    endBattle(true, 'The field is yours. Not one raider remains standing.');
    return true;
  }
  return false;
}

function endBattle(won, text) {
  G.anim = null;
  const stars = won ? starRating(G.mapDef, G.round, G.unitsLost) : 0;
  settleBattle(G.campaign, G.mapDef, G.round, G.unitsLost, won);
  G.screen = 'end';
  G.endWon = won;
  G.endStars = stars;
  if (won && campaignComplete(G.campaign)) {
    G.endTitle = 'THE VALLEY IS FREE';
    G.endText = text + ' Five battles, ' + G.campaign.totalRounds +
      ' rounds, and the Ember Banner still flies.';
    sfx.victory();
    endButtons(false);
  } else if (won) {
    G.endTitle = 'VICTORY';
    G.endText = text + ' Spoils: ' + G.mapDef.gold + ' gold. Rounds: ' + G.round +
      (G.unitsLost ? '. Fallen: ' + G.unitsLost + '.' : '. No one fell.');
    sfx.victory();
    endButtons(true);
  } else {
    G.endTitle = 'DEFEAT';
    G.endText = text;
    sfx.defeat();
    endButtons(false);
  }
}

// ---- input ----------------------------------------------------------------
function buttonAt(px, py) {
  const list = G.help ? G.buttons.filter(b => b.id === 'closeHelp') : G.buttons;
  return list.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
}

function onButton(id) {
  if (id === 'help') {
    G.help = true;
    G.buttons = [...G.buttons, { id: 'closeHelp', label: 'Close', x: 540, y: 726, w: 200, h: 44 }];
    return;
  }
  if (id === 'closeHelp') {
    G.help = false;
    G.buttons = G.buttons.filter(b => b.id !== 'closeHelp');
    return;
  }
  if (G.screen === 'title') {
    if (id === 'start') {
      G.campaign = newCampaign(G.permadeathChoice);
      seed = (Date.now() % 100000) + 7;
      startBattle(0);
    } else if (id === 'permadeath') {
      G.permadeathChoice = !G.permadeathChoice;
      titleButtons();
    }
  } else if (G.screen === 'battle') {
    if (id === 'endTurn' && G.phase === 'player' && !G.anim) startEnemyPhase();
    else if (id === 'wait' && G.selected) finishUnit(G.selected);
    else if (id === 'threat') {
      G.showThreat = !G.showThreat;
      if (G.showThreat) refreshThreat();
      battleButtons();
    }
  } else if (G.screen === 'campaign') {
    const c = G.campaign;
    if (id === 'nextBattle') startBattle(c.mapIndex);
    else if (id === 'healAll') { if (healWarband(c)) sfx.heal(); campaignButtons(); }
    else if (id === 'recruit') {
      if (G.recruitOffer && recruit(c, G.recruitOffer)) {
        sfx.coin();
        G.recruitOffer = RECRUITS.find(r => !c.warband.some(u => u.name === r.name)) || null;
      }
      campaignButtons();
    } else if (id === 'train') {
      const weakest = [...c.warband].sort((a, b) => (a.atk + a.level) - (b.atk + b.level))[0];
      if (weakest && trainUnit(c, weakest)) sfx.level();
      campaignButtons();
    }
  } else if (G.screen === 'end') {
    if (id === 'toCamp') {
      G.screen = 'campaign';
      G.recruitOffer = RECRUITS.find(r => !G.campaign.warband.some(u => u.name === r.name)) || null;
      campaignButtons();
    } else if (id === 'restart') {
      G.campaign = newCampaign(G.permadeathChoice);
      startBattle(0);
    } else if (id === 'toTitle') {
      G.screen = 'title';
      titleButtons();
    }
  }
}

function onBoardClick(tilePos) {
  if (G.screen !== 'battle' || G.phase !== 'player' || G.anim || !tilePos) return;
  const clicked = unitAt(G.units, tilePos.x, tilePos.y);
  // Confirm a forecast by clicking the same enemy again.
  if (G.forecast && clicked === G.forecast.defender) {
    const { attacker, defender } = G.forecast;
    G.forecast = null;
    G.activeUnit = attacker;
    animatedStrike(attacker, defender, () => finishUnit(attacker));
    return;
  }
  G.forecast = null;
  if (G.selected) {
    const u = G.selected;
    // Strike an enemy in range from the current tile.
    if (clicked && clicked.side === 'enemy' && inRange(G.map, u, u.x, u.y, clicked)) {
      G.forecast = { attacker: u, defender: clicked,
        data: forecast(G.map, G.units, u, u.x, u.y, clicked) };
      sfx.select();
      return;
    }
    // Mend an ally (mage).
    if (clicked && clicked.side === 'player' && clicked !== u &&
        healTargetsFrom(u, u.x, u.y).includes(clicked)) {
      const amount = applyHeal(u, clicked);
      floater(clicked.x, clicked.y, '+' + amount, '#9fe870');
      sfx.heal();
      log(u.name + ' mends ' + clicked.name + ' (+' + amount + ' HP).');
      runAnim([pauseStep(380)], () => finishUnit(u));
      return;
    }
    // Move to a highlighted tile.
    if (!G.movedFrom && G.range && G.range.has(tileKey(tilePos.x, tilePos.y)) &&
        !(tilePos.x === u.x && tilePos.y === u.y)) {
      const path = pathTo(G.range, tilePos.x, tilePos.y);
      G.movedFrom = { x: u.x, y: u.y };
      u.x = tilePos.x; u.y = tilePos.y;
      G.pathPreview = null;
      sfx.move();
      runAnim([moveStep(u, path)], () => {
        if (checkBattleEnd()) return;
        offerActions(u);
      });
      return;
    }
    // Clicking the selected unit itself: stay and act from here.
    if (clicked === u && !G.movedFrom) {
      G.movedFrom = { x: u.x, y: u.y };
      offerActions(u);
      return;
    }
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) {
    selectUnit(clicked);
  } else if (clicked) {
    G.inspect = clicked;
    if (!G.selected) clearSelection();
  } else if (!G.movedFrom) {
    clearSelection();
    G.inspect = null;
  }
}

canvas.addEventListener('click', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (LAYOUT.W / rect.width);
  const py = (ev.clientY - rect.top) * (LAYOUT.H / rect.height);
  const b = buttonAt(px, py);
  if (b && !b.disabled) { onButton(b.id); return; }
  if (G.help) return;
  if (G.screen === 'battle' && G.map) onBoardClick(pxToTile(px, py, G.map));
});
canvas.addEventListener('mousemove', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const px = (ev.clientX - rect.left) * (LAYOUT.W / rect.width);
  const py = (ev.clientY - rect.top) * (LAYOUT.H / rect.height);
  const b = buttonAt(px, py);
  G.hoverButton = b ? b.id : null;
  if (G.screen === 'battle' && G.map) {
    G.hover = pxToTile(px, py, G.map);
    if (G.hover) {
      const u = unitAt(G.units, G.hover.x, G.hover.y);
      if (u && !G.selected) G.inspect = u;
    }
    if (G.selected && !G.movedFrom && G.range && G.hover &&
        G.range.has(tileKey(G.hover.x, G.hover.y))) {
      G.pathPreview = pathTo(G.range, G.hover.x, G.hover.y);
    } else G.pathPreview = null;
  }
});
window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'm') { log(toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (G.screen !== 'battle') return;
  if (k === 'escape') {
    if (G.help) { onButton('closeHelp'); return; }
    if (G.forecast) { G.forecast = null; return; }
    if (G.selected && G.movedFrom) {
      // Take the move back.
      G.selected.x = G.movedFrom.x; G.selected.y = G.movedFrom.y;
      G.selected.drawX = G.selected.x; G.selected.drawY = G.selected.y;
      selectUnit(G.selected);
    } else clearSelection();
  } else if (k === 'e' && G.phase === 'player' && !G.anim) {
    startEnemyPhase();
  } else if (k === 't') {
    G.showThreat = !G.showThreat;
    if (G.showThreat) refreshThreat();
    battleButtons();
  } else if (k === ' ' && G.selected) {
    ev.preventDefault();
    finishUnit(G.selected);
  }
});

// ---- deterministic screenshot scenes (?shot=...&seed=N) --------------------
function place(u, x, y, hp) {
  u.x = x; u.y = y; u.drawX = x; u.drawY = y;
  if (hp) u.hp = hp;
}
function setupShot() {
  G.campaign = newCampaign(false);
  if (SHOT === 'campaign') {
    const c = G.campaign;
    c.mapIndex = 2; c.gold = 340; c.stars = [3, 2];
    c.warband[0].level = 3; c.warband[0].kills = 4; c.warband[0].hp = 22;
    c.warband[1].level = 2; c.warband[1].kills = 2;
    c.warband[2].level = 3; c.warband[2].kills = 5; c.warband[2].hp = 14;
    c.warband[3].level = 2; c.warband[3].kills = 1;
    c.warband.push(makeUnit('scout', 'player', 'Pell', 0, 0, 2));
    c.warband[4].kills = 2;
    G.screen = 'campaign';
    G.recruitOffer = RECRUITS[1];
    campaignButtons();
    return;
  }
  startBattle(SHOT === 'range' ? 0 : 1);
  G.banner = null;
  const [knight, spear, archer, mage] = G.units.filter(u => u.side === 'player');
  const foes = G.units.filter(u => u.side === 'enemy');
  if (SHOT === 'battle') {
    G.round = 3;
    place(knight, 7, 4, 26); place(spear, 6, 5, 19);
    place(archer, 5, 5); place(mage, 5, 3, 15);
    spear.acted = true;
    place(foes[0], 9, 4, 13);            // raider Dreg, wounded
    place(foes[3], 10, 5, 30);           // brute Hulda
    G.inspect = knight;
    log('Round 3, player phase. Wren holds the bridge; Ser Bram can strike Dreg.');
  } else if (SHOT === 'range') {
    G.round = 2;
    place(archer, 2, 3);                 // on the hill: range 2-4
    place(knight, 4, 5); place(spear, 3, 6, 21); place(mage, 2, 5);
    place(foes[0], 8, 4); place(foes[2], 9, 5, 16);
    selectUnit(archer);
    log('Tamsin on the hill: blue is movement, red is where her arrows reach.');
  } else if (SHOT === 'forecast') {
    G.round = 4;
    place(knight, 8, 4, 24); place(spear, 9, 5, 17);
    place(archer, 6, 5); place(mage, 6, 3, 13);
    const brute = foes[3];
    place(brute, 9, 4, 21);
    knight.level = 2; knight.atk += 1;
    G.selected = knight; G.inspect = knight;
    G.movedFrom = { x: knight.x, y: knight.y };
    offerActions(knight);
    G.forecast = { attacker: knight, defender: brute,
      data: forecast(G.map, G.units, knight, knight.x, knight.y, brute) };
    log('Ser Bram sizes up Hulda — flanked by Wren, the forecast favours him.');
  }
  battleButtons();
}

// ---- main loop --------------------------------------------------------------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;
  updateAnim(dt);
  for (const u of G.units) {
    if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 350);
    if (u.hp <= 0 && (u.deathFade ?? 0) > 0) {
      u.deathFade = Math.max(0, u.deathFade - dt / 900);
    }
  }
  G.floaters = G.floaters.filter(f => now - f.start < 1150);
  if (G.screen === 'title') drawTitle(ctx, G, now);
  else if (G.screen === 'battle') drawBattle(ctx, G, now);
  else if (G.screen === 'campaign') drawCampaignScreen(ctx, G, now);
  else if (G.screen === 'end') drawEndScreen(ctx, G, now);
  if (G.help) drawHelp(ctx, G);
  requestAnimationFrame(frame);
}

if (SHOT) setupShot();
else { G.screen = 'title'; titleButtons(); }
requestAnimationFrame(frame);
