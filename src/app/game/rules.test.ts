import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyGamepadDeadzone,
  calculateAttackDamage,
  calculateScoreGain,
  clampPlayerCount,
  computeTeamHpPercent,
  coolTitanHeat,
  createHeroConfigs,
  evaluateQuests,
  getControlLabel,
  INITIAL_PLAYER_STATS,
  INITIAL_QUESTS,
  normalizeMoveVector,
  updateCombo,
} from './rules';

test('calculateAttackDamage scales with weapon, synergy, and combo', () => {
  const bladeNormal = calculateAttackDamage('blade', 0, 0, false, 0.9);
  assert.equal(bladeNormal.damage, 28);
  assert.equal(bladeNormal.isCrit, false);

  const bladeCrit = calculateAttackDamage('blade', 0, 0, false, 0.1);
  assert.equal(bladeCrit.isCrit, true);
  assert.equal(bladeCrit.damage, Math.round(28 * 1.8));

  const fireDmg = calculateAttackDamage('titan_fire', 10, 50, true, 0.9);
  assert.ok(fireDmg.damage > 45);

  const plasmaDmg = calculateAttackDamage('titan_plasma', 0, 0, true, 0.9);
  assert.equal(plasmaDmg.damage, 75);
});

test('updateCombo increments on hit and decays over time', () => {
  const c1 = updateCombo(0, 0, 0.1, true);
  assert.equal(c1.combo, 1);
  assert.equal(c1.timer, 3.5);

  const c2 = updateCombo(5, 3.0, 1.0, false);
  assert.equal(c2.combo, 5);
  assert.equal(c2.timer, 2.0);

  const c3 = updateCombo(5, 0.5, 1.0, false);
  assert.equal(c3.combo, 0);
  assert.equal(c3.timer, 0);
});

test('calculateScoreGain provides base, kill, and combo bonuses', () => {
  assert.equal(calculateScoreGain(40, false, 2), 80);
  assert.equal(calculateScoreGain(50, true, 5), 275);
});

test('coolTitanHeat dissipates when not firing', () => {
  assert.equal(coolTitanHeat(80, 1.0, false), 55);
  assert.equal(coolTitanHeat(80, 1.0, true), 80);
  assert.equal(coolTitanHeat(10, 1.0, false), 0);
});

test('evaluateQuests progresses through the 4 stages', () => {
  const stats = { ...INITIAL_PLAYER_STATS, kills: 5 };
  const res1 = evaluateQuests(INITIAL_QUESTS, stats, 1000, false, false);
  assert.equal(res1.updatedQuests[0].status, 'completed');
  assert.equal(res1.updatedQuests[1].status, 'active');
  assert.equal(res1.newlyUnlocked, 'quest2');

  const stats2 = { ...stats, isMounted: true, kills: 14 };
  const res2 = evaluateQuests(res1.updatedQuests, stats2, 1000, false, false);
  assert.equal(res2.updatedQuests[1].status, 'completed');
  assert.equal(res2.updatedQuests[2].status, 'active');
  assert.equal(res2.newlyUnlocked, 'quest3');

  const res3 = evaluateQuests(res2.updatedQuests, stats2, 0, true, false);
  assert.equal(res3.updatedQuests[2].status, 'completed');
  assert.equal(res3.updatedQuests[3].status, 'active');
  assert.equal(res3.newlyUnlocked, 'quest4');

  const res4 = evaluateQuests(res3.updatedQuests, stats2, 0, true, true);
  assert.equal(res4.updatedQuests[3].status, 'completed');
  assert.equal(res4.allCompleted, true);
});

test('clampPlayerCount and createHeroConfigs bound players to 1..4', () => {
  assert.equal(clampPlayerCount(0), 1);
  assert.equal(clampPlayerCount(-3), 1);
  assert.equal(clampPlayerCount(2), 2);
  assert.equal(clampPlayerCount(3), 3);
  assert.equal(clampPlayerCount(4), 4);
  assert.equal(clampPlayerCount(9), 4);
  assert.equal(clampPlayerCount(NaN), 1);

  const fourHeroes = createHeroConfigs(4);
  assert.equal(fourHeroes.length, 4);
  assert.equal(fourHeroes[0].label, 'H1');
  assert.equal(fourHeroes[3].label, 'H4');
});

test('applyGamepadDeadzone and normalizeMoveVector clean analog stick input', () => {
  assert.equal(applyGamepadDeadzone(0.1, 0.2), 0);
  assert.equal(applyGamepadDeadzone(-0.15, 0.2), 0);
  assert.equal(applyGamepadDeadzone(1, 0.2), 1);
  assert.equal(applyGamepadDeadzone(-1, 0.2), -1);
  assert.ok(Math.abs(applyGamepadDeadzone(0.6, 0.2) - 0.5) < 0.001);

  const diag = normalizeMoveVector(1, 1);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 0.001);
  assert.deepEqual(normalizeMoveVector(0, 0), { x: 0, y: 0 });
});

test('computeTeamHpPercent and getControlLabel handle multiplayer slots', () => {
  assert.equal(computeTeamHpPercent([]), 0);
  assert.equal(
    computeTeamHpPercent([
      { hp: 100, maxHp: 100 },
      { hp: 50, maxHp: 100 },
    ]),
    75
  );
  assert.equal(getControlLabel('gamepad', 2), 'GP 3');
  assert.equal(getControlLabel('keyboard', null), 'WASD');
  assert.equal(getControlLabel('arrows', null), 'Šipky');
  assert.equal(getControlLabel('ai', null), 'AI');
});
