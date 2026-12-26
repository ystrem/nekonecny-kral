import { DamageResult, PlayerStats, PlayerWeapon, Quest, QuestId } from './types';

export const INITIAL_PLAYER_STATS: PlayerStats = {
  hp: 100,
  maxHp: 100,
  energy: 100,
  maxEnergy: 100,
  titanHeat: 0,
  maxTitanHeat: 100,
  isMounted: false,
  activeWeapon: 'blade',
  combo: 0,
  comboTimer: 0,
  score: 0,
  raptorPackCount: 4,
  kaiSynergy: 20,
  kills: 0,
};

export const INITIAL_QUESTS: Quest[] = [
  {
    id: 'quest1',
    title: 'Spojenectví s Kostlivým Kaiem',
    description: 'Probojuj se zástupem fialových koster, získej Kaiův respekt a ovládni meč s černě temným a rudým ostřím.',
    status: 'active',
    progress: 0,
    maxProgress: 5,
    badge: 'Úkol 1',
  },
  {
    id: 'quest2',
    title: 'Jízda na Krvácejícím kostlivém T-Rexovi',
    description: 'Osvoboď fialovo-rudokrváceného kostlivého T-Rexe z Azrakovy moci, osedlej ho s Kaiem a zažehni rudý plamen i fialovou plazmu!',
    status: 'locked',
    progress: 0,
    maxProgress: 8,
    badge: 'Úkol 2',
  },
  {
    id: 'quest3',
    title: 'Svržení Azraka z Trůnu kosti',
    description: 'Zastav tyrana Azraka, jenž povstal z Trůnu kosti, a s armádou dravců mu zlom nadvládu nad světem!',
    status: 'locked',
    progress: 0,
    maxProgress: 1, // Azrak boss defeat
    badge: 'Úkol 3',
  },
  {
    id: 'quest4',
    title: 'Vzestup na Trůn kosti – NEKONEČNÝ KRÁL',
    description: 'Vystoupej na Trůn kosti, převezmi Korunu věčnosti a staň se Nekonečným králem vládnoucím navěky!',
    status: 'locked',
    progress: 0,
    maxProgress: 1,
    badge: 'Úkol 4',
  },
];

export function calculateAttackDamage(
  weapon: PlayerWeapon,
  combo: number,
  kaiSynergy: number,
  isMounted: boolean,
  randomVal = 0.5
): DamageResult {
  let baseDamage = 25;
  let knockback = 4;
  let critChance = 0.15;

  if (weapon === 'blade') {
    baseDamage = isMounted ? 35 : 28;
    knockback = 5;
    critChance = 0.2;
  } else if (weapon === 'titan_fire') {
    // Red flame sweep: continuous heavy damage
    baseDamage = 45;
    knockback = 8;
    critChance = 0.25;
  } else if (weapon === 'titan_plasma') {
    // Violet plasma beam: concentrated destructive burst
    baseDamage = 75;
    knockback = 12;
    critChance = 0.35;
  }

  // Synergy bonus: up to +50% at 100% synergy
  const synergyMultiplier = 1 + (kaiSynergy / 100) * 0.5;
  // Combo multiplier: up to +100% at combo >= 20
  const comboMultiplier = 1 + Math.min(combo * 0.05, 1.0);

  const isCrit = randomVal < critChance;
  const critMultiplier = isCrit ? 1.8 : 1.0;

  const totalDamage = Math.round(baseDamage * synergyMultiplier * comboMultiplier * critMultiplier);

  return {
    damage: totalDamage,
    isCrit,
    lethal: false,
    knockback,
  };
}

export function updateCombo(
  currentCombo: number,
  currentTimer: number,
  dt: number,
  didHit: boolean
): { combo: number; timer: number } {
  if (didHit) {
    return {
      combo: currentCombo + 1,
      timer: 3.5, // 3.5 seconds to sustain combo
    };
  }

  const newTimer = currentTimer - dt;
  if (newTimer <= 0) {
    return { combo: 0, timer: 0 };
  }
  return { combo: currentCombo, timer: newTimer };
}

export function calculateScoreGain(damage: number, isKill: boolean, combo: number): number {
  const base = Math.round(damage * 1.5);
  const killBonus = isKill ? 150 : 0;
  const comboBonus = combo * 10;
  return base + killBonus + comboBonus;
}

export function coolTitanHeat(heat: number, dt: number, isFiring: boolean): number {
  if (isFiring) return heat;
  const coolRate = 25; // 25 heat points per second
  return Math.max(0, heat - coolRate * dt);
}

export function evaluateQuests(
  quests: Quest[],
  stats: PlayerStats,
  azrakHp: number,
  azrakDefeated: boolean,
  claimedThrone: boolean
): { updatedQuests: Quest[]; newlyUnlocked: QuestId | null; allCompleted: boolean } {
  const updated = quests.map((q) => ({ ...q }));
  let newlyUnlocked: QuestId | null = null;

  // Quest 1: Spojenectví s Kostlivým Kaiem (kills >= 5)
  const q1 = updated[0];
  if (q1.status === 'active') {
    q1.progress = Math.min(stats.kills, q1.maxProgress);
    if (q1.progress >= q1.maxProgress) {
      q1.status = 'completed';
      if (updated[1].status === 'locked') {
        updated[1].status = 'active';
        newlyUnlocked = 'quest2';
      }
    }
  }

  // Quest 2: Jízda na Rudo-fialovém titánovi
  const q2 = updated[1];
  if (q2.status === 'active') {
    // Counts kills while mounted or titan attacks
    if (stats.isMounted) {
      q2.progress = Math.min(stats.kills - 5, q2.maxProgress);
    }
    if (q2.progress >= q2.maxProgress) {
      q2.status = 'completed';
      if (updated[2].status === 'locked') {
        updated[2].status = 'active';
        newlyUnlocked = 'quest3';
      }
    }
  }

  // Quest 3: Polapení a definitivní pád Azraka
  const q3 = updated[2];
  if (q3.status === 'active') {
    if (azrakDefeated || azrakHp <= 0) {
      q3.progress = 1;
      q3.status = 'completed';
      if (updated[3].status === 'locked') {
        updated[3].status = 'active';
        newlyUnlocked = 'quest4';
      }
    }
  }

  // Quest 4: Vzestup na trůn - NEKONEČNÝ KRÁL
  const q4 = updated[3];
  if (q4.status === 'active') {
    if (claimedThrone) {
      q4.progress = 1;
      q4.status = 'completed';
    }
  }

  const allCompleted = updated.every((q) => q.status === 'completed');

  return { updatedQuests: updated, newlyUnlocked, allCompleted };
}
