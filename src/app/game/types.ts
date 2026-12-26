export type GameState = 'title' | 'playing' | 'paused' | 'gameover' | 'victory';

export type QuestId = 'quest1' | 'quest2' | 'quest3' | 'quest4';

export interface Quest {
  id: QuestId;
  title: string;
  description: string;
  status: 'locked' | 'active' | 'completed';
  progress: number;
  maxProgress: number;
  badge: string;
}

export type PlayerWeapon = 'blade' | 'titan_fire' | 'titan_plasma';

export interface PlayerStats {
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  titanHeat: number;
  maxTitanHeat: number;
  isMounted: boolean;
  activeWeapon: PlayerWeapon;
  combo: number;
  comboTimer: number;
  score: number;
  raptorPackCount: number;
  kaiSynergy: number; // 0 - 100%
  kills: number;
}

export type EnemyType = 'fiend' | 'gargoyle' | 'brute' | 'azrak' | 'violet_skeleton';

export interface DamageResult {
  damage: number;
  isCrit: boolean;
  lethal: boolean;
  knockback: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  screenshake: boolean;
  controlsHelpVisible: boolean;
}
