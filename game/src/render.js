// render.js — all canvas drawing: board, terrain, units, overlays, panels.
import { terrainAt, tileKey } from './grid.js';
import { classLabel, classBlurb, CLASSES } from './units.js';
import { MAPS } from './maps.js';
import { totalStars } from './campaign.js';

export const LAYOUT = { boardX: 276, boardY: 70, tile: 68, panelW: 256, W: 1280, H: 800 };
const { boardX, boardY, tile } = LAYOUT;

export function tileToPx(x, y) {
  return { px: boardX + x * tile, py: boardY + y * tile };
}
export function pxToTile(px, py, map) {
  const x = Math.floor((px - boardX) / tile);
  const y = Math.floor((py - boardY) / tile);
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
  return { x, y };
}

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

const TILE_COLORS = {
  '.': ['#7da453', '#749c4c'], 'R': ['#b59a68', '#ab905e'],
  'F': ['#4d7a3a', '#466f34'], 'H': ['#9aa05e', '#8f9556'],
  'V': ['#a8a05e', '#9d9556'], 'G': ['#8d8578', '#817a6d'],
  'B': ['#9a7a52', '#8f7049'], '~': ['#3d6f9e', '#376691'],
  'M': ['#6e6a63', '#625e57'],
};

function drawTerrainTile(ctx, code, x, y, t) {
  const { px, py } = tileToPx(x, y);
  const [a, b] = TILE_COLORS[code] || TILE_COLORS['.'];
  ctx.fillStyle = (x + y) % 2 === 0 ? a : b;
  ctx.fillRect(px, py, tile, tile);
  const r = hash2(x, y);
  if (code === '.' || code === 'R') {
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 3; i++) {
      const gx = px + 8 + hash2(x * 3 + i, y) * (tile - 16);
      const gy = py + 8 + hash2(x, y * 3 + i) * (tile - 16);
      ctx.fillRect(gx, gy, 3, 6);
    }
  } else if (code === 'F') {
    for (let i = 0; i < 3; i++) {
      const tx = px + 14 + hash2(x + i * 7, y) * (tile - 28);
      const ty = py + 16 + hash2(x, y + i * 7) * (tile - 26);
      ctx.fillStyle = '#5a4230';
      ctx.fillRect(tx - 2, ty + 8, 4, 8);
      ctx.fillStyle = i === 1 ? '#2f5d2a' : '#386b31';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 14); ctx.lineTo(tx - 11, ty + 10); ctx.lineTo(tx + 11, ty + 10);
      ctx.closePath(); ctx.fill();
    }
  } else if (code === 'H') {
    ctx.fillStyle = 'rgba(90,80,50,0.55)';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + tile - 12);
    ctx.lineTo(px + tile / 2, py + 14 + r * 8);
    ctx.lineTo(px + tile - 8, py + tile - 12);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,230,0.8)';
    ctx.beginPath();
    ctx.moveTo(px + tile / 2 - 7, py + 24 + r * 8);
    ctx.lineTo(px + tile / 2, py + 14 + r * 8);
    ctx.lineTo(px + tile / 2 + 7, py + 24 + r * 8);
    ctx.closePath(); ctx.fill();
  } else if (code === '~') {
    ctx.strokeStyle = 'rgba(200,230,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = py + 18 + i * 26 + Math.sin(t / 600 + x + i) * 3;
      ctx.beginPath();
      ctx.moveTo(px + 8, wy);
      ctx.quadraticCurveTo(px + tile / 2, wy - 6, px + tile - 8, wy);
      ctx.stroke();
    }
  } else if (code === 'V') {
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(px + 14, py + 26, 40, 30);
    ctx.fillStyle = '#a04a32';
    ctx.beginPath();
    ctx.moveTo(px + 10, py + 28); ctx.lineTo(px + 34, py + 10); ctx.lineTo(px + 58, py + 28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a4230';
    ctx.fillRect(px + 29, py + 40, 10, 16);
    ctx.fillStyle = '#ffd97a';
    ctx.fillRect(px + 18, py + 34, 7, 7); ctx.fillRect(px + 44, py + 34, 7, 7);
  } else if (code === 'G') {
    ctx.fillStyle = '#7a7264';
    ctx.fillRect(px + 6, py + 8, 14, tile - 8);
    ctx.fillRect(px + tile - 20, py + 8, 14, tile - 8);
    ctx.fillRect(px + 6, py + 8, tile - 12, 12);
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath();
    ctx.moveTo(px + tile / 2, py + 20);
    ctx.lineTo(px + tile / 2 + 16, py + 27);
    ctx.lineTo(px + tile / 2, py + 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4a4238';
    ctx.fillRect(px + tile / 2 - 2, py + 18, 3, 34);
  } else if (code === 'B') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 16, tile - 8, 3);
  } else if (code === 'M') {
    ctx.fillStyle = '#55514b';
    ctx.beginPath();
    ctx.moveTo(px + 4, py + tile - 6);
    ctx.lineTo(px + tile / 2, py + 8);
    ctx.lineTo(px + tile - 4, py + tile - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8e4da';
    ctx.beginPath();
    ctx.moveTo(px + tile / 2 - 8, py + 22);
    ctx.lineTo(px + tile / 2, py + 8);
    ctx.lineTo(px + tile / 2 + 8, py + 22);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,40,20,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
}

// ---- unit tokens: distinct silhouettes per class -------------------------
function drawUnitToken(ctx, u, t) {
  const cx = boardX + (u.drawX + 0.5) * tile + (u.lungeDx || 0);
  const cy = boardY + (u.drawY + 0.5) * tile + (u.lungeDy || 0);
  const player = u.side === 'player';
  const dim = player && u.acted;
  ctx.save();
  if (u.hp <= 0) ctx.globalAlpha = Math.max(0, u.deathFade ?? 0);
  // shadow + token disc
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 20, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fillStyle = dim ? '#5c5c58' : (player ? '#2e5f8a' : '#8a3226');
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = u.boss ? '#f2c14e' : (player ? '#bcd8f2' : '#f0b8a8');
  ctx.stroke();
  if (u.flash > 0) {
    ctx.fillStyle = `rgba(255,240,200,${Math.min(0.8, u.flash)})`;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
  }
  drawClassSilhouette(ctx, u.cls, cx, cy, dim);
  // glyph label
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(CLASSES[u.cls].glyph, cx, cy + 22);
  if (u.boss) {
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 26); ctx.lineTo(cx - 12, cy - 36);
    ctx.lineTo(cx - 4, cy - 29); ctx.lineTo(cx, cy - 38);
    ctx.lineTo(cx + 4, cy - 29); ctx.lineTo(cx + 12, cy - 36);
    ctx.lineTo(cx + 12, cy - 26); ctx.closePath(); ctx.fill();
  }
  // HP bar
  const bw = 46, frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(cx - bw / 2 - 1, cy + 27, bw + 2, 8);
  ctx.fillStyle = frac > 0.5 ? '#6fce4e' : frac > 0.25 ? '#e8c33d' : '#e04a3a';
  ctx.fillRect(cx - bw / 2, cy + 28, bw * frac, 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 10px Georgia, serif';
  ctx.fillText(String(u.hp), cx, cy + 34);
  ctx.restore();
}

function drawClassSilhouette(ctx, cls, cx, cy, dim) {
  ctx.save();
  ctx.translate(cx, cy - 4);
  ctx.fillStyle = dim ? '#c9c9c2' : '#f4ead2';
  ctx.strokeStyle = dim ? '#c9c9c2' : '#f4ead2';
  ctx.lineWidth = 3;
  // head
  ctx.beginPath(); ctx.arc(0, -10, 6, 0, Math.PI * 2); ctx.fill();
  // body
  ctx.beginPath();
  ctx.moveTo(-7, 12); ctx.lineTo(-4, -3); ctx.lineTo(4, -3); ctx.lineTo(7, 12);
  ctx.closePath(); ctx.fill();
  if (cls === 'spearman' || cls === 'raider') {
    ctx.beginPath(); ctx.moveTo(11, 13); ctx.lineTo(11, -20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -14); ctx.lineTo(11, -23); ctx.lineTo(15, -14); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(-10, 4, 7, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'archer' || cls === 'bowman') {
    ctx.beginPath(); ctx.arc(10, -2, 13, -1.2, 1.2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(10 + 13 * Math.cos(-1.2), -2 + 13 * Math.sin(-1.2));
    ctx.lineTo(10 + 13 * Math.cos(1.2), -2 + 13 * Math.sin(1.2));
    ctx.stroke();
  } else if (cls === 'knight' || cls === 'brute' || cls === 'warlord') {
    ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(16, -14); ctx.lineWidth = 4; ctx.stroke();
    ctx.fillRect(-14, -4, 9, 16); // shield
    ctx.beginPath(); ctx.moveTo(-6, -14); ctx.lineTo(0, -20); ctx.lineTo(6, -14); ctx.closePath(); ctx.fill();
  } else if (cls === 'mage' || cls === 'hexer') {
    ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(0, -24); ctx.lineTo(14, -12); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, 13); ctx.lineTo(12, -16); ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(12, -19, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (cls === 'scout') {
    ctx.beginPath(); ctx.moveTo(8, 8); ctx.lineTo(17, -4); ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -8); ctx.quadraticCurveTo(0, -18, 10, -10); ctx.stroke();
  }
  ctx.restore();
}

function drawOverlays(ctx, G, t) {
  if (G.threat && G.showThreat) {
    ctx.fillStyle = 'rgba(220,60,40,0.16)';
    for (const tilePos of G.threat) {
      const { px, py } = tileToPx(tilePos.x, tilePos.y);
      ctx.fillRect(px, py, tile, tile);
    }
  }
  if (G.range && G.selected) {
    ctx.fillStyle = 'rgba(70,150,255,0.38)';
    for (const node of G.range.values()) {
      const { px, py } = tileToPx(node.x, node.y);
      ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    }
    ctx.fillStyle = 'rgba(255,70,50,0.42)';
    for (const tilePos of G.attackOverlay || []) {
      const { px, py } = tileToPx(tilePos.x, tilePos.y);
      ctx.fillRect(px + 2, py + 2, tile - 4, tile - 4);
    }
  }
  if (G.pathPreview && G.pathPreview.length > 1) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    G.pathPreview.forEach((p, i) => {
      const cx = boardX + (p.x + 0.5) * tile, cy = boardY + (p.y + 0.5) * tile;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (G.selected && G.selected.hp > 0) {
    const cx = boardX + (G.selected.drawX + 0.5) * tile;
    const cy = boardY + (G.selected.drawY + 0.5) * tile;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 29 + Math.sin(t / 220) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (G.hover) {
    const { px, py } = tileToPx(G.hover.x, G.hover.y);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2, py + 2, tile - 4, tile - 4);
  }
}

// ---- side panel: objective, turn order, selected unit, buttons ----------
function panelText(ctx, text, x, y, size, color, bold) {
  ctx.fillStyle = color || '#e8dcc0';
  ctx.font = (bold ? 'bold ' : '') + size + 'px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}
function wrapText(ctx, text, x, y, maxW, lineH, size, color) {
  ctx.font = size + 'px Georgia, serif';
  const words = text.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      panelText(ctx, line, x, yy, size, color); line = w; yy += lineH;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) panelText(ctx, line, x, yy, size, color);
  return yy + lineH;
}

export function drawButton(ctx, b, hoverId) {
  ctx.fillStyle = b.disabled ? '#3a352c' : (hoverId === b.id ? '#7a4a22' : '#5d3a1e');
  ctx.strokeStyle = b.disabled ? '#55504a' : '#e8a33d';
  ctx.lineWidth = 2;
  roundRect(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = b.disabled ? '#8a857c' : '#ffe9c4';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 6);
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTurnOrder(ctx, G, y) {
  panelText(ctx, 'TURN ORDER', 18, y, 13, '#c9a86a', true);
  const order = [...G.units].filter(u => u.hp > 0)
    .sort((a, b) => (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
  order.slice(0, 12).forEach((u, i) => {
    const cx = 34 + (i % 6) * 40, cy = y + 24 + Math.floor(i / 6) * 40;
    ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fillStyle = u.acted && u.side === 'player' ? '#4c4c48'
      : u.side === 'player' ? '#2e5f8a' : '#8a3226';
    ctx.fill();
    ctx.lineWidth = G.activeUnit === u ? 3 : 1.5;
    ctx.strokeStyle = G.activeUnit === u ? '#ffd94d' : '#d8c9a3';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(CLASSES[u.cls].glyph, cx, cy + 4);
    if (u.acted && u.side === 'player') {
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy + 12); ctx.lineTo(cx - 1, cy + 17); ctx.lineTo(cx + 8, cy + 6);
      ctx.stroke();
    }
  });
  return y + 24 + Math.ceil(Math.min(order.length, 12) / 6) * 40 + 8;
}

function drawSidePanel(ctx, G) {
  ctx.fillStyle = '#221a12';
  ctx.fillRect(0, 0, LAYOUT.panelW, LAYOUT.H);
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(LAYOUT.panelW, 0); ctx.lineTo(LAYOUT.panelW, LAYOUT.H); ctx.stroke();
  panelText(ctx, 'EMBER BANNER', 18, 36, 25, '#f2c14e', true);
  panelText(ctx, G.mapDef.name, 18, 60, 15, '#e8dcc0', true);
  let y = wrapText(ctx, 'Objective: ' + G.mapDef.objectiveText, 18, 82, 222, 18, 14, '#cfe3b8');
  const phaseLabel = G.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE';
  ctx.fillStyle = G.phase === 'player' ? '#2e5f8a' : '#8a3226';
  roundRect(ctx, 18, y + 2, 150, 30, 6); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(phaseLabel, 93, y + 22);
  panelText(ctx, 'Round ' + G.round, 180, y + 22, 16, '#e8dcc0', true);
  y += 46;
  const foesLeft = G.units.filter(u => u.side === 'enemy' && u.hp > 0).length;
  panelText(ctx, 'Enemies left: ' + foesLeft, 18, y, 14, '#f0b8a8');
  panelText(ctx, 'Gold: ' + G.campaign.gold, 150, y, 14, '#f2c14e');
  y += 14;
  y = drawTurnOrder(ctx, G, y + 8);
  const u = G.inspect || G.selected;
  if (u) {
    ctx.fillStyle = 'rgba(255,240,210,0.07)';
    roundRect(ctx, 14, y, 228, 128, 8); ctx.fill();
    panelText(ctx, u.name, 24, y + 24, 17, '#ffe9c4', true);
    panelText(ctx, classLabel(u.cls) + '  Lv ' + u.level, 24, y + 44, 13, '#c9a86a');
    panelText(ctx, `HP ${u.hp}/${u.maxHp}   Atk ${u.atk}   Def ${u.def}`, 24, y + 66, 14, '#e8dcc0');
    const rng = u.minRange === u.maxRange ? String(u.maxRange) : u.minRange + '-' + u.maxRange;
    panelText(ctx, `Move ${u.move}   Range ${rng}   Kills ${u.kills}`, 24, y + 86, 14, '#e8dcc0');
    const terr = terrainAt(G.map, u.x, u.y);
    if (terr) panelText(ctx, 'On: ' + terr.name + (terr.def ? ` (+${terr.def} def)` : ''), 24, y + 106, 13, '#cfe3b8');
    y += 138;
  } else {
    y = wrapText(ctx, 'Click a blue unit to move it. Red tiles are where it can strike. Forest and villages grant defence; hills extend bow range.',
      18, y + 16, 222, 18, 13, '#b8ab90') + 6;
  }
  for (const b of G.buttons) drawButton(ctx, b, G.hoverButton);
  panelText(ctx, 'E end turn · T threat · M mute', 18, 786, 12, '#8a7a5c');
}

// ---- forecast popup, phase banner, floating combat text ------------------
function drawForecast(ctx, G) {
  const f = G.forecast;
  if (!f) return;
  const w = 340, h = 196;
  const x = Math.min(900, Math.max(300, boardX + f.defender.x * tile - 60));
  const y = Math.max(84, Math.min(560, boardY + f.defender.y * tile - 210));
  ctx.fillStyle = 'rgba(26,19,12,0.96)';
  ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 10); ctx.fill(); ctx.stroke();
  panelText(ctx, '⚔  DAMAGE FORECAST', x + 18, y + 30, 15, '#f2c14e', true);
  const a = f.attacker, d = f.defender, data = f.data;
  panelText(ctx, `${a.name} (${classLabel(a.cls)})`, x + 18, y + 58, 15, '#bcd8f2', true);
  panelText(ctx, `HP ${a.hp}/${a.maxHp}`, x + 240, y + 58, 14, '#e8dcc0');
  panelText(ctx, `deals ${data.dmg} dmg · ${data.hit}% hit` +
    (data.flank ? ` · flank +${data.flank}` : '') +
    (data.terrainDef ? ` · terrain def ${data.terrainDef}` : ''),
    x + 18, y + 80, 14, '#ffe9c4');
  panelText(ctx, `${d.name} (${classLabel(d.cls)})`, x + 18, y + 108, 15, '#f0b8a8', true);
  panelText(ctx, `HP ${d.hp}/${d.maxHp}`, x + 240, y + 108, 14, '#e8dcc0');
  if (data.kills) {
    panelText(ctx, '☠  This blow kills!', x + 18, y + 130, 15, '#ff7a5c', true);
  } else if (data.canCounter) {
    panelText(ctx, `counterattacks for ${data.counterDmg} · ${data.counterHit}% hit`,
      x + 18, y + 130, 14, '#f0b8a8');
    if (data.diesToCounter) {
      panelText(ctx, '⚠  ' + a.name + ' would fall to the counter!', x + 18, y + 152, 14, '#ff7a5c', true);
    }
  } else {
    panelText(ctx, 'cannot counterattack (out of range)', x + 18, y + 130, 14, '#cfe3b8');
  }
  panelText(ctx, 'Click the enemy again to strike · Esc to cancel', x + 18, y + h - 16, 13, '#c9a86a');
}

function drawBanner(ctx, G, t) {
  if (!G.banner) return;
  const age = t - G.banner.start;
  const alpha = G.banner.hold ? 1 : Math.max(0, 1 - Math.max(0, age - 1100) / 500);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(20,14,8,0.72)';
  ctx.fillRect(boardX, 330, 14 * tile, 104);
  ctx.fillStyle = G.banner.color || '#f2c14e';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(G.banner.text, boardX + 7 * tile, 386);
  if (G.banner.sub) {
    ctx.fillStyle = '#e8dcc0';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(G.banner.sub, boardX + 7 * tile, 416);
  }
  ctx.restore();
}

function drawFloaters(ctx, G, t) {
  ctx.textAlign = 'center';
  for (const fl of G.floaters) {
    const age = (t - fl.start) / 1100;
    if (age > 1) continue;
    const cx = boardX + (fl.x + 0.5) * tile;
    const cy = boardY + fl.y * tile - age * 44;
    ctx.globalAlpha = 1 - age * age;
    ctx.font = 'bold 26px Georgia, serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(fl.text, cx, cy);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, cx, cy);
  }
  ctx.globalAlpha = 1;
}

export function drawBattle(ctx, G, t) {
  ctx.fillStyle = '#1c150e';
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  // top strip over the board
  ctx.fillStyle = '#2a2013';
  ctx.fillRect(boardX - 8, 8, 14 * tile + 16, 54);
  panelText(ctx, G.mapDef.name, boardX + 6, 34, 21, '#ffe9c4', true);
  panelText(ctx, G.mapDef.objectiveText, boardX + 6, 55, 14, '#cfe3b8');
  const roundLabel = 'ROUND ' + G.round +
    (G.mapDef.objective === 'survive' ? ' / ' + G.mapDef.surviveTurns : '');
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText(roundLabel, boardX + 14 * tile - 6, 40);
  // board frame + tiles
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(boardX - 6, boardY - 6, 14 * tile + 12, 10 * tile + 12);
  for (let y = 0; y < G.map.h; y++) {
    for (let x = 0; x < G.map.w; x++) drawTerrainTile(ctx, G.map.rows[y][x], x, y, t);
  }
  drawOverlays(ctx, G, t);
  const sorted = [...G.units].sort((a, b) => a.drawY - b.drawY);
  for (const u of sorted) if (u.hp > 0 || (u.deathFade ?? 0) > 0) drawUnitToken(ctx, u, t);
  drawFloaters(ctx, G, t);
  // bottom log strip
  ctx.fillStyle = '#221a12';
  ctx.fillRect(boardX - 8, 756, 14 * tile + 16, 38);
  panelText(ctx, G.log[G.log.length - 1] || '', boardX + 6, 781, 15, '#e8dcc0');
  drawSidePanel(ctx, G);
  drawForecast(ctx, G);
  drawBanner(ctx, G, t);
}

// ---- title / campaign / end screens --------------------------------------
function backdrop(ctx, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, LAYOUT.H);
  grad.addColorStop(0, '#2b1d10');
  grad.addColorStop(0.6, '#1c130b');
  grad.addColorStop(1, '#120c07');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  // drifting embers
  for (let i = 0; i < 70; i++) {
    const ex = (hash2(i, 3) * LAYOUT.W + Math.sin(t / 900 + i) * 14);
    const ey = LAYOUT.H - ((hash2(i, 7) * LAYOUT.H + t * 0.02 * (1 + hash2(i, 1))) % LAYOUT.H);
    ctx.fillStyle = `rgba(255,${140 + Math.floor(hash2(i, 5) * 80)},60,${0.25 + hash2(i, 9) * 0.5})`;
    ctx.beginPath(); ctx.arc(ex, ey, 1.6 + hash2(i, 2) * 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // valley silhouette
  ctx.fillStyle = '#0e0a06';
  ctx.beginPath();
  ctx.moveTo(0, 800);
  for (let x = 0; x <= 1280; x += 64) {
    ctx.lineTo(x, 660 + Math.sin(x / 170) * 46 + hash2(x, 1) * 22);
  }
  ctx.lineTo(1280, 800); ctx.closePath(); ctx.fill();
}

export function drawTitle(ctx, G, t) {
  backdrop(ctx, t);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('EMBER BANNER', 640, 210);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText('A small warband. A burning valley. Five battles to hold it.', 640, 256);
  // banner pole + pennant
  ctx.fillStyle = '#5a4230';
  ctx.fillRect(636, 286, 7, 150);
  ctx.fillStyle = '#b0402c';
  ctx.beginPath();
  ctx.moveTo(643, 290); ctx.lineTo(760, 312); ctx.lineTo(643, 338);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath(); ctx.arc(682, 313, 11, 0, Math.PI * 2); ctx.fill();
  for (const b of G.buttons) drawButton(ctx, b, G.hoverButton);
  ctx.fillStyle = '#b8ab90';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Grid tactics: position, terrain and flanking decide every blow. Damage is forecast before you commit.', 640, 712);
  ctx.fillText('Mouse + keyboard · E end turn · T enemy threat · M mute', 640, 740);
}

export function drawCampaignScreen(ctx, G, t) {
  backdrop(ctx, t);
  const c = G.campaign;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('THE WARBAND CAMPS', 640, 84);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '19px Georgia, serif';
  const next = MAPS[c.mapIndex];
  ctx.fillText(next ? 'Next battle: ' + next.name + ' — ' + next.objectiveText
                    : 'The valley is free.', 640, 118);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('Gold: ' + c.gold + '      Stars: ' + totalStars(c) + ' / ' + MAPS.length * 3 +
    (c.permadeath ? '      ☠ Permadeath' : ''), 640, 150);
  // map progress trail
  MAPS.forEach((m, i) => {
    const cx = 340 + i * 150, cy = 206;
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fillStyle = i < c.mapIndex ? '#4d7a3a' : i === c.mapIndex ? '#b0402c' : '#3a352c';
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#e8a33d'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText(String(i + 1), cx, cy + 8);
    if (c.stars[i]) {
      ctx.fillStyle = '#f2c14e'; ctx.font = '17px Georgia, serif';
      ctx.fillText('★'.repeat(c.stars[i]) + '☆'.repeat(3 - c.stars[i]), cx, cy + 52);
    }
    if (i < MAPS.length - 1) {
      ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3;
      ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.moveTo(cx + 32, cy); ctx.lineTo(cx + 118, cy); ctx.stroke();
      ctx.setLineDash([]);
    }
  });
  // roster cards
  c.warband.forEach((u, i) => {
    const x = 70 + i * 196, y = 292;
    ctx.fillStyle = 'rgba(255,240,210,0.08)';
    ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 2;
    roundRect(ctx, x, y, 180, 196, 10); ctx.fill(); ctx.stroke();
    const fake = { ...u, drawX: 0, drawY: 0, acted: false };
    ctx.save();
    ctx.translate(x + 90 - (boardX + 0.5 * tile), y + 58 - (boardY + 0.5 * tile));
    drawUnitToken(ctx, fake, t);
    ctx.restore();
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(u.name, x + 90, y + 118);
    ctx.fillStyle = '#c9a86a'; ctx.font = '14px Georgia, serif';
    ctx.fillText(classLabel(u.cls) + ' · Lv ' + u.level, x + 90, y + 140);
    ctx.fillStyle = '#e8dcc0';
    ctx.fillText(`HP ${u.hp}/${u.maxHp}  Atk ${u.atk}  Def ${u.def}`, x + 90, y + 162);
    ctx.fillText(`Move ${u.move}  Range ${u.minRange === u.maxRange ? u.maxRange : u.minRange + '-' + u.maxRange}  Kills ${u.kills}`, x + 90, y + 182);
  });
  if (c.fallen.length) {
    ctx.fillStyle = '#a89880'; ctx.font = 'italic 16px Georgia, serif';
    ctx.fillText('Fallen: ' + c.fallen.join(', '), 640, 524);
  }
  for (const b of G.buttons) drawButton(ctx, b, G.hoverButton);
}

export function drawEndScreen(ctx, G, t) {
  backdrop(ctx, t);
  ctx.textAlign = 'center';
  const won = G.endWon;
  ctx.fillStyle = won ? '#f2c14e' : '#c0503c';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText(G.endTitle, 640, 250);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '22px Georgia, serif';
  wrapCentered(ctx, G.endText, 640, 310, 820, 32);
  if (G.endStars) {
    ctx.fillStyle = '#f2c14e';
    ctx.font = '54px Georgia, serif';
    ctx.fillText('★'.repeat(G.endStars) + '☆'.repeat(3 - G.endStars), 640, 430);
  }
  for (const b of G.buttons) drawButton(ctx, b, G.hoverButton);
}
function wrapCentered(ctx, text, cx, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  ctx.textAlign = 'center';
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      ctx.fillText(line, cx, yy); line = w; yy += lineH;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) ctx.fillText(line, cx, yy);
}

export function drawHelp(ctx, G) {
  ctx.fillStyle = 'rgba(12,9,6,0.88)';
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  ctx.fillStyle = '#221a12';
  ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 2;
  roundRect(ctx, 290, 90, 700, 620, 12); ctx.fill(); ctx.stroke();
  panelText(ctx, 'HOW TO PLAY', 330, 140, 30, '#f2c14e', true);
  const lines = [
    'Click a blue unit: blue tiles are where it can move,',
    'red tiles where it can strike from there. Hover to preview',
    'the path, click a tile to move, then click an enemy to see',
    'the damage forecast — click again to strike.',
    '',
    'Terrain matters: forest and villages give +2 defence and',
    'make you harder to hit; hills extend archer range; rivers',
    'and crags cannot be crossed. Villages mend 6 HP a round.',
    '',
    'Flanking: strike a foe with an ally beside it for +2 damage',
    '(Scouts +4). Spearmen counter hard. Archers cannot counter',
    'at point blank — get close. Mages can mend allies instead.',
    '',
    'Press T to see the enemy threat range. E ends your turn.',
    'Between battles: spend gold to heal, recruit and train.',
    'Clear all five battles to free the valley.',
  ];
  lines.forEach((l, i) => panelText(ctx, l, 330, 182 + i * 27, 18, '#e8dcc0'));
  for (const b of G.buttons) if (b.id === 'closeHelp') drawButton(ctx, b, G.hoverButton);
}
