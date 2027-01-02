import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGamepadDeadzone,
  assignHeroTitanIndex,
  calculateAttackDamage,
  calculateScoreGain,
  canTriggerNova,
  chargeNova,
  clampPlayerCount,
  computeTeamHpPercent,
  coolTitanHeat,
  createHeroConfigs,
  evaluateQuests,
  findNextRealmNodeIndex,
  getBossDisplayName,
  getCastleRoomTitle,
  getControlLabel,
  getOverworldZoneTitle,
  getRealmMapNodeById,
  INITIAL_PLAYER_STATS,
  INITIAL_QUESTS,
  isDarkAgesEnemy,
  isNovaSwipeGesture,
  normalizeChapterId,
  normalizeMoveVector,
  OVERWORLD_REALM_SPAWNS,
  OVERWORLD_TITAN_COUNT,
  OVERWORLD_TOTAL_DISTANCE,
  REALM_MAP_NODES,
  TITAN_COUNT,
  updateCombo,
} from './rules';

test('calculateAttackDamage scales with weapon, synergy, and combo', () => {
  const blade = calculateAttackDamage('blade', 0, 0, false, 0.99);
  const fire = calculateAttackDamage('titan_fire', 10, 100, true, 0.99);
  const plasmaCrit = calculateAttackDamage('titan_plasma', 10, 100, true, 0.01);

  assert.ok(fire.damage > blade.damage);
  assert.ok(plasmaCrit.damage > fire.damage);
  assert.equal(plasmaCrit.isCrit, true);
});

test('updateCombo increments on hit and decays over time', () => {
  const hit = updateCombo(2, 1.0, 0.5, true);
  assert.equal(hit.combo, 3);
  assert.equal(hit.timer, 3.5);

  const expired = updateCombo(hit.combo, hit.timer, 4.0, false);
  assert.equal(expired.combo, 0);
  assert.equal(expired.timer, 0);
});

test('calculateScoreGain provides base, kill, and combo bonuses', () => {
  const noKill = calculateScoreGain(40, false, 2);
  const kill = calculateScoreGain(40, true, 2);
  assert.equal(kill - noKill, 150);
});

test('coolTitanHeat dissipates when not firing', () => {
  assert.equal(coolTitanHeat(50, 1, true), 50);
  assert.ok(coolTitanHeat(50, 1, false) < 50);
  assert.equal(coolTitanHeat(10, 2, false), 0);
});

test('evaluateQuests progresses through all 6 stages including castle and overworld', () => {
  const stats = { ...INITIAL_PLAYER_STATS, kills: 5 };
  let res = evaluateQuests(INITIAL_QUESTS, stats, 1000, false, false, 0, 0);
  assert.equal(res.updatedQuests[0].status, 'completed');
  assert.equal(res.newlyUnlocked, 'quest2');

  stats.isMounted = true;
  stats.kills = 13;
  res = evaluateQuests(res.updatedQuests, stats, 1000, false, false, 0, 0);
  assert.equal(res.updatedQuests[1].status, 'completed');
  assert.equal(res.newlyUnlocked, 'quest3');

  res = evaluateQuests(res.updatedQuests, stats, 0, true, false, 0, 0);
  assert.equal(res.updatedQuests[2].status, 'completed');
  assert.equal(res.newlyUnlocked, 'quest4');

  res = evaluateQuests(res.updatedQuests, stats, 0, true, true, 0, 0);
  assert.equal(res.updatedQuests[3].status, 'completed');
  assert.equal(res.newlyUnlocked, 'quest5');

  res = evaluateQuests(res.updatedQuests, stats, 0, true, true, 3, 0);
  assert.equal(res.updatedQuests[4].status, 'completed');
  assert.equal(res.newlyUnlocked, 'quest6');

  res = evaluateQuests(res.updatedQuests, stats, 0, true, true, 3, 100);
  assert.equal(res.updatedQuests[5].status, 'completed');
  assert.equal(res.allCompleted, true);
});

test('chapter helpers and dual/quad T-Rex assignment work cleanly', () => {
  assert.equal(TITAN_COUNT, 2);
  assert.equal(OVERWORLD_TITAN_COUNT, 4);
  assert.equal(assignHeroTitanIndex(0), 0);
  assert.equal(assignHeroTitanIndex(1), 1);
  assert.equal(assignHeroTitanIndex(2), 0);
  assert.equal(assignHeroTitanIndex(3), 1);
  assert.equal(assignHeroTitanIndex(0, OVERWORLD_TITAN_COUNT), 0);
  assert.equal(assignHeroTitanIndex(1, OVERWORLD_TITAN_COUNT), 1);
  assert.equal(assignHeroTitanIndex(2, OVERWORLD_TITAN_COUNT), 2);
  assert.equal(assignHeroTitanIndex(3, OVERWORLD_TITAN_COUNT), 3);

  assert.equal(normalizeChapterId('castle'), 'castle');
  assert.equal(normalizeChapterId('overworld'), 'overworld');
  assert.equal(normalizeChapterId('unknown'), 'throne');

  assert.equal(getCastleRoomTitle(0), 'Nádvoří hradu');
  assert.equal(getCastleRoomTitle(1), 'Mrazivé podzemí');
  assert.equal(getCastleRoomTitle(2), 'Krvavá zbrojnice');

  assert.equal(getOverworldZoneTitle(OVERWORLD_TOTAL_DISTANCE * 0.05), 'Sopečná říše · Hřeben zkázy');
  assert.equal(getOverworldZoneTitle(OVERWORLD_TOTAL_DISTANCE * 0.18), 'Jedová říše · Kyselé močály');
  assert.equal(getOverworldZoneTitle(OVERWORLD_TOTAL_DISTANCE * 0.32), 'Zelená říše · Prastarý hvozd');
  assert.equal(getOverworldZoneTitle(OVERWORLD_TOTAL_DISTANCE * 0.45), 'Pouštní říše · Písečná duna');
  assert.equal(getOverworldZoneTitle(OVERWORLD_TOTAL_DISTANCE * 0.58), 'Blesková říše · Bouřkový hřbet');
  assert.equal(getOverworldZoneTitle(OVERWORLD_TOTAL_DISTANCE * 0.72), 'Fialová říše · Kostěné sedlo');
  assert.equal(getOverworldZoneTitle(OVERWORLD_TOTAL_DISTANCE * 0.84), 'Hvězdná říše · Křišťálová brána');
  assert.equal(getOverworldZoneTitle(OVERWORLD_TOTAL_DISTANCE), 'Zlatá říše · Nekonečný obzor');

  assert.equal(isDarkAgesEnemy('mancubus'), true);
  assert.equal(isDarkAgesEnemy('cyberdemon'), true);
  assert.equal(isDarkAgesEnemy('vagary'), true);
  assert.equal(isDarkAgesEnemy('agaddon_hunter'), true);
  assert.equal(isDarkAgesEnemy('shield_soldier'), true);
  assert.equal(isDarkAgesEnemy('imp_stalker'), true);
  assert.equal(isDarkAgesEnemy('violet_skeleton'), false);
});

test('clampPlayerCount and createHeroConfigs bound players to 1..4', () => {
  assert.equal(clampPlayerCount(0), 1);
  assert.equal(clampPlayerCount(2), 2);
  assert.equal(clampPlayerCount(99), 4);
  assert.equal(createHeroConfigs(3).length, 3);
  assert.equal(createHeroConfigs(4)[1].name, 'Kostlivý Kai');
});

test('applyGamepadDeadzone and normalizeMoveVector clean analog stick input', () => {
  assert.equal(applyGamepadDeadzone(0.1, 0.2), 0);
  assert.ok(applyGamepadDeadzone(0.6, 0.2) > 0.4);
  assert.ok(applyGamepadDeadzone(-1, 0.2) === -1);

  const diag = normalizeMoveVector(1, 1);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 0.001);
});

test('computeTeamHpPercent and getControlLabel handle multiplayer slots', () => {
  assert.equal(
    computeTeamHpPercent([
      { hp: 100, maxHp: 100 },
      { hp: 50, maxHp: 100 },
    ]),
    75
  );
  assert.equal(getControlLabel('gamepad', 2), 'GP 3');
  assert.equal(getControlLabel('arrows', null), 'Šipky');
  assert.equal(getControlLabel('ai', null), 'AI');
});

test('Nova ultimate charge, readiness, and swipe-up gesture helpers work', () => {
  assert.equal(INITIAL_PLAYER_STATS.novaCharge, 100);
  assert.equal(canTriggerNova(100, 100), true);
  assert.equal(canTriggerNova(99, 100), false);
  assert.equal(chargeNova(92, 100, 15), 100);
  assert.equal(chargeNova(20, 100, 9), 29);
  assert.equal(chargeNova(20, 100, -5), 20);

  assert.equal(isNovaSwipeGesture(10, -140, 260), true);
  assert.equal(isNovaSwipeGesture(140, -120, 260), false); // too diagonal
  assert.equal(isNovaSwipeGesture(0, -60, 260), false); // too short
  assert.equal(isNovaSwipeGesture(0, -150, 900), false); // too slow
  assert.equal(isNovaSwipeGesture(0, 150, 200), false); // downward swipe
});

test('Castle Crashers realm map has 12 unique non-repeating realms and start/end T-Rex nodes', () => {
  assert.equal(REALM_MAP_NODES.length, 12);
  const uniqueRealms = new Set(REALM_MAP_NODES.map((n) => n.realmName));
  const uniqueLabels = new Set(REALM_MAP_NODES.map((n) => n.label));
  const uniqueKinds = new Set(REALM_MAP_NODES.map((n) => n.markerKind));
  assert.equal(uniqueRealms.size, 12);
  assert.equal(uniqueLabels.size, 12);
  assert.equal(uniqueKinds.size, 12);

  assert.equal(REALM_MAP_NODES[0].hasTrexMarker, true); // Start: Trůn kosti
  assert.equal(REALM_MAP_NODES[REALM_MAP_NODES.length - 1].hasTrexMarker, true); // End: Nekonečný obzor
  assert.equal(getRealmMapNodeById('citadel')?.chapter, 'overworld');
  assert.equal(getRealmMapNodeById('castle_2')?.castleRoomIndex, 1);
  assert.equal(getRealmMapNodeById('desert')?.realmName, 'Pouštní říše');
  assert.equal(getRealmMapNodeById('storm')?.realmName, 'Blesková říše');
  assert.equal(getRealmMapNodeById('crystal')?.realmName, 'Hvězdná říše');
  assert.equal(findNextRealmNodeIndex(0, -1), 11);
  assert.equal(findNextRealmNodeIndex(11, 1), 0);
  assert.equal(findNextRealmNodeIndex(2, 1), 3);

  // Every overworld realm must have its own unique monster and unique boss!
  assert.equal(OVERWORLD_REALM_SPAWNS.length, 8);
  assert.equal(new Set(OVERWORLD_REALM_SPAWNS.map((p) => p.monster)).size, 8);
  assert.equal(new Set(OVERWORLD_REALM_SPAWNS.map((p) => p.boss)).size, 8);
  assert.equal(new Set(OVERWORLD_REALM_SPAWNS.map((p) => p.bossLabel)).size, 8);
  assert.equal(getBossDisplayName('frost_colossus'), 'LEDOVÝ KOLOSS');
  assert.equal(getBossDisplayName('dune_pharaoh'), 'FARAON DUN');
  assert.equal(getBossDisplayName('star_archon'), 'HVĚZDNÝ ARCHON');
});
