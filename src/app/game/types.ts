export type GameState = 'title' | 'map' | 'playing' | 'paused' | 'gameover' | 'victory';

export type ChapterId = 'throne' | 'castle' | 'overworld';

export type QuestId = 'quest1' | 'quest2' | 'quest3' | 'quest4' | 'quest5' | 'quest6';

export type PlayerCount = 1 | 2 | 3 | 4;

export type PlayerWeapon = 'blade' | 'titan_fire' | 'titan_plasma';

export type EnemyType =
  | 'fiend'
  | 'gargoyle'
  | 'brute'
  | 'azrak'
  | 'violet_skeleton'
  | 'imp_stalker'
  | 'shield_soldier'
  | 'mancubus'
  | 'agaddon_hunter'
  | 'vagary'
  | 'cyberdemon'
  | 'frost_wraith'
  | 'frost_colossus'
  | 'magma_golem'
  | 'magma_tyrant'
  | 'venom_spider'
  | 'plague_hydra'
  | 'moss_troll'
  | 'elder_treant'
  | 'sand_scorpion'
  | 'dune_pharaoh'
  | 'storm_harpy'
  | 'thunder_drake'
  | 'bone_reaper'
  | 'crystal_sentinel'
  | 'star_archon'
  | 'gold_knight';

export type InputSource = 'keyboard' | 'arrows' | 'gamepad' | 'ai';

export interface ChapterMeta {
  id: ChapterId;
  shortLabel: string;
  title: string;
  subtitle: string;
}

export interface RealmMapNode {
  id: string;
  label: string;
  realmName: string;
  description: string;
  chapter: ChapterId;
  castleRoomIndex?: number;
  overworldStartRatio?: number;
  x: number; // SVG 0..1280
  y: number; // SVG 0..720
  color: string;
  enemiesPreview: string;
  hasTrexMarker: boolean;
  markerKind:
    | 'throne'
    | 'castle'
    | 'ice'
    | 'blood'
    | 'volcano'
    | 'swamp'
    | 'forest'
    | 'desert'
    | 'storm'
    | 'bones'
    | 'crystal'
    | 'citadel';
}

export interface Quest {
  id: QuestId;
  title: string;
  description: string;
  status: 'locked' | 'active' | 'completed';
  progress: number;
  maxProgress: number;
  badge: string;
}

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
  novaCharge: number; // 0 - 100%
  novaMaxCharge: number;
}

export interface HeroConfig {
  id: number; // 0..3
  label: string; // H1..H4
  name: string;
  primaryColor: string;
  accentColor: string;
  weaponColor: string;
  isSkeleton: boolean;
  hasHorns: boolean;
  spawnOffsetX: number;
  spawnOffsetY: number;
}

export interface HeroHudSnapshot {
  id: number;
  label: string;
  name: string;
  color: string;
  accentColor: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  mounted: boolean;
  kills: number;
  inputSource: InputSource;
  gamepadIndex: number | null;
}

export interface GamepadSlotStatus {
  index: number; // 0..3
  connected: boolean;
  id: string;
  shortName: string;
}

export interface BossHudSnapshot {
  name: string;
  hp: number;
  maxHp: number;
  active: boolean;
  seated: boolean;
}

export interface ChapterHudSnapshot {
  id: ChapterId;
  title: string;
  zoneName: string;
  progress: number;
  maxProgress: number;
  gateOpen: boolean;
}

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
