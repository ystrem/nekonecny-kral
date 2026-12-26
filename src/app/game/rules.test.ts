import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAttackDamage,
  updateCombo,
  calculateScoreGain,
  coolTitanHeat,
  evaluateQuests,
  INITIAL_PLAYER_STATS,
  INITIAL_QUESTS,
} from './rules';

test('calculateAttackDamage scales with weapon, synergy, and combo', () => {
  const bladeNormal = calculateAttackDamage('blade', 0, 0, false, 0.9);
  assert.equal(bladeNormal.damage, 28);
  assert.equal(bladeNormal.isCrit, false);

  const bladeCrit = calculateAttackDamage('blade', 0, 0, false, 0.1);
  assert.equal(bladeCrit.isCrit, true);
  assert.equal(bladeCrit.damage, Math.round(28 * 1.8));

  // Titan fire with combo
  const fireDmg = calculateAttackDamage('titan_fire', 10, 50, true, 0.9);
  // synergy = 1 + 0.25 = 1.25, combo = 1 + 0.5 = 1.5 => base 45 * 1.25 * 1.5 = 84
  assert.ok(fireDmg.damage > 45);

  // Titan plasma has highest base damage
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
  const scoreHit = calculateScoreGain(40, false, 2);
  // 40 * 1.5 = 60 + 0 + 20 = 80
  assert.equal(scoreHit, 80);

  const scoreKill = calculateScoreGain(50, true, 5);
  // 50 * 1.5 = 75 + 150 + 50 = 275
  assert.equal(scoreKill, 275);
});

test('coolTitanHeat dissipates when not firing', () => {
  const cooled = coolTitanHeat(80, 1.0, false);
  assert.equal(cooled, 55);

  const steady = coolTitanHeat(80, 1.0, true);
  assert.equal(steady, 80);

  const floor = coolTitanHeat(10, 1.0, false);
  assert.equal(floor, 0);
});

test('evaluateQuests progresses through the 4 stages', () => {
  const stats = { ...INITIAL_PLAYER_STATS, kills: 5 };
  const res1 = evaluateQuests(INITIAL_QUESTS, stats, 1000, false, false);
  assert.equal(res1.updatedQuests[0].status, 'completed');
  assert.equal(res1.updatedQuests[1].status, 'active');
  assert.equal(res1.newlyUnlocked, 'quest2');

  // Next: mounted kills
  const stats2 = { ...stats, isMounted: true, kills: 14 };
  const res2 = evaluateQuests(res1.updatedQuests, stats2, 1000, false, false);
  assert.equal(res2.updatedQuests[1].status, 'completed');
  assert.equal(res2.updatedQuests[2].status, 'active');
  assert.equal(res2.newlyUnlocked, 'quest3');

  // Next: Azrak defeated
  const res3 = evaluateQuests(res2.updatedQuests, stats2, 0, true, false);
  assert.equal(res3.updatedQuests[2].status, 'completed');
  assert.equal(res3.updatedQuests[3].status, 'active');
  assert.equal(res3.newlyUnlocked, 'quest4');

  // Next: Claimed Throne
  const res4 = evaluateQuests(res3.updatedQuests, stats2, 0, true, true);
  assert.equal(res4.updatedQuests[3].status, 'completed');
  assert.equal(res4.allCompleted, true);
});
