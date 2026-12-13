// campaign.js — warband persistence between battles: gold, stars, recruits.
import { makeUnit, startingWarband } from './units.js';
import { MAPS } from './maps.js';

export function newCampaign(permadeath) {
  return {
    mapIndex: 0,
    warband: startingWarband(),
    gold: 150,
    permadeath: !!permadeath,
    stars: [],          // per-map star rating once cleared
    fallen: [],         // names of the dead (permadeath memorial)
    totalRounds: 0,
  };
}

export function starRating(mapDef, rounds, unitsLost) {
  let stars = 1;
  if (rounds <= mapDef.par + 2) stars++;
  if (rounds <= mapDef.par && unitsLost === 0) stars++;
  return stars;
}

export const RECRUITS = [
  { cls: 'scout', name: 'Pell', cost: 140 },
  { cls: 'spearman', name: 'Odile', cost: 120 },
  { cls: 'archer', name: 'Rune', cost: 130 },
  { cls: 'mage', name: 'Sister Ash', cost: 160 },
  { cls: 'knight', name: 'Ser Colm', cost: 190 },
];

export function recruit(campaign, offer) {
  if (campaign.gold < offer.cost || campaign.warband.length >= 6) return false;
  campaign.gold -= offer.cost;
  const lvl = Math.max(1, campaign.mapIndex);
  campaign.warband.push(makeUnit(offer.cls, 'player', offer.name, 0, 0, lvl));
  return true;
}

export function healWarband(campaign) {
  const wounded = campaign.warband.filter(u => u.hp < u.maxHp);
  const cost = wounded.length * 25;
  if (!wounded.length || campaign.gold < cost) return 0;
  campaign.gold -= cost;
  for (const u of campaign.warband) u.hp = u.maxHp;
  return cost;
}

export function trainUnit(campaign, unit) {
  const cost = 90;
  if (campaign.gold < cost) return false;
  campaign.gold -= cost;
  unit.atk += 1;
  unit.maxHp += 2;
  unit.hp += 2;
  return true;
}

// After a battle: bank the reward, bury or patch up the fallen.
export function settleBattle(campaign, mapDef, rounds, unitsLost, won) {
  if (!won) return;
  campaign.gold += mapDef.gold;
  campaign.totalRounds += rounds;
  campaign.stars[campaign.mapIndex] = starRating(mapDef, rounds, unitsLost);
  const survivors = [];
  for (const u of campaign.warband) {
    if (u.hp <= 0) {
      if (campaign.permadeath) { campaign.fallen.push(u.name); continue; }
      u.hp = Math.ceil(u.maxHp / 2);   // dragged home, half-mended
    }
    survivors.push(u);
  }
  campaign.warband = survivors;
  campaign.mapIndex++;
}

export function campaignComplete(campaign) {
  return campaign.mapIndex >= MAPS.length;
}
export function totalStars(campaign) {
  return campaign.stars.reduce((a, b) => a + (b || 0), 0);
}
