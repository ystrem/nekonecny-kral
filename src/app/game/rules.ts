import {
  DamageResult,
  HeroConfig,
  InputSource,
  PlayerCount,
  PlayerStats,
  PlayerWeapon,
  Quest,
  QuestId,
} from './types';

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
    description:
      'Probojuj se zástupem fialových koster, získej Kaiův respekt a ovládni meč s černě temným a rudým ostřím.',
    status: 'active',
    progress: 0,
    maxProgress: 5,
    badge: 'Úkol 1',
  },
  {
    id: 'quest2',
    title: 'Jízda na Krvácejícím kostlivém T-Rexovi',
    description:
      'Osvoboď fialovo-rudokrváceného kostlivého T-Rexe z Azrakovy moci, osedlej ho a zažehni rudý plamen i fialovou plazmu!',
    status: 'locked',
    progress: 0,
    maxProgress: 8,
    badge: 'Úkol 2',
  },
  {
    id: 'quest3',
    title: 'Svržení Azraka z Trůnu kosti',
    description:
      'Zastav tyrana Azraka, jenž povstal z Trůnu kosti, a s armádou dravců mu zlom nadvládu nad světem!',
    status: 'locked',
    progress: 0,
    maxProgress: 1,
    badge: 'Úkol 3',
  },
  {
    id: 'quest4',
    title: 'Vzestup na Trůn kosti – NEKONEČNÝ KRÁL',
    description:
      'Vystoupej na Trůn kosti, převezmi Korunu věčnosti a staň se Nekonečným králem vládnoucím navěky!',
    status: 'locked',
    progress: 0,
    maxProgress: 1,
    badge: 'Úkol 4',
  },
];

export const HERO_CONFIGS: readonly HeroConfig[] = [
  {
    id: 0,
    label: 'H1',
    name: 'Vyvolený',
    primaryColor: '#252936',
    accentColor: '#ef4444',
    weaponColor: '#ff2e4c',
    isSkeleton: false,
    hasHorns: true,
    spawnOffsetX: -90,
    spawnOffsetY: 0,
  },
  {
    id: 1,
    label: 'H2',
    name: 'Kostlivý Kai',
    primaryColor: '#e7e2d5',
    accentColor: '#a855f7',
    weaponColor: '#dc2626',
    isSkeleton: true,
    hasHorns: false,
    spawnOffsetX: 90,
    spawnOffsetY: 0,
  },
  {
    id: 2,
    label: 'H3',
    name: 'Lovec dravců',
    primaryColor: '#1f4d3a',
    accentColor: '#34d399',
    weaponColor: '#10b981',
    isSkeleton: false,
    hasHorns: false,
    spawnOffsetX: -175,
    spawnOffsetY: 50,
  },
  {
    id: 3,
    label: 'H4',
    name: 'Strážce kostí',
    primaryColor: '#5c4118',
    accentColor: '#f59e0b',
    weaponColor: '#fbbf24',
    isSkeleton: false,
    hasHorns: true,
    spawnOffsetX: 175,
    spawnOffsetY: 50,
  },
];

export function clampPlayerCount(count: number): PlayerCount {
  if (!Number.isFinite(count)) return 1;
  const rounded = Math.round(count);
  if (rounded <= 1) return 1;
  if (rounded === 2) return 2;
  if (rounded === 3) return 3;
  return 4;
}

export function createHeroConfigs(count: PlayerCount): HeroConfig[] {
  const safeCount = clampPlayerCount(count);
  return HERO_CONFIGS.slice(0, safeCount).map((h) => ({ ...h }));
}

export function applyGamepadDeadzone(value: number, deadzone = 0.2): number {
  if (!Number.isFinite(value)) return 0;
  const abs = Math.abs(value);
  if (abs <= deadzone) return 0;
  const scaled = (abs - deadzone) / (1 - deadzone);
  return Math.sign(value) * Math.min(1, scaled);
}

export function normalizeMoveVector(x: number, y: number): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len <= 0.0001) return { x: 0, y: 0 };
  if (len > 1) return { x: x / len, y: y / len };
  return { x, y };
}

export function computeTeamHpPercent(
  heroes: readonly { hp: number; maxHp: number }[]
): number {
  if (heroes.length === 0) return 0;
  const totalHp = heroes.reduce((sum, h) => sum + Math.max(0, h.hp), 0);
  const totalMax = heroes.reduce((sum, h) => sum + Math.max(1, h.maxHp), 0);
  return Math.max(0, Math.min(100, Math.round((totalHp / totalMax) * 100)));
}

export function getControlLabel(source: InputSource, gamepadIndex: number | null): string {
  if (source === 'gamepad' && gamepadIndex !== null) {
    return `GP ${gamepadIndex + 1}`;
  }
  if (source === 'keyboard') return 'WASD';
  if (source === 'arrows') return 'Šipky';
  return 'AI';
}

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
    baseDamage = 45;
    knockback = 8;
    critChance = 0.25;
  } else if (weapon === 'titan_plasma') {
    baseDamage = 75;
    knockback = 12;
    critChance = 0.35;
  }

  const synergyMultiplier = 1 + (kaiSynergy / 100) * 0.5;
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
      timer: 3.5,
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
  const coolRate = 25;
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

  // Quest 2: Jízda na Krvácejícím kostlivém T-Rexovi
  const q2 = updated[1];
  if (q2.status === 'active') {
    if (stats.isMounted) {
      q2.progress = Math.min(Math.max(0, stats.kills - 5), q2.maxProgress);
    }
    if (q2.progress >= q2.maxProgress) {
      q2.status = 'completed';
      if (updated[2].status === 'locked') {
        updated[2].status = 'active';
        newlyUnlocked = 'quest3';
      }
    }
  }

  // Quest 3: Svržení Azraka z Trůnu kosti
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

  // Quest 4: Vzestup na Trůn kosti – NEKONEČNÝ KRÁL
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
