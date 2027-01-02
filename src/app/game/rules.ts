import {
  ChapterId,
  ChapterMeta,
  DamageResult,
  EnemyType,
  HeroConfig,
  InputSource,
  PlayerCount,
  PlayerStats,
  PlayerWeapon,
  Quest,
  QuestId,
  RealmMapNode,
} from './types';

export const CHAPTER_LIST: readonly ChapterMeta[] = [
  {
    id: 'throne',
    shortLabel: 'I. Trůn kosti',
    title: 'Trůn kosti',
    subtitle: 'Azrak & 2 T-Rexové',
  },
  {
    id: 'castle',
    shortLabel: 'II. Temný hrad',
    title: 'Temný hrad',
    subtitle: 'Příšery z Dark Ages',
  },
  {
    id: 'overworld',
    shortLabel: 'III. Cesta na 4 T-Rexech',
    title: 'Putování po zemi',
    subtitle: 'Jízda na 4 T-Rexech',
  },
];

export const CASTLE_ROOMS: readonly { name: string; subtitle: string }[] = [
  { name: 'Nádvoří hradu', subtitle: 'Říše Železa · Imp Stalker & Štítoví vojáci' },
  { name: 'Mrazivé podzemí', subtitle: 'Ledová říše · Mancubus & Agaddon Hunter' },
  { name: 'Krvavá zbrojnice', subtitle: 'Říše Krve · Vagary & Cyberdemon' },
];

export const OVERWORLD_TOTAL_DISTANCE = 4800;

export const OVERWORLD_ZONES: readonly { name: string; untilRatio: number }[] = [
  { name: 'Sopečná říše · Hřeben zkázy', untilRatio: 0.13 },
  { name: 'Jedová říše · Kyselé močály', untilRatio: 0.26 },
  { name: 'Zelená říše · Prastarý hvozd', untilRatio: 0.39 },
  { name: 'Pouštní říše · Písečná duna', untilRatio: 0.52 },
  { name: 'Blesková říše · Bouřkový hřbet', untilRatio: 0.65 },
  { name: 'Fialová říše · Kostěné sedlo', untilRatio: 0.78 },
  { name: 'Hvězdná říše · Křišťálová brána', untilRatio: 0.90 },
  { name: 'Zlatá říše · Nekonečný obzor', untilRatio: 1.01 },
];

export const TITAN_COUNT = 2;
export const OVERWORLD_TITAN_COUNT = 4;
export const NOVA_PASSIVE_CHARGE_PER_SEC = 7.5;
export const NOVA_KILL_CHARGE_BONUS = 9;
export const NOVA_DURATION = 1.45;

export interface RealmEnemyPair {
  realmName: string;
  monster: EnemyType;
  monsterLabel: string;
  boss: EnemyType;
  bossLabel: string;
}

export const OVERWORLD_REALM_SPAWNS: readonly RealmEnemyPair[] = [
  {
    realmName: 'Sopečná říše',
    monster: 'magma_golem',
    monsterLabel: 'Lávový golem',
    boss: 'magma_tyrant',
    bossLabel: 'SOPEČNÝ TYRANT',
  },
  {
    realmName: 'Jedová říše',
    monster: 'venom_spider',
    monsterLabel: 'Jedový pavouk',
    boss: 'plague_hydra',
    bossLabel: 'JEDOVATÁ HYDRA',
  },
  {
    realmName: 'Zelená říše',
    monster: 'moss_troll',
    monsterLabel: 'Mechový obr',
    boss: 'elder_treant',
    bossLabel: 'PRADÁVNÝ ENT',
  },
  {
    realmName: 'Pouštní říše',
    monster: 'sand_scorpion',
    monsterLabel: 'Písečný škorpion',
    boss: 'dune_pharaoh',
    bossLabel: 'FARAON DUN',
  },
  {
    realmName: 'Blesková říše',
    monster: 'storm_harpy',
    monsterLabel: 'Blesková harpyje',
    boss: 'thunder_drake',
    bossLabel: 'BLESKOVÝ DRAK',
  },
  {
    realmName: 'Fialová říše',
    monster: 'bone_reaper',
    monsterLabel: 'Kostěný žnec',
    boss: 'vagary',
    bossLabel: 'KOSTĚNÁ VAGARY',
  },
  {
    realmName: 'Hvězdná říše',
    monster: 'crystal_sentinel',
    monsterLabel: 'Křišťálový strážce',
    boss: 'star_archon',
    bossLabel: 'HVĚZDNÝ ARCHON',
  },
  {
    realmName: 'Zlatá říše',
    monster: 'gold_knight',
    monsterLabel: 'Zlatý šampion',
    boss: 'agaddon_hunter',
    bossLabel: 'ZLATÝ AGADDON',
  },
];

export function getBossDisplayName(type: EnemyType): string {
  switch (type) {
    case 'azrak':
      return 'AZRAK – Pán Trůnu kosti';
    case 'mancubus':
      return 'ŽELEZNÝ MANCUBUS';
    case 'frost_colossus':
      return 'LEDOVÝ KOLOSS';
    case 'cyberdemon':
      return 'KRVAVÝ CYBERDEMON';
    case 'magma_tyrant':
      return 'SOPEČNÝ TYRANT';
    case 'plague_hydra':
      return 'JEDOVATÁ HYDRA';
    case 'elder_treant':
      return 'PRADÁVNÝ ENT';
    case 'dune_pharaoh':
      return 'FARAON DUN';
    case 'thunder_drake':
      return 'BLESKOVÝ DRAK';
    case 'vagary':
      return 'KOSTĚNÁ VAGARY';
    case 'star_archon':
      return 'HVĚZDNÝ ARCHON';
    case 'agaddon_hunter':
      return 'ZLATÝ AGADDON';
    default:
      return 'MOCNÝ BOSS';
  }
}

export const REALM_MAP_NODES: readonly RealmMapNode[] = [
  {
    id: 'throne',
    label: 'Trůn kosti',
    realmName: 'Říše Popela',
    description: 'Azrak sedí na Trůnu kosti a po boku mu stojí 2 kostliví T-Rexové. Tady výprava začíná!',
    chapter: 'throne',
    x: 115,
    y: 455,
    color: '#a855f7',
    enemiesPreview: 'Boss: Azrak · Příšera: Fialový kostlivec',
    hasTrexMarker: true,
    markerKind: 'throne',
  },
  {
    id: 'castle_1',
    label: 'Nádvoří hradu',
    realmName: 'Říše Železa',
    description: 'Ocelové brány Temného hradu střeží Štítový voják a těžký Železný Mancubus.',
    chapter: 'castle',
    castleRoomIndex: 0,
    x: 235,
    y: 315,
    color: '#94a3b8',
    enemiesPreview: 'Boss: Železný Mancubus · Příšera: Štítový voják',
    hasTrexMarker: false,
    markerKind: 'castle',
  },
  {
    id: 'castle_2',
    label: 'Mrazivé podzemí',
    realmName: 'Ledová říše',
    description: 'Zamrzlé síně s ledovými krystaly, kde číhá Ledový přízrak a obří Ledový koloss.',
    chapter: 'castle',
    castleRoomIndex: 1,
    x: 355,
    y: 205,
    color: '#38bdf8',
    enemiesPreview: 'Boss: Ledový koloss · Příšera: Ledový přízrak',
    hasTrexMarker: false,
    markerKind: 'ice',
  },
  {
    id: 'castle_3',
    label: 'Krvavá zbrojnice',
    realmName: 'Říše Krve',
    description: 'Vrchol hradu zalitý rudou září! Brání ho Imp Stalker a Krvavý Cyberdemon.',
    chapter: 'castle',
    castleRoomIndex: 2,
    x: 470,
    y: 310,
    color: '#dc2626',
    enemiesPreview: 'Boss: Krvavý Cyberdemon · Příšera: Imp Stalker',
    hasTrexMarker: false,
    markerKind: 'blood',
  },
  {
    id: 'volcano',
    label: 'Hřeben zkázy',
    realmName: 'Sopečná říše',
    description: 'Výbuchy lávy a první míle velké jízdy na všech 4 kostlivých T-Rexech!',
    chapter: 'overworld',
    overworldStartRatio: 0,
    x: 560,
    y: 465,
    color: '#f97316',
    enemiesPreview: 'Boss: Sopečný tyrant · Příšera: Lávový golem',
    hasTrexMarker: true,
    markerKind: 'volcano',
  },
  {
    id: 'swamp',
    label: 'Kyselé močály',
    realmName: 'Jedová říše',
    description: 'Bublající zelené bažiny plné kyseliny a jedovatých mlh.',
    chapter: 'overworld',
    overworldStartRatio: 0.14,
    x: 685,
    y: 485,
    color: '#84cc16',
    enemiesPreview: 'Boss: Jedovatá hydra · Příšera: Jedový pavouk',
    hasTrexMarker: true,
    markerKind: 'swamp',
  },
  {
    id: 'forest',
    label: 'Prastarý hvozd',
    realmName: 'Zelená říše',
    description: 'Husté borové lesy nad průzračnou řekou, kudy se řítí celá smečka dravců.',
    chapter: 'overworld',
    overworldStartRatio: 0.27,
    x: 740,
    y: 345,
    color: '#10b981',
    enemiesPreview: 'Boss: Pradávný ent · Příšera: Mechový obr',
    hasTrexMarker: true,
    markerKind: 'forest',
  },
  {
    id: 'desert',
    label: 'Písečná duna',
    realmName: 'Pouštní říše',
    description: 'Rozpálené duny, pyramidy a písečná bouře pod žhavým sluncem.',
    chapter: 'overworld',
    overworldStartRatio: 0.40,
    x: 780,
    y: 210,
    color: '#eab308',
    enemiesPreview: 'Boss: Faraon dun · Příšera: Písečný škorpion',
    hasTrexMarker: true,
    markerKind: 'desert',
  },
  {
    id: 'storm',
    label: 'Bouřkový hřbet',
    realmName: 'Blesková říše',
    description: 'Temné mraky a šlehající blesky přímo nad hřbety čtyř T-Rexů.',
    chapter: 'overworld',
    overworldStartRatio: 0.53,
    x: 910,
    y: 215,
    color: '#60a5fa',
    enemiesPreview: 'Boss: Bleskový drak · Příšera: Blesková harpyje',
    hasTrexMarker: true,
    markerKind: 'storm',
  },
  {
    id: 'bones',
    label: 'Kostěné sedlo',
    realmName: 'Fialová říše',
    description: 'Údolí obřích dinosauřích žeber, kde čeká Kostěná Vagary a její žneci.',
    chapter: 'overworld',
    overworldStartRatio: 0.66,
    x: 960,
    y: 365,
    color: '#c084fc',
    enemiesPreview: 'Boss: Kostěná Vagary · Příšera: Kostěný žnec',
    hasTrexMarker: true,
    markerKind: 'bones',
  },
  {
    id: 'crystal',
    label: 'Křišťálová brána',
    realmName: 'Hvězdná říše',
    description: 'Zářící magické krystaly pod hvězdnou oblohou otevírají cestu k cíli.',
    chapter: 'overworld',
    overworldStartRatio: 0.79,
    x: 1080,
    y: 265,
    color: '#e879f9',
    enemiesPreview: 'Boss: Hvězdný archon · Příšera: Křišťálový strážce',
    hasTrexMarker: true,
    markerKind: 'crystal',
  },
  {
    id: 'citadel',
    label: 'Nekonečný obzor',
    realmName: 'Zlatá říše',
    description: 'Cíl celé výpravy! Zlatá citadela a strážní T-Rexové vítají Nekonečného krále.',
    chapter: 'overworld',
    overworldStartRatio: 0.91,
    x: 1165,
    y: 410,
    color: '#fbbf24',
    enemiesPreview: 'Boss: Zlatý Agaddon · Příšera: Zlatý šampion',
    hasTrexMarker: true,
    markerKind: 'citadel',
  },
];

export function getRealmMapNodeById(id: string): RealmMapNode | undefined {
  return REALM_MAP_NODES.find((node) => node.id === id);
}

export function findNextRealmNodeIndex(current: number, delta: number): number {
  const len = REALM_MAP_NODES.length;
  if (len === 0) return 0;
  return (((Math.trunc(current) + Math.trunc(delta)) % len) + len) % len;
}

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
  novaCharge: 100,
  novaMaxCharge: 100,
};

export const INITIAL_QUESTS: Quest[] = [
  {
    id: 'quest1',
    title: 'Spojenectví s Kostlivým Kaiem',
    description:
      'Probojuj se zástupem fialových koster, získej Kaiův respekt a osvoboď oba krvácející kostlivé T-Rexe!',
    status: 'active',
    progress: 0,
    maxProgress: 5,
    badge: 'Úkol 1',
  },
  {
    id: 'quest2',
    title: 'Jízda na dvou T-Rexech',
    description:
      'Osedlej rudého i fialového kostlivého T-Rexe ([T / Y]) a zažehni rudý plamen i fialovou plazmu!',
    status: 'locked',
    progress: 0,
    maxProgress: 8,
    badge: 'Úkol 2',
  },
  {
    id: 'quest3',
    title: 'Svržení Azraka z Trůnu kosti',
    description:
      'Zastav tyrana Azraka, jenž povstal z Trůnu kosti, s oběma T-Rexy i smečkou dravců!',
    status: 'locked',
    progress: 0,
    maxProgress: 1,
    badge: 'Úkol 3',
  },
  {
    id: 'quest4',
    title: 'Vzestup na Trůn kosti',
    description:
      'Vystoupej na Trůn kosti, převezmi Korunu věčnosti a otevři bránu do Temného hradu!',
    status: 'locked',
    progress: 0,
    maxProgress: 1,
    badge: 'Úkol 4',
  },
  {
    id: 'quest5',
    title: 'Cesta Temným hradem',
    description:
      'Projdi 3 síně hradu a poraz příšery z DOOM: The Dark Ages: Imp Stalkery, Štítové vojáky, Mancubuse, Agaddon Huntery, Vagary a Cyberdemona!',
    status: 'locked',
    progress: 0,
    maxProgress: 3,
    badge: 'Úkol 5',
  },
  {
    id: 'quest6',
    title: 'Putování po zemi na 4 T-Rexech',
    description:
      'Vydej se v sedlech všech 4 kostlivých T-Rexů napříč 8 jedinečnými říšemi (Sopečná, Jedová, Zelená, Pouštní, Blesková, Fialová, Hvězdná a Zlatá říše) až k Nekonečnému obzoru!',
    status: 'locked',
    progress: 0,
    maxProgress: 100,
    badge: 'Úkol 6',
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

export function normalizeChapterId(value: string | null | undefined): ChapterId {
  if (value === 'castle') return 'castle';
  if (value === 'overworld') return 'overworld';
  return 'throne';
}

export function createHeroConfigs(count: PlayerCount): HeroConfig[] {
  const safeCount = clampPlayerCount(count);
  return HERO_CONFIGS.slice(0, safeCount).map((h) => ({ ...h }));
}

export function assignHeroTitanIndex(heroIndex: number, titanCount = TITAN_COUNT): number {
  const safeCount = Math.max(1, titanCount);
  return Math.abs(Math.trunc(heroIndex)) % safeCount;
}

export function getCastleRoomTitle(roomIndex: number): string {
  const safe = Math.max(0, Math.min(CASTLE_ROOMS.length - 1, roomIndex));
  return CASTLE_ROOMS[safe].name;
}

export function getOverworldZoneTitle(distance: number): string {
  const ratio = Math.max(0, Math.min(1, distance / OVERWORLD_TOTAL_DISTANCE));
  for (const zone of OVERWORLD_ZONES) {
    if (ratio < zone.untilRatio) return zone.name;
  }
  return OVERWORLD_ZONES[OVERWORLD_ZONES.length - 1].name;
}

export function isDarkAgesEnemy(type: EnemyType): boolean {
  return (
    type === 'imp_stalker' ||
    type === 'shield_soldier' ||
    type === 'mancubus' ||
    type === 'agaddon_hunter' ||
    type === 'vagary' ||
    type === 'cyberdemon'
  );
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
    baseDamage = isMounted ? 38 : 30;
    knockback = 5;
    critChance = 0.2;
  } else if (weapon === 'titan_fire') {
    baseDamage = 48;
    knockback = 8;
    critChance = 0.25;
  } else if (weapon === 'titan_plasma') {
    baseDamage = 80;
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
  const coolRate = 28;
  return Math.max(0, heat - coolRate * dt);
}

export function chargeNova(current: number, max: number, amount: number): number {
  if (!Number.isFinite(amount) || amount <= 0) return Math.max(0, Math.min(max, current));
  return Math.max(0, Math.min(max, current + amount));
}

export function canTriggerNova(charge: number, max: number): boolean {
  return max > 0 && charge >= max;
}

export function isNovaSwipeGesture(dx: number, dy: number, elapsedMs: number): boolean {
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(elapsedMs)) return false;
  if (elapsedMs <= 0 || elapsedMs > 500) return false;
  return dy <= -105 && Math.abs(dy) >= Math.abs(dx) * 1.25;
}

export function evaluateQuests(
  quests: Quest[],
  stats: PlayerStats,
  azrakHp: number,
  azrakDefeated: boolean,
  claimedThrone: boolean,
  castleRoomsCleared = 0,
  overworldPercent = 0
): { updatedQuests: Quest[]; newlyUnlocked: QuestId | null; allCompleted: boolean } {
  const updated = quests.map((q) => ({ ...q }));
  let newlyUnlocked: QuestId | null = null;

  const q1 = updated[0];
  if (q1 && q1.status === 'active') {
    q1.progress = Math.min(stats.kills, q1.maxProgress);
    if (q1.progress >= q1.maxProgress) {
      q1.status = 'completed';
      if (updated[1] && updated[1].status === 'locked') {
        updated[1].status = 'active';
        newlyUnlocked = 'quest2';
      }
    }
  }

  const q2 = updated[1];
  if (q2 && q2.status === 'active') {
    if (stats.isMounted) {
      q2.progress = Math.min(Math.max(0, stats.kills - 5), q2.maxProgress);
    }
    if (q2.progress >= q2.maxProgress) {
      q2.status = 'completed';
      if (updated[2] && updated[2].status === 'locked') {
        updated[2].status = 'active';
        newlyUnlocked = 'quest3';
      }
    }
  }

  const q3 = updated[2];
  if (q3 && q3.status === 'active') {
    if (azrakDefeated || azrakHp <= 0) {
      q3.progress = 1;
      q3.status = 'completed';
      if (updated[3] && updated[3].status === 'locked') {
        updated[3].status = 'active';
        newlyUnlocked = 'quest4';
      }
    }
  }

  const q4 = updated[3];
  if (q4 && q4.status === 'active') {
    if (claimedThrone) {
      q4.progress = 1;
      q4.status = 'completed';
      if (updated[4] && updated[4].status === 'locked') {
        updated[4].status = 'active';
        newlyUnlocked = 'quest5';
      }
    }
  }

  const q5 = updated[4];
  if (q5 && q5.status === 'active') {
    q5.progress = Math.min(castleRoomsCleared, q5.maxProgress);
    if (castleRoomsCleared >= q5.maxProgress) {
      q5.status = 'completed';
      if (updated[5] && updated[5].status === 'locked') {
        updated[5].status = 'active';
        newlyUnlocked = 'quest6';
      }
    }
  }

  const q6 = updated[5];
  if (q6 && q6.status === 'active') {
    q6.progress = Math.max(0, Math.min(100, Math.round(overworldPercent)));
    if (q6.progress >= 100) {
      q6.status = 'completed';
    }
  }

  const allCompleted = updated.every((q) => q.status === 'completed');

  return { updatedQuests: updated, newlyUnlocked, allCompleted };
}
