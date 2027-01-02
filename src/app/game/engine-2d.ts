import { GameAudio } from './audio';
import { MultiInputManager, PlayerInputFrame } from './input-2d';
import {
  ARENA_BOTTOM,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  EnemyEntity,
  FloatingText2D,
  GestureTrailPoint,
  HeroEntity,
  NovaEffect2D,
  OVERWORLD_ROAD_BOTTOM,
  OVERWORLD_ROAD_TOP,
  Particle2D,
  Projectile2D,
  RaptorEntity,
  Renderer2D,
  SlashEffect2D,
  THRONE_X,
  THRONE_Y,
  TitanEntity,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './renderer-2d';
import {
  assignHeroTitanIndex,
  calculateAttackDamage,
  canTriggerNova,
  CASTLE_ROOMS,
  chargeNova,
  clampPlayerCount,
  computeTeamHpPercent,
  coolTitanHeat,
  createHeroConfigs,
  evaluateQuests,
  getBossDisplayName,
  getCastleRoomTitle,
  getOverworldZoneTitle,
  INITIAL_PLAYER_STATS,
  INITIAL_QUESTS,
  isNovaSwipeGesture,
  normalizeChapterId,
  NOVA_DURATION,
  NOVA_KILL_CHARGE_BONUS,
  NOVA_PASSIVE_CHARGE_PER_SEC,
  OVERWORLD_REALM_SPAWNS,
  OVERWORLD_TOTAL_DISTANCE,
  updateCombo,
} from './rules';
import {
  BossHudSnapshot,
  ChapterHudSnapshot,
  ChapterId,
  EnemyType,
  GamepadSlotStatus,
  GameState,
  HeroHudSnapshot,
  PlayerCount,
  PlayerStats,
  PlayerWeapon,
  Quest,
} from './types';

export interface HudCallbackBundle {
  onStateChange?: (state: GameState) => void;
  onStatsChange?: (stats: PlayerStats) => void;
  onQuestsChange?: (quests: Quest[]) => void;
  onHeroesChange?: (heroes: HeroHudSnapshot[]) => void;
  onGamepadsChange?: (slots: GamepadSlotStatus[]) => void;
  onBossChange?: (boss: BossHudSnapshot) => void;
  onChapterChange?: (chapter: ChapterHudSnapshot) => void;
  onMessage?: (msg: string, type: 'info' | 'quest' | 'critical') => void;
  onToggleQuestLog?: () => void;
  onTitanFreedChange?: (freed: boolean) => void;
}

const MAX_PARTICLES = 210;
const MAX_FLOATING_TEXTS = 56;

export class GameEngine2D {
  public audio = new GameAudio();
  public input = new MultiInputManager();
  private renderer: Renderer2D;
  private canvas: HTMLCanvasElement;
  private resizeObserver: ResizeObserver | null = null;

  public state: GameState = 'title';
  public chapter: ChapterId = 'throne';
  public selectedStartChapter: ChapterId = 'throne';
  public playerCount: PlayerCount = 4;
  public stats: PlayerStats = { ...INITIAL_PLAYER_STATS };
  public quests: Quest[] = INITIAL_QUESTS.map((q) => ({ ...q }));

  public callbacks: HudCallbackBundle = {};

  private heroes: HeroEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile2D[] = [];
  private raptors: RaptorEntity[] = [];
  private titans: TitanEntity[] = [];
  private azrak: EnemyEntity | null = null;
  private nextEnemyId = 1;

  private particles: Particle2D[] = [];
  private floatingTexts: FloatingText2D[] = [];
  private slashes: SlashEffect2D[] = [];
  private novaEffect: NovaEffect2D = {
    active: false,
    x: WORLD_WIDTH * 0.5,
    y: WORLD_HEIGHT * 0.5,
    elapsed: 0,
    duration: NOVA_DURATION,
    targetPoints: [],
  };
  private gestureTrail: GestureTrailPoint[] = [];
  private activePointers = new Map<number, { x: number; y: number; startX: number; startY: number; startTime: number }>();
  private boundPointerUp: ((e: PointerEvent) => void) | null = null;

  private rafId = 0;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private hudEmitTimer = 0;
  private raptorCommandCooldown = 0;
  private waveSpawnTimer = 0;
  private azrakDefeated = false;
  private claimedThrone = false;
  private castleRoomIndex = 0;
  private castleRoomsCleared = 0;
  private castleGateOpen = false;
  private overworldDistance = 0;
  private overworldSpawnTimer = 0;
  private overworldBossSpawned = false;
  private spawnedOverworldBosses = new Set<number>();
  private overworldCompanionFireCooldown = 1.6;
  private throneTransitionTimer = 0;
  private connectedCountLast = 0;

  constructor(private container: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'w-full h-full block';
    this.canvas.dataset['testid'] = 'game-canvas';
    this.canvas.setAttribute('aria-label', '2D herní aréna Nekonečný král');
    this.container.appendChild(this.canvas);

    this.renderer = new Renderer2D(this.canvas);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 4,
        life: 0,
        maxLife: 1,
        color: '#ef4444',
        gravity: 0,
      });
    }
    for (let i = 0; i < MAX_FLOATING_TEXTS; i++) {
      this.floatingTexts.push({
        active: false,
        x: 0,
        y: 0,
        vy: -40,
        text: '',
        color: '#ffffff',
        life: 0,
        maxLife: 1,
        scale: 1,
      });
    }

    this.input.onGamepadsChange = (slots) => {
      const count = slots.filter((s) => s.connected).length;
      if (count > this.connectedCountLast) {
        this.audio.playGamepadJoin();
      }
      this.connectedCountLast = count;
      this.callbacks.onGamepadsChange?.(slots);
    };

    this.bindCanvasPointers();
    this.setupResizeObserver();
    this.resetWorldEntities(this.playerCount, true, 'throne');
    this.setState('title');
    this.emitAllHud();

    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  private setupResizeObserver() {
    const updateSize = () => {
      const rect = this.container.getBoundingClientRect();
      this.renderer.resize(rect.width || window.innerWidth, rect.height || window.innerHeight);
    };
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(updateSize);
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('resize', updateSize);
    updateSize();
  }

  private bindCanvasPointers() {
    this.canvas.addEventListener('pointerdown', (e) => {
      const world = this.renderer.screenToWorld(e.clientX, e.clientY);
      this.input.setMouseWorld(world.x, world.y);

      const now = performance.now();
      this.activePointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        startTime: now,
      });

      // Two-finger simultaneous touch gesture triggers the screen-clearing Nova!
      if (e.pointerType === 'touch' && this.activePointers.size >= 2 && this.state === 'playing') {
        this.triggerNovaBlast(0);
        return;
      }

      if (e.button === 0) {
        this.input.setMouseDown(true);
      } else if (e.button === 2 && this.state === 'playing') {
        this.triggerSecondaryFromHud();
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const world = this.renderer.screenToWorld(e.clientX, e.clientY);
      this.input.setMouseWorld(world.x, world.y);

      const tracked = this.activePointers.get(e.pointerId);
      if (tracked && this.state === 'playing') {
        const dy = e.clientY - tracked.startY;
        tracked.x = e.clientX;
        tracked.y = e.clientY;
        // Show glowing golden swipe trail while dragging upward
        if (dy < -28) {
          this.gestureTrail.push({ x: world.x, y: world.y, life: 0.28, maxLife: 0.28 });
          if (this.gestureTrail.length > 26) this.gestureTrail.shift();
        }
      }
    });
    this.boundPointerUp = (e: PointerEvent) => {
      const tracked = this.activePointers.get(e.pointerId);
      if (tracked) {
        if (this.state === 'playing') {
          const dx = e.clientX - tracked.startX;
          const dy = e.clientY - tracked.startY;
          const elapsedMs = performance.now() - tracked.startTime;
          if (isNovaSwipeGesture(dx, dy, elapsedMs)) {
            this.triggerNovaBlast(0);
          }
        }
        this.activePointers.delete(e.pointerId);
      }
      if (this.activePointers.size === 0) {
        this.input.setMouseDown(false);
      }
    };
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerUp);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  public setPlayerCount(count: PlayerCount) {
    const clamped = clampPlayerCount(count);
    this.playerCount = clamped;
    if (this.state === 'title') {
      this.resetWorldEntities(clamped, true, this.selectedStartChapter);
      this.emitAllHud();
    }
  }

  public setStartChapter(chapter: ChapterId) {
    const normalized = normalizeChapterId(chapter);
    this.selectedStartChapter = normalized;
    if (this.state === 'title') {
      this.resetWorldEntities(this.playerCount, true, normalized);
      this.emitAllHud();
    }
  }

  private stateBeforeMap: GameState = 'title';

  public openMap() {
    if (this.state === 'map') return;
    this.stateBeforeMap = this.state === 'playing' ? 'paused' : this.state;
    this.input.clearAll();
    this.setState('map');
    this.emitAllHud();
  }

  public closeMap() {
    if (this.state !== 'map') return;
    this.input.clearAll();
    const restore = this.stateBeforeMap === 'paused' ? 'playing' : this.stateBeforeMap;
    this.setState(restore);
    this.emitAllHud();
  }

  public start(
    count?: PlayerCount,
    chapter?: ChapterId,
    options?: { castleRoomIndex?: number; overworldStartRatio?: number }
  ) {
    if (count !== undefined) {
      this.playerCount = clampPlayerCount(count);
    }
    const targetChapter = chapter ? normalizeChapterId(chapter) : this.selectedStartChapter;
    this.selectedStartChapter = targetChapter;
    this.input.clearAll();
    this.resetWorldEntities(this.playerCount, false, targetChapter);
    this.setState('playing');

    if (targetChapter === 'throne') {
      if (this.azrak) this.azrak.riseAnim = 1;
      this.cameraTrauma = 0.6;
      this.audio.playAzrakRoar();
      this.spawnParticles(THRONE_X, THRONE_Y - 10, '#a855f7', 34, 240);
      this.spawnParticles(THRONE_X + 200, THRONE_Y + 45, '#ef4444', 20, 180);
      this.spawnParticles(THRONE_X - 200, THRONE_Y + 45, '#c084fc', 20, 180);
      this.spawnEnemyWave(4, 'violet_skeleton');
      this.spawnEnemyWave(2, 'fiend');
      this.callbacks.onMessage?.(
        'Azrak povstal z Trůnu kosti se dvěma T-Rexy! Poraz fialové kostry a osvoboď oba titány!',
        'critical'
      );
    } else if (targetChapter === 'castle') {
      this.enterCastleChapter(false, options?.castleRoomIndex ?? 0);
    } else {
      this.enterOverworldChapter(false, options?.overworldStartRatio ?? 0);
    }

    this.emitAllHud();
  }

  public restart(count?: PlayerCount, chapter?: ChapterId) {
    this.start(count ?? this.playerCount, chapter ?? this.selectedStartChapter);
  }

  public returnToTitle() {
    this.input.clearAll();
    this.resetWorldEntities(this.playerCount, true, this.selectedStartChapter);
    this.setState('title');
    this.emitAllHud();
  }

  public pause() {
    if (this.state !== 'playing') return;
    this.setState('paused');
  }

  public resume() {
    if (this.state !== 'paused') return;
    this.input.clearAll();
    this.setState('playing');
  }

  public switchWeapon(weapon: PlayerWeapon) {
    if (weapon !== 'blade' && !this.stats.isMounted) {
      this.callbacks.onMessage?.(
        'Rudý plamen a fialová plazma jsou dostupné v sedle jednoho z T-Rexů!',
        'info'
      );
      return;
    }
    this.stats.activeWeapon = weapon;
    this.emitStats();
    const label =
      weapon === 'blade'
        ? 'Černě temný meč s rudým ostřím'
        : weapon === 'titan_fire'
          ? 'Krevně rudý plamen titána'
          : 'Fialová plazma zkázy';
    this.callbacks.onMessage?.(`Aktivní zbraň: ${label}`, 'info');
  }

  public toggleMount(heroId = 0) {
    if (this.chapter === 'overworld') {
      this.callbacks.onMessage?.('Na cestě po zemi jedete v sedlech všech 4 T-Rexů!', 'info');
      return;
    }
    if (this.titans.every((t) => !t.freed)) {
      this.callbacks.onMessage?.(
        'Nejdříve splň Úkol 1 (5 poražených) a zlom Azrakovu kletbu nad oběma T-Rexy!',
        'info'
      );
      return;
    }
    const hero = this.heroes.find((h) => h.config.id === heroId && h.alive) ?? this.heroes.find((h) => h.alive);
    if (!hero) return;

    if (hero.mounted && hero.mountedTitanId !== null) {
      const currentTitan = this.titans.find((t) => t.id === hero.mountedTitanId);
      if (currentTitan) {
        currentTitan.mountedByHeroId = null;
        hero.x = Math.min(ARENA_RIGHT - 40, currentTitan.x + 58);
        hero.y = currentTitan.y;
      }
      hero.mounted = false;
      hero.mountedTitanId = null;
      this.syncTeamMountedFlag();
      this.callbacks.onMessage?.(`${hero.config.name} sesedl z T-Rexe.`, 'info');
    } else {
      // Pick closest unmounted freed T-Rex!
      const freeTitans = this.titans.filter((t) => t.freed && t.mountedByHeroId === null);
      if (freeTitans.length === 0) {
        this.callbacks.onMessage?.('Oba T-Rexové už mají svého jezdce!', 'info');
        return;
      }
      freeTitans.sort(
        (a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y)
      );
      const chosen = freeTitans[0];
      hero.mounted = true;
      hero.mountedTitanId = chosen.id;
      chosen.mountedByHeroId = hero.config.id;
      chosen.jawOpen = 1;
      this.stats.isMounted = true;
      this.stats.activeWeapon = chosen.variant === 'violet' ? 'titan_plasma' : 'titan_fire';
      this.audio.playDinoRoar();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      this.spawnParticles(chosen.x, chosen.y - 30, chosen.variant === 'violet' ? '#c084fc' : '#ef4444', 24, 210);
      this.callbacks.onMessage?.(
        `${hero.config.name} osedlal: ${chosen.name}! [2] Rudý plamen · [3] Fialová plazma!`,
        'quest'
      );
    }
    this.emitAllHud();
  }

  private syncTeamMountedFlag() {
    const anyMounted = this.heroes.some((h) => h.mounted && h.alive);
    this.stats.isMounted = anyMounted;
    if (!anyMounted) {
      this.stats.activeWeapon = 'blade';
    }
  }

  public commandRaptors() {
    if (this.state !== 'playing') return;
    if (this.raptorCommandCooldown > 0) return;
    this.raptorCommandCooldown = 2.0;

    this.audio.playDinoRoar();
    const leadTitan = this.titans[0];
    const target = this.getNearestEnemy(leadTitan.x, leadTitan.y);
    if (!target) {
      this.callbacks.onMessage?.('Smečka dravců i oba T-Rexové jsou připraveni k útoku!', 'info');
      return;
    }

    for (let i = 0; i < this.raptors.length; i++) {
      const r = this.raptors[i];
      const ang = (i / this.raptors.length) * Math.PI * 2;
      r.x = target.x + Math.cos(ang) * 34;
      r.y = target.y + Math.sin(ang) * 24;
      r.facingX = target.x >= r.x ? 1 : -1;
    }
    if (target.shieldActive) {
      target.shieldActive = false;
      this.spawnFloatingText(target.x, target.y - 68, 'ŠTÍT ROZBIT!', '#fde047', 1.15);
    }
    this.damageEnemy(target, 72, true, 0);
    this.spawnParticles(target.x, target.y - 16, '#34d399', 20, 170);
    this.callbacks.onMessage?.('POVEL SMEČCE: Dravci roztrhali nepřátelskou linii!', 'info');
  }

  public triggerSecondaryFromHud() {
    if (!this.stats.isMounted) {
      const p1 = this.heroes[0];
      if (p1 && p1.alive) this.performHeroSpecial(p1);
    } else {
      const next: PlayerWeapon =
        this.stats.activeWeapon === 'titan_fire' ? 'titan_plasma' : 'titan_fire';
      this.switchWeapon(next);
    }
  }

  public triggerNovaBlast(heroId = 0) {
    if (this.state !== 'playing') return;
    if (!canTriggerNova(this.stats.novaCharge, this.stats.novaMaxCharge)) {
      const pct = Math.round((this.stats.novaCharge / Math.max(1, this.stats.novaMaxCharge)) * 100);
      this.callbacks.onMessage?.(`Světelná Nova se nabíjí (${pct}%)!`, 'info');
      return;
    }

    const caster =
      this.heroes.find((h) => h.config.id === heroId && h.alive) ??
      this.heroes.find((h) => h.alive) ??
      this.heroes[0];
    const origin = caster ? this.getHeroWorldPos(caster) : { x: WORLD_WIDTH * 0.5, y: WORLD_HEIGHT * 0.5 };

    this.stats.novaCharge = 0;
    this.hitstopTimer = 0.14;
    this.cameraTrauma = 1.0;
    this.audio.playNovaBlast();

    const targets: { x: number; y: number }[] = [];
    const activeEnemies = this.enemies.filter((e) => !e.isDead && !e.isSeated);
    let killedCount = 0;
    let protectedSeatedAzrak = false;

    for (const e of this.enemies) {
      if (e.isDead) continue;
      if (e.isSeated) {
        protectedSeatedAzrak = true;
        this.spawnParticles(e.x, e.y - 35, '#a855f7', 22, 180);
        this.spawnFloatingText(e.x, e.y - 84, 'ŠTÍT TRŮNU!', '#d8b4fe', 1.2);
        continue;
      }
      targets.push({ x: e.x, y: e.y });
      if (e.shieldActive) {
        e.shieldActive = false;
      }
      const lethalDmg = Math.max(e.hp, 9999);
      this.damageEnemy(e, lethalDmg, true, caster ? caster.config.id : 0, true);
      this.spawnParticles(e.x, e.y - 24, '#fef08a', 18, 280);
      this.spawnParticles(e.x, e.y - 24, '#c084fc', 12, 240);
      killedCount += 1;
    }

    // Vaporize all enemy projectiles on screen into golden sparks
    for (const p of this.projectiles) {
      if (p.fromEnemy) {
        this.spawnParticles(p.x, p.y - 16, '#fde047', 6, 150);
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.fromEnemy);

    // Massive golden & violet epicenter burst
    this.spawnParticles(origin.x, origin.y - 24, '#ffffff', 28, 360);
    this.spawnParticles(origin.x, origin.y - 24, '#fbbf24', 28, 320);
    this.spawnParticles(origin.x, origin.y - 24, '#c084fc', 22, 290);

    if (activeEnemies.length > 0) {
      const next = updateCombo(this.stats.combo, this.stats.comboTimer, 0, true);
      this.stats.combo = next.combo + Math.min(8, activeEnemies.length - 1);
      this.stats.comboTimer = next.timer;
    }

    this.novaEffect = {
      active: true,
      x: origin.x,
      y: origin.y,
      elapsed: 0,
      duration: NOVA_DURATION,
      targetPoints: targets,
    };

    const msg =
      killedCount > 0
        ? protectedSeatedAzrak
          ? `SVĚTELNÁ NOVA! Zničeno ${killedCount} nepřátel! Osvoboď oba T-Rexy proti Azrakovi!`
          : `SVĚTELNÁ NOVA! Všichni nepřátelé na obrazovce zničeni (${killedCount})!`
        : 'SVĚTELNÁ NOVA! Celá aréna očištěna světlem!';
    this.callbacks.onMessage?.(msg, 'quest');
    this.emitAllHud();
  }

  private setState(next: GameState) {
    this.state = next;
    if (typeof document !== 'undefined') {
      document.body.dataset['state'] = next === 'victory' ? 'gameover' : next;
    }
    this.callbacks.onStateChange?.(next);
  }

  private createDualTitans(chapter: ChapterId): TitanEntity[] {
    const freed = chapter !== 'throne';
    if (chapter === 'overworld') {
      return [
        {
          id: 0,
          name: 'Rudý T-Rex',
          variant: 'crimson',
          x: 420,
          y: 500,
          vx: 0,
          vy: 0,
          facingX: 1,
          facingY: 0,
          walkPhase: 0,
          freed: true,
          mountedByHeroId: this.playerCount > 0 ? 0 : null,
          jawOpen: 0,
          hitFlash: 0,
          activeBreath: 'none',
          breathTimer: 0,
          breathAngle: 0,
        },
        {
          id: 1,
          name: 'Fialový T-Rex',
          variant: 'violet',
          x: 455,
          y: 675,
          vx: 0,
          vy: 0,
          facingX: 1,
          facingY: 0,
          walkPhase: Math.PI,
          freed: true,
          mountedByHeroId: this.playerCount > 1 ? 1 : null,
          jawOpen: 0,
          hitFlash: 0,
          activeBreath: 'none',
          breathTimer: 0,
          breathAngle: 0,
        },
        {
          id: 2,
          name: 'Smaragdový T-Rex',
          variant: 'emerald',
          x: 195,
          y: 525,
          vx: 0,
          vy: 0,
          facingX: 1,
          facingY: 0,
          walkPhase: Math.PI * 0.5,
          freed: true,
          mountedByHeroId: this.playerCount > 2 ? 2 : null,
          jawOpen: 0,
          hitFlash: 0,
          activeBreath: 'none',
          breathTimer: 0,
          breathAngle: 0,
        },
        {
          id: 3,
          name: 'Zlatý T-Rex',
          variant: 'amber',
          x: 220,
          y: 700,
          vx: 0,
          vy: 0,
          facingX: 1,
          facingY: 0,
          walkPhase: Math.PI * 1.5,
          freed: true,
          mountedByHeroId: this.playerCount > 3 ? 3 : null,
          jawOpen: 0,
          hitFlash: 0,
          activeBreath: 'none',
          breathTimer: 0,
          breathAngle: 0,
        },
      ];
    }

    if (chapter === 'castle') {
      return [
        {
          id: 0,
          name: 'Rudý T-Rex',
          variant: 'crimson',
          x: 310,
          y: 355,
          vx: 0,
          vy: 0,
          facingX: 1,
          facingY: 0,
          walkPhase: 0,
          freed: true,
          mountedByHeroId: null,
          jawOpen: 0,
          hitFlash: 0,
          activeBreath: 'none',
          breathTimer: 0,
          breathAngle: 0,
        },
        {
          id: 1,
          name: 'Fialový T-Rex',
          variant: 'violet',
          x: 310,
          y: 660,
          vx: 0,
          vy: 0,
          facingX: 1,
          facingY: 0,
          walkPhase: Math.PI,
          freed: true,
          mountedByHeroId: null,
          jawOpen: 0,
          hitFlash: 0,
          activeBreath: 'none',
          breathTimer: 0,
          breathAngle: 0,
        },
      ];
    }

    // Throne room: TWO Skeletal T-Rexes flanking Azrak on the Throne of Bones!
    return [
      {
        id: 0,
        name: 'Rudý T-Rex',
        variant: 'crimson',
        x: THRONE_X + 215,
        y: THRONE_Y + 85,
        vx: 0,
        vy: 0,
        facingX: -1,
        facingY: 0.2,
        walkPhase: 0,
        freed,
        mountedByHeroId: null,
        jawOpen: 0,
        hitFlash: 0,
        activeBreath: 'none',
        breathTimer: 0,
        breathAngle: 0,
      },
      {
        id: 1,
        name: 'Fialový T-Rex',
        variant: 'violet',
        x: THRONE_X - 215,
        y: THRONE_Y + 85,
        vx: 0,
        vy: 0,
        facingX: 1,
        facingY: 0.2,
        walkPhase: Math.PI,
        freed,
        mountedByHeroId: null,
        jawOpen: 0,
        hitFlash: 0,
        activeBreath: 'none',
        breathTimer: 0,
        breathAngle: 0,
      },
    ];
  }

  private resetWorldEntities(playerCount: PlayerCount, forTitle: boolean, chapter: ChapterId) {
    this.chapter = chapter;
    this.stats = { ...INITIAL_PLAYER_STATS };
    this.quests = INITIAL_QUESTS.map((q) => ({ ...q }));
    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.azrakDefeated = false;
    this.claimedThrone = false;
    this.azrak = null;
    this.castleRoomIndex = 0;
    this.castleRoomsCleared = 0;
    this.castleGateOpen = false;
    this.overworldDistance = 0;
    this.overworldSpawnTimer = 1.6;
    this.overworldBossSpawned = false;
    this.spawnedOverworldBosses.clear();
    this.overworldCompanionFireCooldown = 1.8;
    this.throneTransitionTimer = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.raptorCommandCooldown = 0;
    this.waveSpawnTimer = 4.5;

    for (const p of this.particles) p.active = false;
    for (const t of this.floatingTexts) t.active = false;
    this.gestureTrail = [];
    this.activePointers.clear();
    this.novaEffect = {
      active: false,
      x: WORLD_WIDTH * 0.5,
      y: WORLD_HEIGHT * 0.5,
      elapsed: 0,
      duration: NOVA_DURATION,
      targetPoints: [],
    };

    this.titans = this.createDualTitans(chapter);

    const configs = createHeroConfigs(playerCount);
    this.heroes = configs.map((config, idx) => ({
      config,
      x: chapter === 'castle' ? 280 + (idx % 2) * 58 : THRONE_X + config.spawnOffsetX,
      y: chapter === 'castle' ? 485 + Math.floor(idx / 2) * 74 : 620 + config.spawnOffsetY,
      vx: 0,
      vy: 0,
      facingX: chapter === 'throne' ? (config.spawnOffsetX <= 0 ? 1 : -1) : 1,
      facingY: -1,
      hp: 100,
      maxHp: 100,
      alive: true,
      mounted: false,
      mountedTitanId: null,
      hitFlash: 0,
      attackTimer: 0,
      attackCooldown: 0,
      attackAngle: 0,
      dashTimer: 0,
      dashCooldown: 0,
      specialCooldown: 0,
      walkPhase: idx * 1.4,
      kills: 0,
      inputSource: idx === 0 ? 'keyboard' : 'ai',
      gamepadIndex: null,
      manualClaimed: idx === 0,
      respawnTimer: 0,
    }));

    const raptorColors = ['#1f5c43', '#3b5249', '#5a2d5e', '#234a66'];
    this.raptors = raptorColors.map((color, i) => ({
      x:
        chapter === 'overworld'
          ? 240 + i * 52
          : chapter === 'castle'
            ? 230 + (i % 2) * 44
            : THRONE_X + (i < 2 ? -250 - i * 44 : 250 + (i - 2) * 44),
      y:
        chapter === 'overworld'
          ? 730 + (i % 2) * 28
          : chapter === 'castle'
            ? 560 + Math.floor(i / 2) * 55
            : 675 + (i % 2) * 28,
      vx: 0,
      vy: 0,
      color,
      walkPhase: i * 1.1,
      facingX: 1,
      attackCooldown: 0.6,
    }));

    if (chapter === 'throne') {
      this.azrak = {
        id: this.nextEnemyId++,
        type: 'azrak',
        x: THRONE_X,
        y: THRONE_Y + 6,
        vx: 0,
        vy: 0,
        hp: 1100,
        maxHp: 1100,
        radius: 44,
        speed: 145,
        hitFlash: 0,
        telegraphTimer: 0,
        telegraphDuration: 0.75,
        attackCooldown: 2.2,
        walkPhase: 0,
        isDead: false,
        deathTimer: 0,
        facingX: 1,
        isSeated: true,
        riseAnim: 0,
        isBoss: true,
      };
      this.enemies.push(this.azrak);
      if (forTitle) {
        this.spawnSpecificEnemy('violet_skeleton', THRONE_X - 165, THRONE_Y + 185);
        this.spawnSpecificEnemy('violet_skeleton', THRONE_X + 165, THRONE_Y + 185);
      }
    } else if (chapter === 'castle') {
      for (let i = 0; i < 4; i++) {
        this.quests[i].status = 'completed';
        this.quests[i].progress = this.quests[i].maxProgress;
      }
      this.quests[4].status = 'active';
      this.azrakDefeated = true;
      this.claimedThrone = true;
      this.stats.kaiSynergy = 100;
      if (forTitle) {
        this.spawnSpecificEnemy('imp_stalker', 880, 410);
        this.spawnSpecificEnemy('shield_soldier', 840, 560);
        this.spawnSpecificEnemy('mancubus', 1020, 480);
        this.spawnSpecificEnemy('cyberdemon', 1080, 620);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        this.quests[i].status = 'completed';
        this.quests[i].progress = this.quests[i].maxProgress;
      }
      this.quests[5].status = 'active';
      this.azrakDefeated = true;
      this.claimedThrone = true;
      this.castleRoomsCleared = CASTLE_ROOMS.length;
      this.stats.kaiSynergy = 100;
      this.stats.isMounted = true;
      this.stats.activeWeapon = 'titan_fire';
      this.assignHeroesToBothTitans();
      if (forTitle) {
        this.overworldDistance = 900;
        this.spawnSpecificEnemy('imp_stalker', 910, 540);
        this.spawnSpecificEnemy('agaddon_hunter', 1030, 620);
      }
    }
  }

  private assignHeroesToBothTitans() {
    for (const t of this.titans) {
      t.mountedByHeroId = null;
    }
    this.heroes.forEach((h, i) => {
      const titanIdx = assignHeroTitanIndex(i, this.titans.length);
      h.mounted = true;
      h.mountedTitanId = titanIdx;
      const t = this.titans[titanIdx];
      h.x = t.x;
      h.y = t.y;
      if (t.mountedByHeroId === null) {
        t.mountedByHeroId = h.config.id;
      }
    });
  }

  private enterCastleChapter(preserveProgress: boolean, startRoom = 0) {
    const safeRoom = Math.max(0, Math.min(CASTLE_ROOMS.length - 1, Math.trunc(startRoom)));
    this.chapter = 'castle';
    this.castleRoomIndex = safeRoom;
    this.castleGateOpen = false;
    this.enemies = [];
    this.projectiles = [];
    this.azrak = null;
    this.throneTransitionTimer = 0;

    if (!preserveProgress) {
      this.castleRoomsCleared = safeRoom;
    }

    for (let i = 0; i < 4; i++) {
      this.quests[i].status = 'completed';
      this.quests[i].progress = this.quests[i].maxProgress;
    }
    this.quests[4].status = 'active';
    this.quests[4].progress = this.castleRoomsCleared;

    this.titans.forEach((t) => (t.freed = true));
    this.reviveAndHealTeam(100);
    this.spawnCastleRoom(safeRoom);
    this.audio.playQuestComplete();
    this.callbacks.onMessage?.(
      `KAPITOLA II: ${getCastleRoomTitle(safeRoom)}! Oba T-Rexové bojují s vámi proti příšerám z DOOM: The Dark Ages!`,
      'critical'
    );
    this.emitAllHud();
  }

  private spawnCastleRoom(roomIndex: number) {
    this.castleRoomIndex = roomIndex;
    this.castleGateOpen = false;
    this.enemies = [];
    this.projectiles = [];

    this.heroes.forEach((h, i) => {
      if (!h.alive) {
        h.alive = true;
        h.hp = Math.round(h.maxHp * 0.65);
      }
      if (!h.mounted) {
        h.x = 240 + (i % 2) * 56;
        h.y = 435 + Math.floor(i / 2) * 115;
        h.facingX = 1;
      }
    });

    this.titans.forEach((t, idx) => {
      t.x = 290;
      t.y = idx === 0 ? 375 : 655;
      t.facingX = 1;
      if (t.mountedByHeroId !== null) {
        const rider = this.heroes.find((h) => h.config.id === t.mountedByHeroId);
        if (rider) {
          rider.x = t.x;
          rider.y = t.y;
        }
      }
    });

    const extra = this.playerCount >= 3 ? 1 : 0;

    if (roomIndex === 0) {
      // Říše Železa — Štítový voják + Boss: Železný Mancubus
      this.spawnSpecificEnemy('mancubus', 1010, 510, true);
      this.spawnSpecificEnemy('shield_soldier', 760, 415);
      this.spawnSpecificEnemy('shield_soldier', 835, 610);
      this.spawnSpecificEnemy('shield_soldier', 920, 355);
      if (extra > 0) this.spawnSpecificEnemy('shield_soldier', 965, 665);
    } else if (roomIndex === 1) {
      // Ledová říše — Ledový přízrak + Boss: Ledový koloss
      this.spawnSpecificEnemy('frost_colossus', 1020, 515, true);
      this.spawnSpecificEnemy('frost_wraith', 775, 400);
      this.spawnSpecificEnemy('frost_wraith', 855, 615);
      this.spawnSpecificEnemy('frost_wraith', 935, 345);
      if (extra > 0) this.spawnSpecificEnemy('frost_wraith', 980, 675);
    } else {
      // Říše Krve — Imp Stalker + Boss: Krvavý Cyberdemon
      this.spawnSpecificEnemy('cyberdemon', 1030, 520, true);
      this.spawnSpecificEnemy('imp_stalker', 780, 395);
      this.spawnSpecificEnemy('imp_stalker', 860, 625);
      this.spawnSpecificEnemy('imp_stalker', 945, 355);
      if (extra > 0) this.spawnSpecificEnemy('imp_stalker', 960, 680);
    }
  }

  private enterOverworldChapter(preserveProgress: boolean, startRatio = 0) {
    const safeRatio = Math.max(0, Math.min(0.95, startRatio));
    this.chapter = 'overworld';
    this.overworldDistance = Math.round(OVERWORLD_TOTAL_DISTANCE * safeRatio);
    this.overworldSpawnTimer = 1.4;
    this.overworldBossSpawned = false;
    this.spawnedOverworldBosses.clear();
    this.enemies = [];
    this.projectiles = [];
    this.castleGateOpen = false;
    if (preserveProgress) {
      this.castleRoomsCleared = CASTLE_ROOMS.length;
    }

    for (let i = 0; i < 5; i++) {
      this.quests[i].status = 'completed';
      this.quests[i].progress = this.quests[i].maxProgress;
    }
    this.quests[5].status = 'active';
    this.quests[5].progress = Math.round(safeRatio * 100);

    this.reviveAndHealTeam(100);
    this.titans = this.createDualTitans('overworld');
    this.stats.isMounted = true;
    this.stats.activeWeapon = 'titan_fire';
    this.assignHeroesToBothTitans();

    const startBiome = Math.min(OVERWORLD_REALM_SPAWNS.length - 1, Math.floor(safeRatio * OVERWORLD_REALM_SPAWNS.length));
    const pair = OVERWORLD_REALM_SPAWNS[startBiome];
    this.spawnedOverworldBosses.add(startBiome);
    this.spawnSpecificEnemy(pair.monster, 1080, 485);
    this.spawnSpecificEnemy(pair.monster, 1185, 650);
    if (safeRatio < 0.92) {
      this.spawnSpecificEnemy(pair.boss, 1210, 560, true);
    }

    this.audio.playDinoRoar();
    this.audio.playQuestComplete();
    this.callbacks.onMessage?.(
      safeRatio >= 0.85
        ? `CÍL: ${pair.realmName}! Boss ${pair.bossLabel} i strážní T-Rexové u Zlaté citadely!`
        : `${pair.realmName}: Boss ${pair.bossLabel} & ${pair.monsterLabel}!`,
      'quest'
    );
    this.emitAllHud();
  }

  private reviveAndHealTeam(hpPercent: number) {
    for (const h of this.heroes) {
      h.alive = true;
      h.hp = Math.min(h.maxHp, Math.max(h.hp, Math.round((h.maxHp * hpPercent) / 100)));
      h.respawnTimer = 0;
    }
  }

  private spawnSpecificEnemy(type: EnemyType, x: number, y: number, forceBoss = false) {
    let hp = 80;
    let radius = 22;
    let speed = 115;
    let shieldActive = false;
    let isBoss = forceBoss;

    switch (type) {
      case 'violet_skeleton':
        hp = 78;
        radius = 22;
        speed = 118;
        break;
      case 'gargoyle':
        hp = 62;
        radius = 20;
        speed = 148;
        break;
      case 'fiend':
        hp = 92;
        radius = 25;
        speed = 104;
        break;
      case 'imp_stalker':
        hp = 68;
        radius = 22;
        speed = 148;
        break;
      case 'shield_soldier':
        hp = 125;
        radius = 25;
        speed = 92;
        shieldActive = true;
        break;
      case 'mancubus':
        hp = forceBoss ? 460 : 230;
        radius = forceBoss ? 42 : 36;
        speed = 68;
        break;
      case 'agaddon_hunter':
        hp = forceBoss ? 680 : 195;
        radius = forceBoss ? 44 : 30;
        speed = 132;
        break;
      case 'vagary':
        hp = 520;
        radius = 44;
        speed = 86;
        isBoss = true;
        break;
      case 'cyberdemon':
        hp = 640;
        radius = 48;
        speed = 98;
        isBoss = true;
        break;
      case 'frost_wraith':
        hp = 96;
        radius = 23;
        speed = 134;
        break;
      case 'frost_colossus':
        hp = 540;
        radius = 46;
        speed = 76;
        isBoss = true;
        break;
      case 'magma_golem':
        hp = 120;
        radius = 26;
        speed = 92;
        break;
      case 'magma_tyrant':
        hp = 480;
        radius = 46;
        speed = 82;
        isBoss = true;
        break;
      case 'venom_spider':
        hp = 88;
        radius = 24;
        speed = 138;
        break;
      case 'plague_hydra':
        hp = 520;
        radius = 48;
        speed = 78;
        isBoss = true;
        break;
      case 'moss_troll':
        hp = 135;
        radius = 28;
        speed = 84;
        break;
      case 'elder_treant':
        hp = 560;
        radius = 48;
        speed = 72;
        isBoss = true;
        break;
      case 'sand_scorpion':
        hp = 98;
        radius = 25;
        speed = 136;
        break;
      case 'dune_pharaoh':
        hp = 540;
        radius = 44;
        speed = 88;
        isBoss = true;
        break;
      case 'storm_harpy':
        hp = 84;
        radius = 23;
        speed = 158;
        break;
      case 'thunder_drake':
        hp = 580;
        radius = 50;
        speed = 104;
        isBoss = true;
        break;
      case 'bone_reaper':
        hp = 112;
        radius = 25;
        speed = 132;
        break;
      case 'crystal_sentinel':
        hp = 124;
        radius = 26;
        speed = 118;
        break;
      case 'star_archon':
        hp = 620;
        radius = 46;
        speed = 94;
        isBoss = true;
        break;
      case 'gold_knight':
        hp = 145;
        radius = 26;
        speed = 122;
        shieldActive = true;
        break;
      default:
        break;
    }

    this.enemies.push({
      id: this.nextEnemyId++,
      type,
      x,
      y,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      radius,
      speed,
      hitFlash: 0,
      telegraphTimer: 0,
      telegraphDuration: isBoss ? 0.8 : 0.55,
      attackCooldown: 0.9 + Math.random() * 0.9,
      walkPhase: Math.random() * 6,
      isDead: false,
      deathTimer: 0,
      facingX: -1,
      shieldActive,
      isBoss,
    });
  }

  private spawnEnemyWave(count: number, type: Exclude<EnemyType, 'azrak'>) {
    for (let i = 0; i < count; i++) {
      const side = Math.floor(Math.random() * 3);
      let sx = ARENA_LEFT + 90 + Math.random() * (ARENA_RIGHT - ARENA_LEFT - 180);
      let sy = ARENA_TOP + 90;
      if (side === 1) {
        sx = ARENA_LEFT + 70;
        sy = ARENA_TOP + 120 + Math.random() * 320;
      } else if (side === 2) {
        sx = ARENA_RIGHT - 70;
        sy = ARENA_TOP + 120 + Math.random() * 320;
      }
      this.spawnSpecificEnemy(type, sx, sy);
    }
  }

  private loop = (now: number) => {
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += dt;

    const inputs = this.input.pollFrame(this.playerCount);

    if (this.input.isKeyJustPressed('KeyM')) {
      this.audio.toggleMute();
    }
    if (this.input.isKeyJustPressed('KeyL')) {
      this.callbacks.onToggleQuestLog?.();
    }
    if (this.input.isKeyJustPressed('Digit1')) this.switchWeapon('blade');
    if (this.input.isKeyJustPressed('Digit2')) this.switchWeapon('titan_fire');
    if (this.input.isKeyJustPressed('Digit3')) this.switchWeapon('titan_plasma');

    const anyPause = inputs.some((f) => f.pauseJustPressed);
    const anyConfirm = inputs.some((f) => f.confirmJustPressed);

    if (this.input.isKeyJustPressed('KeyN') && this.state !== 'map') {
      this.openMap();
    }

    if (this.state === 'map') {
      // Map UI owns keyboard/mouse navigation; keep canvas idle underneath
    } else if (this.state === 'title') {
      if (anyConfirm) {
        this.start(this.playerCount, this.selectedStartChapter);
      }
      this.titans.forEach((t, idx) => {
        t.jawOpen = 0.25 + 0.15 * Math.sin(this.elapsedTime * 2.2 + idx * 1.4);
      });
      if (this.chapter === 'overworld') {
        this.overworldDistance = (this.overworldDistance + dt * 95) % OVERWORLD_TOTAL_DISTANCE;
        this.titans.forEach((t) => (t.walkPhase += dt * 7));
        this.raptors.forEach((r) => (r.walkPhase += dt * 11));
      }
      if (this.azrak) {
        this.azrak.facingX = Math.sin(this.elapsedTime * 0.6) >= 0 ? 1 : -1;
      }
      this.updateParticles(dt);
    } else if (this.state === 'paused') {
      if (anyPause || anyConfirm) {
        this.resume();
      }
    } else if (this.state === 'gameover') {
      if (anyConfirm) {
        this.restart(this.playerCount, 'throne');
      }
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
    } else if (this.state === 'victory') {
      if (anyConfirm) {
        this.restart(this.playerCount, 'throne');
      }
      // Keep ALL 4 T-Rexes celebrating & roaring live at the Golden Citadel finish line!
      this.titans.forEach((t, idx) => {
        t.jawOpen = 0.45 + 0.35 * Math.sin(this.elapsedTime * 3.8 + idx * 1.2);
        t.walkPhase += dt * 6;
      });
      this.raptors.forEach((r) => (r.walkPhase += dt * 9));
      if (Math.random() < dt * 12) {
        const sparkX = 160 + Math.random() * (WORLD_WIDTH - 320);
        const sparkY = 160 + Math.random() * 440;
        this.spawnParticles(sparkX, sparkY, Math.random() < 0.5 ? '#fde047' : '#c084fc', 3, 140);
      }
      this.updateParticles(dt);
      this.updateFloatingTexts(dt);
    } else if (this.state === 'playing') {
      if (anyPause) {
        this.pause();
      } else {
        this.updatePlaying(dt, inputs);
      }
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
      const mag = this.cameraTrauma * this.cameraTrauma * 14;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    let mountPromptTitanId: number | null = null;
    if (this.chapter !== 'overworld') {
      for (const t of this.titans) {
        if (
          t.freed &&
          t.mountedByHeroId === null &&
          this.heroes.some((h) => h.alive && Math.hypot(h.x - t.x, h.y - t.y) < 135)
        ) {
          mountPromptTitanId = t.id;
          break;
        }
      }
    }

    this.renderer.render({
      time: this.elapsedTime,
      chapter: this.chapter,
      castleRoomIndex: this.castleRoomIndex,
      castleGateOpen: this.castleGateOpen,
      overworldDistance: this.overworldDistance,
      overworldRidingAll: this.chapter === 'overworld',
      isTitle: this.state === 'title',
      heroes: this.heroes,
      enemies: this.enemies,
      projectiles: this.projectiles,
      raptors: this.raptors,
      titans: this.titans,
      azrak: this.azrak,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      slashes: this.slashes,
      crownAvailable: this.azrakDefeated && this.chapter === 'throne',
      crownClaimed: this.claimedThrone,
      shakeX,
      shakeY,
      activeWeapon: this.stats.activeWeapon,
      mountPromptTitanId,
      novaEffect: this.novaEffect,
      novaReady: canTriggerNova(this.stats.novaCharge, this.stats.novaMaxCharge),
      gestureTrail: this.gestureTrail,
    });

    this.input.endFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updatePlaying(dt: number, inputs: PlayerInputFrame[]) {
    this.updateNovaEffect(dt);
    this.updateGestureTrail(dt);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt * 0.35);
      return;
    }

    this.stats.energy = Math.min(this.stats.maxEnergy, this.stats.energy + dt * 18);
    this.stats.novaCharge = chargeNova(
      this.stats.novaCharge,
      this.stats.novaMaxCharge,
      NOVA_PASSIVE_CHARGE_PER_SEC * dt
    );
    if (this.raptorCommandCooldown > 0) this.raptorCommandCooldown -= dt;

    let anyBreathing = false;
    for (const t of this.titans) {
      if (t.jawOpen > 0) t.jawOpen = Math.max(0, t.jawOpen - dt * 2.5);
      if (t.hitFlash > 0) t.hitFlash -= dt;
      if (t.breathTimer > 0) {
        t.breathTimer -= dt;
        if (t.breathTimer <= 0) t.activeBreath = 'none';
      }
      if (t.activeBreath !== 'none') anyBreathing = true;
    }

    this.stats.titanHeat = coolTitanHeat(this.stats.titanHeat, dt, anyBreathing);

    const decayed = updateCombo(this.stats.combo, this.stats.comboTimer, dt, false);
    this.stats.combo = decayed.combo;
    this.stats.comboTimer = decayed.timer;

    if (this.chapter === 'overworld') {
      this.updateOverworldPlaying(dt, inputs);
    } else {
      for (let i = 0; i < this.heroes.length; i++) {
        this.updateHero(this.heroes[i], inputs[i], dt);
      }
      this.updateUnmountedTitans(dt);
    }

    this.stats.hp = computeTeamHpPercent(this.heroes);
    this.updateRaptors(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);

    if (this.chapter === 'throne') {
      const aliveMinions = this.enemies.filter((e) => !e.isDead && e.type !== 'azrak').length;
      this.waveSpawnTimer -= dt;
      if (!this.azrakDefeated && aliveMinions < 3 + this.playerCount && this.waveSpawnTimer <= 0) {
        this.waveSpawnTimer = 4.2;
        const roll = Math.random();
        const type: Exclude<EnemyType, 'azrak'> =
          roll < 0.55 ? 'violet_skeleton' : roll < 0.8 ? 'fiend' : 'gargoyle';
        this.spawnEnemyWave(2 + Math.floor(this.playerCount / 2), type);
      }

      if (this.azrakDefeated && !this.claimedThrone) {
        for (const h of this.heroes) {
          if (!h.alive) continue;
          const pos = this.getHeroWorldPos(h);
          if (Math.hypot(pos.x - THRONE_X, pos.y - (THRONE_Y + 35)) < 92) {
            this.claimThroneAndOpenCastle();
            break;
          }
        }
      }

      if (this.throneTransitionTimer > 0) {
        this.throneTransitionTimer -= dt;
        if (this.throneTransitionTimer <= 0) {
          this.enterCastleChapter(true);
          return;
        }
      }
    } else if (this.chapter === 'castle') {
      const aliveEnemies = this.enemies.filter((e) => !e.isDead).length;
      if (aliveEnemies === 0 && !this.castleGateOpen) {
        this.castleGateOpen = true;
        this.castleRoomsCleared = Math.max(this.castleRoomsCleared, this.castleRoomIndex + 1);
        this.evaluateAndAdvanceQuests();
        this.audio.playQuestComplete();
        const msg =
          this.castleRoomIndex >= CASTLE_ROOMS.length - 1
            ? 'HRAD DOBYT! Vyjdi zlatou branou vpravo na cestu po zemi se dvěma T-Rexy!'
            : `Síň vyčištěna! Vstoupit branou vpravo do další síně (${this.castleRoomIndex + 2}/3)!`;
        this.callbacks.onMessage?.(msg, 'quest');
      }

      if (this.castleGateOpen) {
        for (const h of this.heroes) {
          if (!h.alive) continue;
          const pos = this.getHeroWorldPos(h);
          if (pos.x >= ARENA_RIGHT - 90 && pos.y > 410 && pos.y < 670) {
            if (this.castleRoomIndex < CASTLE_ROOMS.length - 1) {
              this.reviveAndHealTeam(Math.min(100, this.stats.hp + 25));
              this.spawnCastleRoom(this.castleRoomIndex + 1);
              this.callbacks.onMessage?.(
                `Síň ${this.castleRoomIndex + 1}/3: ${getCastleRoomTitle(this.castleRoomIndex)}!`,
                'critical'
              );
              this.emitAllHud();
            } else {
              this.enterOverworldChapter(true);
            }
            return;
          }
        }
      }
    }

    this.updateSlashes(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    if (this.heroes.every((h) => !h.alive)) {
      this.setState('gameover');
      this.audio.playDefeatSting();
      this.callbacks.onMessage?.('Všichni bojovníci padli! Klikni na Zkusit znovu!', 'critical');
      this.emitAllHud();
      return;
    }

    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.08;
      this.emitAllHud();
    }
  }

  private getHeroWorldPos(h: HeroEntity): { x: number; y: number } {
    if (h.mounted && h.mountedTitanId !== null) {
      const t = this.titans.find((ti) => ti.id === h.mountedTitanId);
      if (t) return { x: t.x, y: t.y };
    }
    return { x: h.x, y: h.y };
  }

  private updateOverworldPlaying(dt: number, inputs: PlayerInputFrame[]) {
    const t0 = this.titans[0];
    const leaderFrame = inputs[0];

    if (this.heroes[0]) {
      this.heroes[0].inputSource = leaderFrame.gamepadIndex !== null ? 'gamepad' : 'keyboard';
      this.heroes[0].gamepadIndex = leaderFrame.gamepadIndex;
    }

    const marchBaseSpeed = 108;
    const speedBoost = leaderFrame.moveX > 0.1 ? 85 : leaderFrame.moveX < -0.1 ? -45 : 0;
    const forwardScroll = Math.max(45, marchBaseSpeed + speedBoost) * (leaderFrame.sprint ? 1.25 : 1);
    this.overworldDistance = Math.min(OVERWORLD_TOTAL_DISTANCE, this.overworldDistance + forwardScroll * dt);

    // Move Lead T-Rex (Rudý T-Rex)
    t0.x = Math.max(240, Math.min(680, t0.x + leaderFrame.moveX * 260 * dt));
    t0.y = Math.max(
      OVERWORLD_ROAD_TOP + 35,
      Math.min(OVERWORLD_ROAD_BOTTOM - 165, t0.y + leaderFrame.moveY * 260 * dt)
    );
    t0.facingX = 1;
    t0.walkPhase += dt * (forwardScroll * 0.085);

    // Move companion T-Rexes (Fialový, Smaragdový, Zlatý) — manual for claimed players, else 2x2 echelon formation!
    const formationOffsets = [
      { dx: 0, dy: 0 },
      { dx: 35, dy: 175 },
      { dx: -225, dy: 25 },
      { dx: -200, dy: 200 },
    ];
    for (let idx = 1; idx < this.titans.length; idx++) {
      const titan = this.titans[idx];
      const hero = this.heroes[idx];
      const frame = inputs[idx];
      const manual = Boolean(hero && frame && frame.hasManualInput);
      if (manual && hero && frame) {
        hero.manualClaimed = true;
        hero.inputSource = frame.gamepadIndex !== null ? 'gamepad' : idx === 1 ? 'arrows' : 'keyboard';
        hero.gamepadIndex = frame.gamepadIndex;
      }
      if (hero?.manualClaimed && frame) {
        titan.x = Math.max(140, Math.min(680, titan.x + frame.moveX * 260 * dt));
        titan.y = Math.max(
          OVERWORLD_ROAD_TOP + 30,
          Math.min(OVERWORLD_ROAD_BOTTOM - 18, titan.y + frame.moveY * 260 * dt)
        );
      } else {
        const off = formationOffsets[idx] ?? { dx: -160, dy: 90 };
        const targetX = Math.max(145, Math.min(680, t0.x + off.dx));
        const targetY = Math.max(
          OVERWORLD_ROAD_TOP + 30,
          Math.min(OVERWORLD_ROAD_BOTTOM - 18, t0.y + off.dy)
        );
        titan.x += (targetX - titan.x) * Math.min(1, dt * 4);
        titan.y += (targetY - titan.y) * Math.min(1, dt * 4);
      }
      titan.facingX = 1;
      titan.walkPhase += dt * (forwardScroll * (0.086 + idx * 0.004));
    }

    // Keep all heroes positioned on their assigned T-Rex saddle
    for (const h of this.heroes) {
      if (h.attackCooldown > 0) h.attackCooldown -= dt;
      if (h.specialCooldown > 0) h.specialCooldown -= dt;
      if (h.hitFlash > 0) h.hitFlash -= dt;
      if (!h.alive) continue;
      const myTitan = this.titans[h.mountedTitanId ?? 0] ?? t0;
      h.x = myTitan.x;
      h.y = myTitan.y;
      h.facingX = 1;
    }

    // Heroes trigger attacks on their assigned T-Rex!
    for (let i = 0; i < this.heroes.length; i++) {
      const h = this.heroes[i];
      const f = inputs[i];
      if (!h.alive) continue;
      const myTitan = this.titans[h.mountedTitanId ?? 0] ?? t0;
      if (f.raptorsJustPressed) this.commandRaptors();
      if (f.novaJustPressed) this.triggerNovaBlast(h.config.id);
      if (f.weaponCycleJustPressed) {
        const next: PlayerWeapon =
          this.stats.activeWeapon === 'titan_fire'
            ? 'titan_plasma'
            : this.stats.activeWeapon === 'titan_plasma'
              ? 'blade'
              : 'titan_fire';
        this.switchWeapon(next);
      }
      const wantAttack = f.attackJustPressed || (f.attackHeld && h.attackCooldown <= 0);
      if (wantAttack && h.attackCooldown <= 0) {
        const weapon: PlayerWeapon =
          i === 0 ? this.stats.activeWeapon : myTitan.variant === 'violet' ? 'titan_plasma' : 'titan_fire';
        this.performTitanAttack(h, myTitan, weapon);
      }
      if (f.specialJustPressed && h.specialCooldown <= 0) {
        const next: PlayerWeapon =
          this.stats.activeWeapon === 'titan_fire' ? 'titan_plasma' : 'titan_fire';
        this.switchWeapon(next);
        this.performTitanAttack(h, myTitan, next);
      }
    }

    // AI auto-fire for companion T-Rexes when they spot enemies ahead!
    this.overworldCompanionFireCooldown -= dt;
    if (this.overworldCompanionFireCooldown <= 0) {
      for (let idx = 1; idx < this.titans.length; idx++) {
        const companion = this.titans[idx];
        const rider = this.heroes[idx];
        if (rider?.manualClaimed) continue;
        const nearby = this.getNearestEnemy(companion.x + 220, companion.y);
        if (
          nearby &&
          nearby.x > companion.x &&
          nearby.x < companion.x + 480 &&
          Math.abs(nearby.y - companion.y) < 100
        ) {
          this.overworldCompanionFireCooldown = 1.4;
          const weapon: PlayerWeapon = companion.variant === 'violet' ? 'titan_plasma' : 'titan_fire';
          this.performTitanAttack(rider ?? this.heroes[0], companion, weapon, true);
          break;
        }
      }
    }

    // Spawn each realm's unique monster and unique boss as the 4 T-Rexes travel!
    const progressRatio = Math.max(0, Math.min(1, this.overworldDistance / OVERWORLD_TOTAL_DISTANCE));
    const pct = progressRatio * 100;
    const realmIdx = Math.min(OVERWORLD_REALM_SPAWNS.length - 1, Math.floor(progressRatio * OVERWORLD_REALM_SPAWNS.length));
    const realmPair = OVERWORLD_REALM_SPAWNS[realmIdx];

    this.overworldSpawnTimer -= dt;
    if (this.overworldSpawnTimer <= 0 && pct < 96) {
      this.overworldSpawnTimer = Math.max(1.5, 2.5 - this.playerCount * 0.2);
      const sy = OVERWORLD_ROAD_TOP + 38 + Math.random() * (OVERWORLD_ROAD_BOTTOM - OVERWORLD_ROAD_TOP - 76);
      this.spawnSpecificEnemy(realmPair.monster, WORLD_WIDTH + 60, sy);
    }

    if (!this.spawnedOverworldBosses.has(realmIdx) && pct < 97) {
      this.spawnedOverworldBosses.add(realmIdx);
      this.overworldBossSpawned = true;
      this.spawnSpecificEnemy(realmPair.boss, WORLD_WIDTH + 70, 565, true);
      this.spawnSpecificEnemy(realmPair.monster, WORLD_WIDTH + 135, 650);
      this.audio.playAzrakRoar();
      this.callbacks.onMessage?.(
        `Nová říše: ${realmPair.realmName}! Boss ${realmPair.bossLabel} & ${realmPair.monsterLabel}!`,
        'critical'
      );
    }

    this.evaluateAndAdvanceQuests();

    if (this.overworldDistance >= OVERWORLD_TOTAL_DISTANCE) {
      this.finishAllChaptersAndWin();
    }
  }

  private updateHero(hero: HeroEntity, frame: PlayerInputFrame, dt: number) {
    if (!hero.alive) {
      const livingAlly = this.heroes.find(
        (other) =>
          other.alive &&
          other.config.id !== hero.config.id &&
          Math.hypot(other.x - hero.x, other.y - hero.y) < 52
      );
      if (livingAlly) {
        hero.respawnTimer += dt;
        if (hero.respawnTimer >= 1.5) {
          hero.alive = true;
          hero.hp = Math.round(hero.maxHp * 0.6);
          hero.respawnTimer = 0;
          this.spawnParticles(hero.x, hero.y - 20, '#34d399', 16, 120);
          this.spawnFloatingText(hero.x, hero.y - 54, 'OŽIVEN!', '#34d399', 1.1);
        }
      }
      return;
    }

    if (hero.hitFlash > 0) hero.hitFlash -= dt;
    if (hero.attackTimer > 0) hero.attackTimer -= dt;
    if (hero.attackCooldown > 0) hero.attackCooldown -= dt;
    if (hero.dashTimer > 0) hero.dashTimer -= dt;
    if (hero.dashCooldown > 0) hero.dashCooldown -= dt;
    if (hero.specialCooldown > 0) hero.specialCooldown -= dt;

    if (frame.hasManualInput) {
      hero.manualClaimed = true;
      if (frame.gamepadIndex !== null) {
        hero.inputSource = 'gamepad';
        hero.gamepadIndex = frame.gamepadIndex;
      } else if (hero.config.id === 1) {
        hero.inputSource = 'arrows';
        hero.gamepadIndex = null;
      } else {
        hero.inputSource = 'keyboard';
        hero.gamepadIndex = null;
      }
    } else if (hero.config.id === 0) {
      hero.inputSource = frame.gamepadIndex !== null ? 'gamepad' : 'keyboard';
      hero.gamepadIndex = frame.gamepadIndex;
    } else if (!hero.manualClaimed) {
      hero.inputSource = 'ai';
      hero.gamepadIndex = null;
    }

    let moveX = 0;
    let moveY = 0;
    let wantAttack = false;
    let wantSpecial = false;
    let wantDash = false;
    let sprint = false;

    if (hero.inputSource === 'ai') {
      const target = this.getNearestEnemy(hero.x, hero.y);
      if (this.chapter === 'throne' && this.azrakDefeated) {
        const dx = THRONE_X - hero.x;
        const dy = THRONE_Y + 45 - hero.y;
        const d = Math.hypot(dx, dy);
        if (d > 40) {
          moveX = dx / d;
          moveY = dy / d;
        }
      } else if (this.chapter === 'castle' && this.castleGateOpen) {
        const dx = ARENA_RIGHT - 40 - hero.x;
        const dy = 540 - hero.y;
        const d = Math.hypot(dx, dy);
        if (d > 28) {
          moveX = dx / d;
          moveY = dy / d;
        }
      } else if (target) {
        const dx = target.x - hero.x;
        const dy = target.y - hero.y;
        const d = Math.hypot(dx, dy);
        const preferredDist = target.isBoss ? 86 : 52;
        if (d > preferredDist) {
          moveX = dx / d;
          moveY = dy / d;
        } else {
          hero.facingX = dx >= 0 ? 1 : -1;
          wantAttack = hero.attackCooldown <= 0;
        }
      } else {
        const p1 = this.heroes[0];
        if (p1 && p1.alive) {
          const dx = p1.x + hero.config.spawnOffsetX * 0.45 - hero.x;
          const dy = p1.y + hero.config.spawnOffsetY * 0.4 - hero.y;
          const d = Math.hypot(dx, dy);
          if (d > 65) {
            moveX = dx / d;
            moveY = dy / d;
          }
        }
      }
    } else {
      moveX = frame.moveX;
      moveY = frame.moveY;
      sprint = frame.sprint;
      wantAttack = frame.attackJustPressed || (frame.attackHeld && hero.attackCooldown <= 0);
      wantSpecial = frame.specialJustPressed;
      wantDash = frame.dashJustPressed;

      if (frame.mountJustPressed) this.toggleMount(hero.config.id);
      if (frame.raptorsJustPressed) this.commandRaptors();
      if (frame.novaJustPressed) this.triggerNovaBlast(hero.config.id);
      if (frame.weaponCycleJustPressed && hero.mounted) {
        const next: PlayerWeapon =
          this.stats.activeWeapon === 'titan_fire'
            ? 'titan_plasma'
            : this.stats.activeWeapon === 'titan_plasma'
              ? 'blade'
              : 'titan_fire';
        this.switchWeapon(next);
      }
    }

    const myTitan =
      hero.mounted && hero.mountedTitanId !== null
        ? this.titans.find((t) => t.id === hero.mountedTitanId)
        : undefined;
    const isMountedRider = Boolean(myTitan);
    const baseSpeed = isMountedRider ? 305 : 238;
    const speed = baseSpeed * (sprint ? 1.32 : 1) * (hero.dashTimer > 0 ? 2.4 : 1);

    if (wantDash && hero.dashCooldown <= 0 && !isMountedRider) {
      hero.dashTimer = 0.16;
      hero.dashCooldown = 0.9;
      this.audio.playDash();
      this.spawnParticles(hero.x, hero.y - 12, hero.config.accentColor, 8, 120);
    }

    hero.vx = moveX * speed;
    hero.vy = moveY * speed;

    if (myTitan) {
      myTitan.vx = hero.vx;
      myTitan.vy = hero.vy;
      myTitan.x = Math.max(ARENA_LEFT + 60, Math.min(ARENA_RIGHT - 55, myTitan.x + hero.vx * dt));
      myTitan.y = Math.max(ARENA_TOP + 35, Math.min(ARENA_BOTTOM - 10, myTitan.y + hero.vy * dt));
      if (Math.abs(moveX) > 0.08) myTitan.facingX = moveX >= 0 ? 1 : -1;
      if (Math.hypot(moveX, moveY) > 0.1) myTitan.walkPhase += dt * 11;
      hero.x = myTitan.x;
      hero.y = myTitan.y;
      hero.facingX = myTitan.facingX;
    } else {
      hero.x = Math.max(ARENA_LEFT + 34, Math.min(ARENA_RIGHT - 34, hero.x + hero.vx * dt));
      hero.y = Math.max(ARENA_TOP + 15, Math.min(ARENA_BOTTOM - 10, hero.y + hero.vy * dt));
      if (Math.abs(moveX) > 0.08) hero.facingX = moveX >= 0 ? 1 : -1;
      if (Math.hypot(moveX, moveY) > 0.1) {
        hero.facingY = moveY;
        hero.walkPhase += dt * 13;
      }
    }

    if (wantAttack && hero.attackCooldown <= 0) {
      if (myTitan) {
        this.performTitanAttack(hero, myTitan, this.stats.activeWeapon);
      } else {
        this.performHeroSlash(hero);
      }
    }

    if (wantSpecial && hero.specialCooldown <= 0) {
      if (myTitan) {
        const next: PlayerWeapon =
          this.stats.activeWeapon === 'titan_fire' ? 'titan_plasma' : 'titan_fire';
        this.switchWeapon(next);
        this.performTitanAttack(hero, myTitan, next);
      } else {
        this.performHeroSpecial(hero);
      }
    }
  }

  private performHeroSlash(hero: HeroEntity) {
    hero.attackTimer = 0.2;
    hero.attackCooldown = 0.28;
    const angle = hero.facingX >= 0 ? 0 : Math.PI;
    hero.attackAngle = angle;

    this.audio.playSwordSlash();
    this.slashes.push({
      x: hero.x + hero.facingX * 26,
      y: hero.y,
      angle,
      radius: 48,
      color: hero.config.weaponColor,
      life: 0.16,
      maxLife: 0.16,
      isWide: false,
    });

    let hitAny = false;
    for (const e of this.enemies) {
      if (e.isDead || e.isSeated) continue;
      const dx = e.x - hero.x;
      const dy = e.y - hero.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= e.radius + 76) {
        const inFront = hero.facingX >= 0 ? dx >= -18 : dx <= 18;
        if (inFront || dist < 44) {
          const dmg = calculateAttackDamage(
            'blade',
            this.stats.combo,
            this.stats.kaiSynergy,
            false,
            Math.random()
          );
          const shieldMod = e.shieldActive && e.facingX * dx < 0 ? 0.55 : 1;
          this.damageEnemy(e, Math.max(8, Math.round(dmg.damage * shieldMod)), dmg.isCrit, hero.config.id);
          const len = Math.max(1, dist);
          e.x += (dx / len) * 16;
          e.y += (dy / len) * 8;
          hitAny = true;
        }
      }
    }

    if (hitAny) {
      const next = updateCombo(this.stats.combo, this.stats.comboTimer, 0, true);
      this.stats.combo = next.combo;
      this.stats.comboTimer = next.timer;
    }
  }

  private performHeroSpecial(hero: HeroEntity) {
    if (this.stats.energy < 22) {
      if (hero.config.id === 0) {
        this.callbacks.onMessage?.('Nedostatek energie pro speciální úder!', 'info');
      }
      return;
    }
    this.stats.energy -= 22;
    hero.specialCooldown = 1.6;
    hero.attackTimer = 0.25;
    this.audio.playKaiStrike();
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);

    this.slashes.push({
      x: hero.x,
      y: hero.y,
      angle: 0,
      radius: 92,
      color: '#a855f7',
      life: 0.24,
      maxLife: 0.24,
      isWide: true,
    });
    this.spawnParticles(hero.x, hero.y - 20, '#c084fc', 24, 210);
    this.spawnParticles(hero.x, hero.y - 20, '#ef4444', 14, 180);

    for (const e of this.enemies) {
      if (e.isDead || e.isSeated) continue;
      if (Math.hypot(e.x - hero.x, e.y - hero.y) < 130 + e.radius) {
        if (e.shieldActive) {
          e.shieldActive = false;
          this.spawnFloatingText(e.x, e.y - 68, 'ŠTÍT ROZBIT!', '#fde047', 1.15);
        }
        this.damageEnemy(e, 86, true, hero.config.id);
      }
    }
  }

  private performTitanAttack(
    rider: HeroEntity,
    titan: TitanEntity,
    weapon: PlayerWeapon,
    ignoreHeat = false
  ) {
    if (weapon === 'blade') {
      rider.attackCooldown = 0.4;
      titan.jawOpen = 0.9;
      this.audio.playTitanStep();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
      this.spawnParticles(titan.x, titan.y, '#f97316', 24, 220);
      for (const e of this.enemies) {
        if (e.isDead || e.isSeated) continue;
        if (Math.hypot(e.x - titan.x, e.y - titan.y) < 155 + e.radius) {
          if (e.shieldActive) e.shieldActive = false;
          this.damageEnemy(e, 62, false, rider.config.id);
        }
      }
      return;
    }

    if (!ignoreHeat && this.stats.titanHeat >= this.stats.maxTitanHeat) {
      this.callbacks.onMessage?.('Žár titánů je na maximu! Nech je krátce vychladnout!', 'critical');
      return;
    }

    const isPlasma = weapon === 'titan_plasma';
    if (!ignoreHeat) {
      this.stats.titanHeat = Math.min(this.stats.maxTitanHeat, this.stats.titanHeat + (isPlasma ? 18 : 11));
      rider.attackCooldown = isPlasma ? 0.34 : 0.24;
    }
    titan.jawOpen = 1;
    titan.activeBreath = isPlasma ? 'plasma' : 'fire';
    titan.breathTimer = isPlasma ? 0.28 : 0.24;
    titan.breathAngle = titan.facingX >= 0 ? 0 : Math.PI;

    if (isPlasma) this.audio.playPlasmaBeam();
    else this.audio.playFireBreath();
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (isPlasma ? 0.32 : 0.18));

    const snoutX = titan.x + titan.facingX * 72;
    const snoutY = titan.y - 20;
    const range = isPlasma ? 480 : 320;
    const halfWidth = isPlasma ? 54 : 92;

    this.spawnParticles(
      snoutX + titan.facingX * 60,
      snoutY - 35,
      isPlasma ? '#d946ef' : '#ef4444',
      14,
      190
    );

    let hitAny = false;
    for (const e of this.enemies) {
      if (e.isDead || e.isSeated) continue;
      const forwardDist = (e.x - snoutX) * titan.facingX;
      const lateralDist = Math.abs(e.y - titan.y);
      if (forwardDist > -20 && forwardDist < range && lateralDist < halfWidth + e.radius) {
        if (e.shieldActive) {
          e.shieldActive = false;
          this.spawnFloatingText(e.x, e.y - 68, 'ŠTÍT ROZBIT!', '#fde047', 1.15);
        }
        const dmg = calculateAttackDamage(weapon, this.stats.combo, this.stats.kaiSynergy, true, Math.random());
        this.damageEnemy(e, dmg.damage, dmg.isCrit, rider.config.id);
        hitAny = true;
      }
    }

    if (hitAny) {
      const next = updateCombo(this.stats.combo, this.stats.comboTimer, 0, true);
      this.stats.combo = next.combo;
      this.stats.comboTimer = next.timer;
    }
  }

  private updateUnmountedTitans(dt: number) {
    const p1 = this.heroes.find((h) => h.alive);
    for (let i = 0; i < this.titans.length; i++) {
      const t = this.titans[i];
      if (t.mountedByHeroId !== null) continue;

      if (!t.freed && this.chapter === 'throne') {
        const side = i === 0 ? 1 : -1;
        const targetX = THRONE_X + side * 215 + Math.sin(this.elapsedTime * 0.7 + i) * 32;
        const targetY = THRONE_Y + 85;
        t.x += (targetX - t.x) * Math.min(1, dt * 2);
        t.y += (targetY - t.y) * Math.min(1, dt * 2);
        t.facingX = -side;
        continue;
      }

      if (!p1) continue;
      const offsetX = i === 0 ? 115 : -115;
      const offsetY = i === 0 ? -18 : 28;
      const tx = Math.max(ARENA_LEFT + 80, Math.min(ARENA_RIGHT - 80, p1.x + offsetX));
      const ty = Math.max(ARENA_TOP + 50, Math.min(ARENA_BOTTOM - 20, p1.y + offsetY));
      const dx = tx - t.x;
      const dy = ty - t.y;
      const d = Math.hypot(dx, dy);
      if (d > 26) {
        t.x += (dx / d) * 145 * dt;
        t.y += (dy / d) * 145 * dt;
        t.facingX = dx >= 0 ? 1 : -1;
        t.walkPhase += dt * 7;
      }
    }
  }

  private updateRaptors(dt: number) {
    const center =
      this.chapter === 'overworld' ? this.titans[0] : (this.heroes.find((h) => h.alive) ?? this.heroes[0]);
    if (!center) return;

    for (let i = 0; i < this.raptors.length; i++) {
      const r = this.raptors[i];
      if (r.attackCooldown > 0) r.attackCooldown -= dt;

      const target = this.getNearestEnemy(r.x, r.y);
      if (target && !target.isSeated && Math.hypot(target.x - r.x, target.y - r.y) < 280) {
        const dx = target.x - r.x;
        const dy = target.y - r.y;
        const d = Math.hypot(dx, dy);
        if (d > 34) {
          r.x += (dx / d) * 195 * dt;
          r.y += (dy / d) * 195 * dt;
          r.facingX = dx >= 0 ? 1 : -1;
          r.walkPhase += dt * 15;
        } else if (r.attackCooldown <= 0) {
          r.attackCooldown = 1.05;
          this.damageEnemy(target, 18, false, -1);
        }
      } else {
        const orbitAng = this.elapsedTime * 1.1 + (i / this.raptors.length) * Math.PI * 2;
        const tx = center.x + (this.chapter === 'overworld' ? -90 + i * 52 : Math.cos(orbitAng) * 110);
        const ty = center.y + (this.chapter === 'overworld' ? 175 + (i % 2) * 28 : Math.sin(orbitAng) * 70);
        const dx = tx - r.x;
        const dy = ty - r.y;
        const d = Math.hypot(dx, dy);
        if (d > 12) {
          r.x += (dx / d) * 185 * dt;
          r.y += (dy / d) * 185 * dt;
          r.facingX = this.chapter === 'overworld' ? 1 : dx >= 0 ? 1 : -1;
          r.walkPhase += dt * 12;
        }
      }
    }
  }

  private updateEnemies(dt: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;

      if (e.isDead) {
        e.deathTimer -= dt;
        if (e.deathTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      if (e.riseAnim && e.riseAnim > 0) {
        e.riseAnim = Math.max(0, e.riseAnim - dt * 0.9);
      }

      if (e.isSeated) continue;

      const targetHero = this.getNearestLivingHero(e.x, e.y);
      if (!targetHero) continue;

      const tPos = this.getHeroWorldPos(targetHero);
      const tx = tPos.x;
      const ty = tPos.y;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dist = Math.hypot(dx, dy);
      e.facingX = dx >= 0 ? 1 : -1;

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          const isRangedShooter =
            e.type === 'mancubus' || e.type === 'cyberdemon' || e.type === 'vagary';
          if (isRangedShooter && dist > 140) {
            this.fireEnemyProjectile(e, tx, ty);
          } else {
            const hitRadius = e.isBoss ? 148 : e.radius + 44;
            const dmg = e.isBoss ? 22 : e.type === 'agaddon_hunter' ? 16 : 11;
            if (e.type === 'azrak' || e.type === 'cyberdemon') {
              this.audio.playAzrakRoar();
              this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.5);
              this.spawnParticles(e.x, e.y, '#ef4444', 24, 240);
            }
            for (const h of this.heroes) {
              if (!h.alive) continue;
              const hp = this.getHeroWorldPos(h);
              if (Math.hypot(hp.x - e.x, hp.y - e.y) <= hitRadius) {
                this.damageHero(h, dmg);
              }
            }
          }
        }
        continue;
      }

      const engageDist =
        e.type === 'mancubus'
          ? 340
          : e.type === 'vagary'
            ? 270
            : e.isBoss
              ? 240
              : e.radius + 36;
      if (dist > engageDist) {
        const extraScroll = this.chapter === 'overworld' ? 50 : 0;
        e.x += (dx / dist) * (e.speed + extraScroll) * dt;
        e.y += (dy / dist) * e.speed * dt;
        e.walkPhase += dt * (e.speed * 0.08);
      } else {
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          e.telegraphDuration = e.isBoss ? 0.72 : 0.48;
          e.telegraphTimer = e.telegraphDuration;
          e.attackCooldown = e.type === 'mancubus' ? 2.4 : e.isBoss ? 2.2 : 1.75;
        }
      }
    }
  }

  private fireEnemyProjectile(enemy: EnemyEntity, tx: number, ty: number) {
    const dx = tx - enemy.x;
    const dy = ty - enemy.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed = enemy.type === 'cyberdemon' ? 370 : enemy.type === 'vagary' ? 320 : 285;
    const count = enemy.type === 'mancubus' ? 2 : 1;

    for (let i = 0; i < count; i++) {
      const spread = count === 2 ? (i === 0 ? -0.14 : 0.14) : 0;
      const baseAngle = Math.atan2(dy / len, dx / len) + spread;
      this.projectiles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        radius: enemy.type === 'cyberdemon' ? 14 : 11,
        damage: enemy.type === 'cyberdemon' ? 18 : 13,
        color: enemy.type === 'vagary' ? '#22c55e' : '#ef4444',
        coreColor: enemy.type === 'vagary' ? '#dcfce7' : '#fef08a',
        life: 3.0,
        maxLife: 3.0,
        fromEnemy: true,
      });
    }
  }

  private updateProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.life <= 0 || p.x < -50 || p.x > WORLD_WIDTH + 50 || p.y < 0 || p.y > WORLD_HEIGHT) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromEnemy) {
        let hit = false;
        for (const h of this.heroes) {
          if (!h.alive) continue;
          const pos = this.getHeroWorldPos(h);
          if (Math.hypot(pos.x - p.x, pos.y - p.y) < (h.mounted || this.chapter === 'overworld' ? 48 : 26) + p.radius) {
            this.damageHero(h, p.damage);
            this.spawnParticles(p.x, p.y - 20, p.color, 10, 140);
            hit = true;
            break;
          }
        }
        if (hit) this.projectiles.splice(i, 1);
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    isCrit: boolean,
    attackerHeroId: number,
    fromNova = false
  ) {
    if (enemy.isDead || enemy.isSeated) return;
    enemy.hp -= amount;
    enemy.hitFlash = 0.09;
    if (!fromNova) {
      this.audio.playHit(isCrit);
    }

    if (isCrit && !fromNova) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.16);
    }

    this.spawnParticles(
      enemy.x,
      enemy.y - 24,
      isCrit ? '#fbbf24' : enemy.type === 'vagary' ? '#4ade80' : enemy.type === 'violet_skeleton' ? '#c084fc' : '#ef4444',
      fromNova ? 8 : isCrit ? 12 : 6,
      fromNova ? 220 : 150
    );
    this.spawnFloatingText(
      enemy.x + (Math.random() - 0.5) * 18,
      enemy.y - 46,
      fromNova ? 'ZNIČEN!' : `${amount}`,
      isCrit ? '#fde047' : '#ffffff',
      fromNova ? 1.15 : isCrit ? 1.25 : 0.95
    );

    this.stats.score += fromNova ? Math.round(amount * 0.05) : Math.round(amount * 2);

    if (enemy.hp <= 0) {
      enemy.isDead = true;
      enemy.deathTimer = enemy.isBoss ? 0.65 : 0.4;
      this.stats.kills += 1;
      this.stats.score += enemy.isBoss ? 650 : 180;
      this.stats.kaiSynergy = Math.min(100, this.stats.kaiSynergy + 8);
      if (!fromNova) {
        this.stats.novaCharge = chargeNova(
          this.stats.novaCharge,
          this.stats.novaMaxCharge,
          NOVA_KILL_CHARGE_BONUS
        );
      }

      const hero = this.heroes.find((h) => h.config.id === attackerHeroId);
      if (hero) hero.kills += 1;

      if (enemy.type === 'azrak') {
        this.azrakDefeated = true;
        this.cameraTrauma = 0.9;
        this.spawnParticles(enemy.x, enemy.y - 30, '#fbbf24', 44, 280);
        this.spawnParticles(enemy.x, enemy.y - 30, '#a855f7', 30, 260);
        this.audio.playQuestComplete();
      } else if (enemy.isBoss) {
        this.cameraTrauma = 0.75;
        this.spawnParticles(enemy.x, enemy.y - 30, '#f97316', 36, 260);
      }
      this.evaluateAndAdvanceQuests();
    }
  }

  private damageHero(hero: HeroEntity, amount: number) {
    if (!hero.alive || hero.dashTimer > 0) return;
    const isProtectedOnTitan = hero.mounted || this.chapter === 'overworld';
    const finalDmg = isProtectedOnTitan ? Math.max(1, Math.round(amount * 0.4)) : amount;
    hero.hp = Math.max(0, hero.hp - finalDmg);
    hero.hitFlash = 0.14;
    if (isProtectedOnTitan) {
      const t = this.titans[hero.mountedTitanId ?? 0];
      if (t) t.hitFlash = 0.12;
    }
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.22);

    this.spawnFloatingText(hero.x, hero.y - 54, `-${finalDmg}`, '#f87171', 1.0);
    this.spawnParticles(hero.x, hero.y - 20, '#ef4444', 8, 120);

    if (hero.hp <= 0) {
      hero.alive = false;
      if (hero.mounted && this.chapter !== 'overworld') {
        const t = this.titans.find((ti) => ti.id === hero.mountedTitanId);
        if (t) t.mountedByHeroId = null;
        hero.mounted = false;
        hero.mountedTitanId = null;
        this.syncTeamMountedFlag();
      }
      this.spawnFloatingText(hero.x, hero.y - 68, `${hero.config.label} PADL!`, '#ef4444', 1.2);
    }
  }

  private evaluateAndAdvanceQuests() {
    const azrakHp = this.azrak ? Math.max(0, this.azrak.hp) : 0;
    const overworldPct = (this.overworldDistance / OVERWORLD_TOTAL_DISTANCE) * 100;
    const { updatedQuests, newlyUnlocked } = evaluateQuests(
      this.quests,
      this.stats,
      azrakHp,
      this.azrakDefeated,
      this.claimedThrone,
      this.castleRoomsCleared,
      overworldPct
    );
    this.quests = updatedQuests;

    if (newlyUnlocked) {
      this.audio.playQuestComplete();
      if (newlyUnlocked === 'quest2') {
        this.titans.forEach((t) => {
          t.freed = true;
          this.spawnParticles(t.x, t.y - 30, t.variant === 'violet' ? '#c084fc' : '#ef4444', 32, 240);
        });
        this.callbacks.onTitanFreedChange?.(true);
        this.audio.playDinoRoar();
        this.callbacks.onMessage?.(
          'KLETBA ZLOMENA! Oba kostliví T-Rexové přešli na vaši stranu! Stiskni [T / Y] a osedlejte je!',
          'quest'
        );
      } else if (newlyUnlocked === 'quest3') {
        if (this.azrak) {
          this.azrak.isSeated = false;
          this.azrak.x = THRONE_X;
          this.azrak.y = THRONE_Y + 115;
          this.azrak.riseAnim = 1;
        }
        this.spawnEnemyWave(3, 'violet_skeleton');
        this.audio.playAzrakRoar();
        this.cameraTrauma = 0.85;
        this.callbacks.onMessage?.(
          'AZRAK SESTOUPIL Z TRŮNU KOSTI! Sraz tyrana k zemi s oběma T-Rexy!',
          'critical'
        );
      } else if (newlyUnlocked === 'quest4') {
        this.callbacks.onMessage?.(
          'AZRAK PADL! Vystoupej na Trůn kosti a otevři bránu do Temného hradu!',
          'quest'
        );
      }
    }
    this.emitAllHud();
  }

  private claimThroneAndOpenCastle() {
    this.claimedThrone = true;
    this.throneTransitionTimer = 1.65;
    this.evaluateAndAdvanceQuests();
    this.audio.playAscensionFanfare();
    this.spawnParticles(THRONE_X, THRONE_Y - 15, '#fbbf24', 52, 290);
    this.spawnParticles(THRONE_X, THRONE_Y - 15, '#a855f7', 32, 250);
    this.callbacks.onMessage?.(
      'Koruna věčnosti získána! Otevírá se brána do Temného hradu (Dark Ages)...',
      'quest'
    );
    this.emitAllHud();
  }

  private finishAllChaptersAndWin() {
    this.evaluateAndAdvanceQuests();
    this.setState('victory');
    this.audio.playAscensionFanfare();
    this.titans.forEach((t) => {
      this.spawnParticles(t.x, t.y - 40, '#fbbf24', 36, 280);
    });
    this.callbacks.onMessage?.(
      'Na všech 4 T-Rexech jste dorazili k Nekonečnému obzoru! Jsi Nekonečný král!',
      'quest'
    );
    this.emitAllHud();
  }

  private getNearestEnemy(x: number, y: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestDist = Infinity;
    for (const e of this.enemies) {
      if (e.isDead || e.isSeated) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  private getNearestLivingHero(x: number, y: number): HeroEntity | null {
    let best: HeroEntity | null = null;
    let bestDist = Infinity;
    for (const h of this.heroes) {
      if (!h.alive) continue;
      const pos = this.getHeroWorldPos(h);
      const d = Math.hypot(pos.x - x, pos.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  private spawnParticles(x: number, y: number, color: string, count: number, speed: number) {
    let spawned = 0;
    for (const p of this.particles) {
      if (p.active) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(ang) * spd;
      p.vy = Math.sin(ang) * spd - 45;
      p.size = 3 + Math.random() * 5;
      p.life = 0.25 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.color = color;
      p.gravity = 240;
      spawned++;
      if (spawned >= count) break;
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1) {
    for (const t of this.floatingTexts) {
      if (t.active) continue;
      t.active = true;
      t.x = x;
      t.y = y;
      t.vy = -58;
      t.text = text;
      t.color = color;
      t.life = 0.65;
      t.maxLife = 0.65;
      t.scale = scale;
      break;
    }
  }

  private updateSlashes(dt: number) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      if (p.life <= 0) p.active = false;
    }
  }

  private updateFloatingTexts(dt: number) {
    for (const t of this.floatingTexts) {
      if (!t.active) continue;
      t.life -= dt;
      t.y += t.vy * dt;
      if (t.life <= 0) t.active = false;
    }
  }

  private updateNovaEffect(dt: number) {
    if (!this.novaEffect.active) return;
    this.novaEffect.elapsed += dt;
    if (this.novaEffect.elapsed >= this.novaEffect.duration) {
      this.novaEffect.active = false;
      this.novaEffect.targetPoints = [];
    }
  }

  private updateGestureTrail(dt: number) {
    for (let i = this.gestureTrail.length - 1; i >= 0; i--) {
      this.gestureTrail[i].life -= dt;
      if (this.gestureTrail[i].life <= 0) {
        this.gestureTrail.splice(i, 1);
      }
    }
  }

  private emitStats() {
    this.callbacks.onStatsChange?.({ ...this.stats });
  }

  private emitAllHud() {
    this.emitStats();
    this.callbacks.onQuestsChange?.(this.quests.map((q) => ({ ...q })));
    this.callbacks.onHeroesChange?.(
      this.heroes.map((h) => ({
        id: h.config.id,
        label: h.config.label,
        name: h.config.name,
        color: h.config.primaryColor,
        accentColor: h.config.accentColor,
        hp: Math.round(h.hp),
        maxHp: h.maxHp,
        alive: h.alive,
        mounted: h.mounted || this.chapter === 'overworld',
        kills: h.kills,
        inputSource: h.inputSource,
        gamepadIndex: h.gamepadIndex,
      }))
    );
    this.callbacks.onGamepadsChange?.(this.input.gamepadSlots.map((s) => ({ ...s })));
    this.callbacks.onTitanFreedChange?.(this.titans.some((t) => t.freed));

    const chapterSnap: ChapterHudSnapshot =
      this.chapter === 'throne'
        ? {
            id: 'throne',
            title: 'I. Trůn kosti',
            zoneName: this.azrakDefeated ? 'Koruna věčnosti' : 'Azrak & 2 T-Rexové',
            progress: this.azrakDefeated ? 1 : 0,
            maxProgress: 1,
            gateOpen: false,
          }
        : this.chapter === 'castle'
          ? {
              id: 'castle',
              title: 'II. Temný hrad',
              zoneName: `Síň ${this.castleRoomIndex + 1}/3 · ${getCastleRoomTitle(this.castleRoomIndex)}`,
              progress: this.castleRoomsCleared,
              maxProgress: CASTLE_ROOMS.length,
              gateOpen: this.castleGateOpen,
            }
          : {
              id: 'overworld',
              title: 'III. Cesta na 4 T-Rexech',
              zoneName: getOverworldZoneTitle(this.overworldDistance),
              progress: Math.round((this.overworldDistance / OVERWORLD_TOTAL_DISTANCE) * 100),
              maxProgress: 100,
              gateOpen: false,
            };
    this.callbacks.onChapterChange?.(chapterSnap);

    const activeBoss = this.enemies.find((e) => e.isBoss && !e.isDead && !e.isSeated);
    if (activeBoss) {
      this.callbacks.onBossChange?.({
        name: getBossDisplayName(activeBoss.type),
        hp: Math.max(0, Math.round(activeBoss.hp)),
        maxHp: activeBoss.maxHp,
        active: true,
        seated: false,
      });
    } else if (this.azrak) {
      this.callbacks.onBossChange?.({
        name: 'AZRAK – Pán Trůnu kosti',
        hp: Math.max(0, Math.round(this.azrak.hp)),
        maxHp: this.azrak.maxHp,
        active: false,
        seated: Boolean(this.azrak.isSeated),
      });
    } else {
      this.callbacks.onBossChange?.({
        name: '',
        hp: 0,
        maxHp: 1,
        active: false,
        seated: false,
      });
    }
  }

  public dispose() {
    cancelAnimationFrame(this.rafId);
    if (this.boundPointerUp) {
      window.removeEventListener('pointerup', this.boundPointerUp);
      window.removeEventListener('pointercancel', this.boundPointerUp);
      this.boundPointerUp = null;
    }
    this.input.destroy();
    this.resizeObserver?.disconnect();
    this.canvas.remove();
  }
}
