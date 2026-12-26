import { GameAudio } from './audio';
import { MultiInputManager, PlayerInputFrame } from './input-2d';
import {
  ARENA_BOTTOM,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  EnemyEntity,
  FloatingText2D,
  HeroEntity,
  Particle2D,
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
  calculateAttackDamage,
  clampPlayerCount,
  computeTeamHpPercent,
  coolTitanHeat,
  createHeroConfigs,
  evaluateQuests,
  INITIAL_PLAYER_STATS,
  INITIAL_QUESTS,
  updateCombo,
} from './rules';
import {
  BossHudSnapshot,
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
  onMessage?: (msg: string, type: 'info' | 'quest' | 'critical') => void;
  onToggleQuestLog?: () => void;
  onTitanFreedChange?: (freed: boolean) => void;
}

const MAX_PARTICLES = 180;
const MAX_FLOATING_TEXTS = 48;

export class GameEngine2D {
  public audio = new GameAudio();
  public input = new MultiInputManager();
  private renderer: Renderer2D;
  private canvas: HTMLCanvasElement;
  private resizeObserver: ResizeObserver | null = null;

  public state: GameState = 'title';
  public playerCount: PlayerCount = 4;
  public stats: PlayerStats = { ...INITIAL_PLAYER_STATS };
  public quests: Quest[] = INITIAL_QUESTS.map((q) => ({ ...q }));

  public callbacks: HudCallbackBundle = {};

  private heroes: HeroEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private raptors: RaptorEntity[] = [];
  private titan!: TitanEntity;
  private azrak: EnemyEntity | null = null;
  private nextEnemyId = 1;

  private particles: Particle2D[] = [];
  private floatingTexts: FloatingText2D[] = [];
  private slashes: SlashEffect2D[] = [];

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
  private connectedCountLast = 0;

  constructor(private container: HTMLElement) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'w-full h-full block';
    this.canvas.dataset['testid'] = 'game-canvas';
    this.canvas.setAttribute('aria-label', '2D herní aréna Nekonečný král');
    this.container.appendChild(this.canvas);

    this.renderer = new Renderer2D(this.canvas);

    // Pre-allocate zero-GC pools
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
    this.resetWorldEntities(this.playerCount, true);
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
      if (e.button === 0) {
        this.input.setMouseDown(true);
      } else if (e.button === 2 && this.state === 'playing') {
        this.triggerSecondaryFromHud();
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const world = this.renderer.screenToWorld(e.clientX, e.clientY);
      this.input.setMouseWorld(world.x, world.y);
    });
    window.addEventListener('pointerup', () => this.input.setMouseDown(false));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  public setPlayerCount(count: PlayerCount) {
    const clamped = clampPlayerCount(count);
    this.playerCount = clamped;
    if (this.state === 'title') {
      this.resetWorldEntities(clamped, true);
      this.emitAllHud();
    }
  }

  public start(count?: PlayerCount) {
    if (count !== undefined) {
      this.playerCount = clampPlayerCount(count);
    }
    this.input.clearAll();
    this.resetWorldEntities(this.playerCount, false);
    this.setState('playing');

    // Dramatic start: Azrak rises from the Throne of Bones!
    if (this.azrak) {
      this.azrak.riseAnim = 1;
    }
    this.cameraTrauma = 0.6;
    this.audio.playAzrakRoar();
    this.spawnParticles(THRONE_X, THRONE_Y - 10, '#a855f7', 34, 240);
    this.spawnParticles(THRONE_X + 120, THRONE_Y + 35, '#ef4444', 20, 180);

    // Spawn initial vanguard of Violet Skeletons + Fiend
    this.spawnEnemyWave(4, 'violet_skeleton');
    this.spawnEnemyWave(2, 'fiend');

    this.callbacks.onMessage?.(
      'Azrak povstal z Trůnu kosti! Poraz fialové kostry a osvoboď kostlivého T-Rexe!',
      'critical'
    );
    this.emitAllHud();
  }

  public restart(count?: PlayerCount) {
    this.start(count ?? this.playerCount);
  }

  public returnToTitle() {
    this.input.clearAll();
    this.resetWorldEntities(this.playerCount, true);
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
        'Rudý plamen a fialová plazma jsou dostupné v sedle kostlivého T-Rexe!',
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
    if (!this.titan.freed) {
      this.callbacks.onMessage?.(
        'Nejdříve splň Úkol 1 (5 poražených) a zlom Azrakovu kletbu nad T-Rexem!',
        'info'
      );
      return;
    }
    const hero = this.heroes.find((h) => h.config.id === heroId && h.alive) ?? this.heroes.find((h) => h.alive);
    if (!hero) return;

    if (this.titan.mountedByHeroId !== null) {
      // Dismount
      const rider = this.heroes.find((h) => h.config.id === this.titan.mountedByHeroId);
      if (rider) {
        rider.mounted = false;
        rider.x = Math.min(ARENA_RIGHT - 40, this.titan.x + 56);
        rider.y = this.titan.y;
      }
      this.titan.mountedByHeroId = null;
      this.stats.isMounted = false;
      this.stats.activeWeapon = 'blade';
      this.callbacks.onMessage?.('Sesedl jsi z krvácejícího kostlivého T-Rexe.', 'info');
    } else {
      // Mount
      hero.mounted = true;
      this.titan.mountedByHeroId = hero.config.id;
      this.stats.isMounted = true;
      this.stats.activeWeapon = 'titan_fire';
      this.titan.jawOpen = 1;
      this.audio.playDinoRoar();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      this.spawnParticles(this.titan.x, this.titan.y - 30, '#ef4444', 24, 210);
      this.spawnParticles(this.titan.x, this.titan.y - 30, '#a855f7', 18, 210);
      this.callbacks.onMessage?.(
        `${hero.config.name} osedlal kostlivého T-Rexe! [2] Rudý plamen · [3] Fialová plazma!`,
        'quest'
      );
    }
    this.emitAllHud();
  }

  public commandRaptors() {
    if (this.state !== 'playing') return;
    if (this.raptorCommandCooldown > 0) return;
    this.raptorCommandCooldown = 2.0;

    this.audio.playDinoRoar();
    const target = this.getNearestEnemy(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.55);
    if (!target) {
      this.callbacks.onMessage?.('Smečka dravců je připravena k útoku!', 'info');
      return;
    }

    for (let i = 0; i < this.raptors.length; i++) {
      const r = this.raptors[i];
      const ang = (i / this.raptors.length) * Math.PI * 2;
      r.x = target.x + Math.cos(ang) * 34;
      r.y = target.y + Math.sin(ang) * 24;
      r.facingX = target.x >= r.x ? 1 : -1;
    }
    this.damageEnemy(target, 65, true, 0);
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

  private setState(next: GameState) {
    this.state = next;
    if (typeof document !== 'undefined') {
      document.body.dataset['state'] = next === 'victory' ? 'gameover' : next;
    }
    this.callbacks.onStateChange?.(next);
  }

  private resetWorldEntities(playerCount: PlayerCount, forTitle: boolean) {
    this.stats = { ...INITIAL_PLAYER_STATS };
    this.quests = INITIAL_QUESTS.map((q) => ({ ...q }));
    this.enemies = [];
    this.slashes = [];
    this.azrakDefeated = false;
    this.claimedThrone = false;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.raptorCommandCooldown = 0;
    this.waveSpawnTimer = 4.5;

    for (const p of this.particles) p.active = false;
    for (const t of this.floatingTexts) t.active = false;

    // Build 1..4 Heroes
    const configs = createHeroConfigs(playerCount);
    this.heroes = configs.map((config, idx) => ({
      config,
      x: THRONE_X + config.spawnOffsetX,
      y: 620 + config.spawnOffsetY,
      vx: 0,
      vy: 0,
      facingX: config.spawnOffsetX <= 0 ? 1 : -1,
      facingY: -1,
      hp: 100,
      maxHp: 100,
      alive: true,
      mounted: false,
      hitFlash: 0,
      attackTimer: 0,
      attackCooldown: 0,
      attackAngle: -Math.PI / 2,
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

    // Build Raptors flanking heroes
    const raptorColors = ['#1f5c43', '#3b5249', '#5a2d5e', '#234a66'];
    this.raptors = raptorColors.map((color, i) => ({
      x: THRONE_X + (i < 2 ? -250 - i * 44 : 250 + (i - 2) * 44),
      y: 675 + (i % 2) * 28,
      vx: 0,
      vy: 0,
      color,
      walkPhase: i * 1.1,
      facingX: i < 2 ? 1 : -1,
      attackCooldown: 0.6,
    }));

    // Bleeding Violet-Crimson Skeletal T-Rex starts guarding the Throne of Bones for Azrak!
    this.titan = {
      x: THRONE_X + 195,
      y: THRONE_Y + 75,
      vx: 0,
      vy: 0,
      facingX: -1,
      facingY: 0.2,
      walkPhase: 0,
      freed: false,
      mountedByHeroId: null,
      jawOpen: 0,
      hitFlash: 0,
      activeBreath: 'none',
      breathTimer: 0,
      breathAngle: 0,
    };

    // Azrak seated on the Throne of Bones right from the start!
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
    };
    this.enemies.push(this.azrak);

    // On Title screen, place two flanking violet skeleton guards near the Throne of Bones
    if (forTitle) {
      this.spawnSpecificEnemy('violet_skeleton', THRONE_X - 180, THRONE_Y + 95);
      this.spawnSpecificEnemy('violet_skeleton', THRONE_X - 240, THRONE_Y + 145);
      this.spawnSpecificEnemy('violet_skeleton', THRONE_X + 275, THRONE_Y + 135);
    }
  }

  private spawnSpecificEnemy(type: EnemyType, x: number, y: number) {
    let hp = 80;
    let radius = 22;
    let speed = 115;
    if (type === 'violet_skeleton') {
      hp = 78;
      radius = 22;
      speed = 118;
    } else if (type === 'gargoyle') {
      hp = 62;
      radius = 20;
      speed = 148;
    } else if (type === 'fiend') {
      hp = 92;
      radius = 25;
      speed = 104;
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
      telegraphDuration: 0.5,
      attackCooldown: 1 + Math.random() * 0.9,
      walkPhase: Math.random() * 6,
      isDead: false,
      deathTimer: 0,
      facingX: x < THRONE_X ? 1 : -1,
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

    // Global keyboard/gamepad shortcuts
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

    if (this.state === 'title') {
      if (anyConfirm) {
        this.start(this.playerCount);
      }
      // Animate subtle idle motion on Title screen
      this.titan.jawOpen = 0.25 + 0.15 * Math.sin(this.elapsedTime * 2.2);
      if (this.azrak) {
        this.azrak.facingX = Math.sin(this.elapsedTime * 0.6) >= 0 ? 1 : -1;
      }
      this.updateParticles(dt);
    } else if (this.state === 'paused') {
      if (anyPause || anyConfirm) {
        this.resume();
      }
    } else if (this.state === 'gameover' || this.state === 'victory') {
      if (anyConfirm) {
        this.restart(this.playerCount);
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

    // Camera shake decay
    let shakeX = 0;
    let shakeY = 0;
    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);
      const mag = this.cameraTrauma * this.cameraTrauma * 14;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
    }

    // Render frame
    const mountPromptVisible =
      this.titan.freed &&
      this.titan.mountedByHeroId === null &&
      this.heroes.some((h) => h.alive && Math.hypot(h.x - this.titan.x, h.y - this.titan.y) < 130);

    this.renderer.render({
      time: this.elapsedTime,
      isTitle: this.state === 'title',
      heroes: this.heroes,
      enemies: this.enemies,
      raptors: this.raptors,
      titan: this.titan,
      azrak: this.azrak,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      slashes: this.slashes,
      crownAvailable: this.azrakDefeated,
      crownClaimed: this.claimedThrone,
      shakeX,
      shakeY,
      activeWeapon: this.stats.activeWeapon,
      mountPromptVisible,
    });

    this.input.endFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updatePlaying(dt: number, inputs: PlayerInputFrame[]) {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt * 0.35);
      return;
    }

    // Passive timers
    this.stats.energy = Math.min(this.stats.maxEnergy, this.stats.energy + dt * 16);
    if (this.raptorCommandCooldown > 0) this.raptorCommandCooldown -= dt;
    if (this.titan.jawOpen > 0) this.titan.jawOpen = Math.max(0, this.titan.jawOpen - dt * 2.5);
    if (this.titan.hitFlash > 0) this.titan.hitFlash -= dt;
    if (this.titan.breathTimer > 0) {
      this.titan.breathTimer -= dt;
      if (this.titan.breathTimer <= 0) this.titan.activeBreath = 'none';
    }
    this.stats.titanHeat = coolTitanHeat(
      this.stats.titanHeat,
      dt,
      this.titan.activeBreath !== 'none'
    );

    // Combo decay
    const decayed = updateCombo(this.stats.combo, this.stats.comboTimer, dt, false);
    this.stats.combo = decayed.combo;
    this.stats.comboTimer = decayed.timer;

    // Update each Hero (1..4)
    for (let i = 0; i < this.heroes.length; i++) {
      const hero = this.heroes[i];
      const frame = inputs[i];
      this.updateHero(hero, frame, dt);
    }

    // Sync overall team HP readout to average/team percentage
    const teamPct = computeTeamHpPercent(this.heroes);
    this.stats.hp = teamPct;

    // Update Titan when not mounted
    this.updateUnmountedTitan(dt);

    // Update Raptor pack
    this.updateRaptors(dt);

    // Update enemies & Azrak
    this.updateEnemies(dt);

    // Keep arena lively until Azrak is defeated
    const aliveMinions = this.enemies.filter((e) => !e.isDead && e.type !== 'azrak').length;
    this.waveSpawnTimer -= dt;
    if (!this.azrakDefeated && aliveMinions < 3 + this.playerCount && this.waveSpawnTimer <= 0) {
      this.waveSpawnTimer = 4.2;
      const roll = Math.random();
      const type: Exclude<EnemyType, 'azrak'> =
        roll < 0.55 ? 'violet_skeleton' : roll < 0.8 ? 'fiend' : 'gargoyle';
      this.spawnEnemyWave(2 + Math.floor(this.playerCount / 2), type);
    }

    // Check Quest 4 Throne claim!
    if (this.azrakDefeated && !this.claimedThrone) {
      for (const h of this.heroes) {
        if (!h.alive) continue;
        const hx = h.mounted ? this.titan.x : h.x;
        const hy = h.mounted ? this.titan.y : h.y;
        if (Math.hypot(hx - THRONE_X, hy - (THRONE_Y + 35)) < 88) {
          this.claimThroneAndWin();
          break;
        }
      }
    }

    // VFX updates
    this.updateSlashes(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Check defeat (ALL heroes fallen)
    if (this.heroes.every((h) => !h.alive)) {
      this.setState('gameover');
      this.audio.playDefeatSting();
      this.callbacks.onMessage?.('Všichni bojovníci padli! Klikni na Zkusit znovu!', 'critical');
      this.emitAllHud();
      return;
    }

    // Throttled HUD updates
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.08;
      this.emitAllHud();
    }
  }

  private updateHero(hero: HeroEntity, frame: PlayerInputFrame, dt: number) {
    if (!hero.alive) {
      // Allow reviving fallen allies by standing near them (great for co-op!)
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

    // Auto-claim manual control when a player touches their gamepad or P2 arrows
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
      // Smart AI ally behavior
      const target = this.getNearestEnemy(hero.x, hero.y);
      if (this.azrakDefeated) {
        // Walk toward Throne of Bones
        const dx = THRONE_X - hero.x;
        const dy = THRONE_Y + 45 - hero.y;
        const d = Math.hypot(dx, dy);
        if (d > 40) {
          moveX = dx / d;
          moveY = dy / d;
        }
      } else if (target) {
        const dx = target.x - hero.x;
        const dy = target.y - hero.y;
        const d = Math.hypot(dx, dy);
        const preferredDist = target.type === 'azrak' ? 78 : 52;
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
          const dx = p1.x + hero.config.spawnOffsetX * 0.5 - hero.x;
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

    // Move hero (or mounted T-Rex!)
    const isMountedRider = hero.mounted && this.titan.mountedByHeroId === hero.config.id;
    const baseSpeed = isMountedRider ? 305 : 235;
    const speed = baseSpeed * (sprint ? 1.32 : 1) * (hero.dashTimer > 0 ? 2.4 : 1);

    if (wantDash && hero.dashCooldown <= 0 && !isMountedRider) {
      hero.dashTimer = 0.16;
      hero.dashCooldown = 0.9;
      this.audio.playDash();
      this.spawnParticles(hero.x, hero.y - 12, hero.config.accentColor, 8, 120);
    }

    hero.vx = moveX * speed;
    hero.vy = moveY * speed;

    if (isMountedRider) {
      this.titan.vx = hero.vx;
      this.titan.vy = hero.vy;
      this.titan.x = Math.max(ARENA_LEFT + 70, Math.min(ARENA_RIGHT - 70, this.titan.x + hero.vx * dt));
      this.titan.y = Math.max(ARENA_TOP + 35, Math.min(ARENA_BOTTOM - 10, this.titan.y + hero.vy * dt));
      if (Math.abs(moveX) > 0.08) this.titan.facingX = moveX >= 0 ? 1 : -1;
      if (Math.hypot(moveX, moveY) > 0.1) this.titan.walkPhase += dt * 11;
      hero.x = this.titan.x;
      hero.y = this.titan.y;
      hero.facingX = this.titan.facingX;
    } else {
      hero.x = Math.max(ARENA_LEFT + 34, Math.min(ARENA_RIGHT - 34, hero.x + hero.vx * dt));
      hero.y = Math.max(ARENA_TOP + 15, Math.min(ARENA_BOTTOM - 10, hero.y + hero.vy * dt));
      if (Math.abs(moveX) > 0.08) hero.facingX = moveX >= 0 ? 1 : -1;
      if (Math.hypot(moveX, moveY) > 0.1) {
        hero.facingY = moveY;
        hero.walkPhase += dt * 13;
      }
    }

    // Combat actions
    if (wantAttack && hero.attackCooldown <= 0) {
      if (isMountedRider) {
        this.performTitanAttack(hero);
      } else {
        this.performHeroSlash(hero);
      }
    }

    if (wantSpecial && hero.specialCooldown <= 0) {
      if (isMountedRider) {
        const next: PlayerWeapon =
          this.stats.activeWeapon === 'titan_fire' ? 'titan_plasma' : 'titan_fire';
        this.switchWeapon(next);
        this.performTitanAttack(hero);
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
      if (dist <= e.radius + 74) {
        const inFront = hero.facingX >= 0 ? dx >= -18 : dx <= 18;
        if (inFront || dist < 44) {
          const dmg = calculateAttackDamage(
            'blade',
            this.stats.combo,
            this.stats.kaiSynergy,
            false,
            Math.random()
          );
          this.damageEnemy(e, dmg.damage, dmg.isCrit, hero.config.id);
          // Knockback
          const len = Math.max(1, dist);
          e.x += (dx / len) * 18;
          e.y += (dy / len) * 10;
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
      if (Math.hypot(e.x - hero.x, e.y - hero.y) < 126 + e.radius) {
        this.damageEnemy(e, 82, true, hero.config.id);
      }
    }
  }

  private performTitanAttack(rider: HeroEntity) {
    const weapon = this.stats.activeWeapon;
    if (weapon === 'blade') {
      // Titan seismic stomp
      rider.attackCooldown = 0.42;
      this.titan.jawOpen = 0.9;
      this.audio.playTitanStep();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
      this.spawnParticles(this.titan.x, this.titan.y, '#f97316', 24, 220);
      for (const e of this.enemies) {
        if (e.isDead || e.isSeated) continue;
        if (Math.hypot(e.x - this.titan.x, e.y - this.titan.y) < 145 + e.radius) {
          this.damageEnemy(e, 58, false, rider.config.id);
        }
      }
      return;
    }

    if (this.stats.titanHeat >= this.stats.maxTitanHeat) {
      this.callbacks.onMessage?.('Žár titána je na maximu! Nech ho krátce vychladnout!', 'critical');
      return;
    }

    const isPlasma = weapon === 'titan_plasma';
    this.stats.titanHeat = Math.min(this.stats.maxTitanHeat, this.stats.titanHeat + (isPlasma ? 24 : 13));
    rider.attackCooldown = isPlasma ? 0.36 : 0.25;
    this.titan.jawOpen = 1;
    this.titan.activeBreath = isPlasma ? 'plasma' : 'fire';
    this.titan.breathTimer = isPlasma ? 0.26 : 0.22;
    this.titan.breathAngle = this.titan.facingX >= 0 ? 0 : Math.PI;

    if (isPlasma) {
      this.audio.playPlasmaBeam();
    } else {
      this.audio.playFireBreath();
    }
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (isPlasma ? 0.4 : 0.22));

    const snoutX = this.titan.x + this.titan.facingX * 72;
    const snoutY = this.titan.y - 20;
    const range = isPlasma ? 420 : 285;
    const halfWidth = isPlasma ? 46 : 86;

    this.spawnParticles(
      snoutX + this.titan.facingX * 60,
      snoutY - 35,
      isPlasma ? '#d946ef' : '#ef4444',
      16,
      190
    );

    let hitAny = false;
    for (const e of this.enemies) {
      if (e.isDead || e.isSeated) continue;
      const forwardDist = (e.x - snoutX) * this.titan.facingX;
      const lateralDist = Math.abs(e.y - this.titan.y);
      if (forwardDist > -20 && forwardDist < range && lateralDist < halfWidth + e.radius) {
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

  private updateUnmountedTitan(dt: number) {
    if (this.titan.mountedByHeroId !== null) return;

    if (!this.titan.freed) {
      // Loyal guard near Throne of Bones under Azrak's curse
      const targetX = THRONE_X + 195 + Math.sin(this.elapsedTime * 0.7) * 35;
      const targetY = THRONE_Y + 85;
      this.titan.x += (targetX - this.titan.x) * Math.min(1, dt * 2);
      this.titan.y += (targetY - this.titan.y) * Math.min(1, dt * 2);
      this.titan.facingX = -1;
      return;
    }

    // Freed T-Rex follows P1 gracefully waiting to be mounted
    const p1 = this.heroes.find((h) => h.alive);
    if (!p1) return;
    const tx = Math.max(ARENA_LEFT + 80, Math.min(ARENA_RIGHT - 80, p1.x + 115));
    const ty = Math.max(ARENA_TOP + 50, Math.min(ARENA_BOTTOM - 20, p1.y - 10));
    const dx = tx - this.titan.x;
    const dy = ty - this.titan.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      this.titan.x += (dx / d) * 145 * dt;
      this.titan.y += (dy / d) * 145 * dt;
      this.titan.facingX = dx >= 0 ? 1 : -1;
      this.titan.walkPhase += dt * 7;
    }
  }

  private updateRaptors(dt: number) {
    const center = this.heroes.find((h) => h.alive) ?? this.heroes[0];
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
          r.x += (dx / d) * 180 * dt;
          r.y += (dy / d) * 180 * dt;
          r.facingX = dx >= 0 ? 1 : -1;
          r.walkPhase += dt * 15;
        } else if (r.attackCooldown <= 0) {
          r.attackCooldown = 1.1;
          this.damageEnemy(target, 16, false, -1);
        }
      } else {
        const orbitAng = this.elapsedTime * 0.9 + (i / this.raptors.length) * Math.PI * 2;
        const tx = center.x + Math.cos(orbitAng) * 110;
        const ty = center.y + Math.sin(orbitAng) * 70;
        const dx = tx - r.x;
        const dy = ty - r.y;
        const d = Math.hypot(dx, dy);
        if (d > 12) {
          r.x += (dx / d) * 170 * dt;
          r.y += (dy / d) * 170 * dt;
          r.facingX = dx >= 0 ? 1 : -1;
          r.walkPhase += dt * 11;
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
        if (e.deathTimer <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.riseAnim && e.riseAnim > 0) {
        e.riseAnim = Math.max(0, e.riseAnim - dt * 0.9);
      }

      // Azrak remains seated watching until Quest 3 unlocks!
      if (e.isSeated) {
        continue;
      }

      const targetHero = this.getNearestLivingHero(e.x, e.y);
      if (!targetHero) continue;

      const tx = targetHero.mounted ? this.titan.x : targetHero.x;
      const ty = targetHero.mounted ? this.titan.y : targetHero.y;
      const dx = tx - e.x;
      const dy = ty - e.y;
      const dist = Math.hypot(dx, dy);
      e.facingX = dx >= 0 ? 1 : -1;

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          // Execute telegraphed attack!
          const hitRadius = e.type === 'azrak' ? 150 : e.radius + 42;
          const dmg = e.type === 'azrak' ? 22 : e.type === 'violet_skeleton' ? 13 : 10;
          if (e.type === 'azrak') {
            this.audio.playAzrakRoar();
            this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
            this.spawnParticles(e.x, e.y, '#ef4444', 28, 250);
          }
          for (const h of this.heroes) {
            if (!h.alive) continue;
            const hx = h.mounted ? this.titan.x : h.x;
            const hy = h.mounted ? this.titan.y : h.y;
            if (Math.hypot(hx - e.x, hy - e.y) <= hitRadius) {
              this.damageHero(h, dmg);
            }
          }
        }
        continue;
      }

      const engageDist = e.type === 'azrak' ? 115 : e.radius + 34;
      if (dist > engageDist) {
        e.x += (dx / dist) * e.speed * dt;
        e.y += (dy / dist) * e.speed * dt;
        e.walkPhase += dt * (e.speed * 0.08);
      } else {
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          e.telegraphDuration = e.type === 'azrak' ? 0.72 : 0.45;
          e.telegraphTimer = e.telegraphDuration;
          e.attackCooldown = e.type === 'azrak' ? 2.4 : 1.7;
        }
      }
    }
  }

  private damageEnemy(enemy: EnemyEntity, amount: number, isCrit: boolean, attackerHeroId: number) {
    if (enemy.isDead || enemy.isSeated) return;
    enemy.hp -= amount;
    enemy.hitFlash = 0.09;
    this.audio.playHit(isCrit);

    if (isCrit) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.18);
    }

    this.spawnParticles(
      enemy.x,
      enemy.y - 24,
      isCrit ? '#fbbf24' : enemy.type === 'violet_skeleton' ? '#c084fc' : '#ef4444',
      isCrit ? 12 : 6,
      150
    );
    this.spawnFloatingText(
      enemy.x + (Math.random() - 0.5) * 18,
      enemy.y - 46,
      `${amount}`,
      isCrit ? '#fde047' : '#ffffff',
      isCrit ? 1.25 : 0.95
    );

    this.stats.score += amount * 2;

    if (enemy.hp <= 0) {
      enemy.isDead = true;
      enemy.deathTimer = enemy.type === 'azrak' ? 0.65 : 0.4;
      this.stats.kills += 1;
      this.stats.score += 180;
      this.stats.kaiSynergy = Math.min(100, this.stats.kaiSynergy + 8);

      const hero = this.heroes.find((h) => h.config.id === attackerHeroId);
      if (hero) hero.kills += 1;

      if (enemy.type === 'azrak') {
        this.azrakDefeated = true;
        this.cameraTrauma = 0.9;
        this.spawnParticles(enemy.x, enemy.y - 30, '#fbbf24', 44, 280);
        this.spawnParticles(enemy.x, enemy.y - 30, '#a855f7', 30, 260);
        this.audio.playQuestComplete();
      }
      this.evaluateAndAdvanceQuests();
    }
  }

  private damageHero(hero: HeroEntity, amount: number) {
    if (!hero.alive || hero.dashTimer > 0) return;
    const finalDmg = hero.mounted ? Math.max(1, Math.round(amount * 0.45)) : amount;
    hero.hp = Math.max(0, hero.hp - finalDmg);
    hero.hitFlash = 0.14;
    if (hero.mounted) this.titan.hitFlash = 0.12;
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);

    this.spawnFloatingText(hero.x, hero.y - 54, `-${finalDmg}`, '#f87171', 1.0);
    this.spawnParticles(hero.x, hero.y - 20, '#ef4444', 8, 120);

    if (hero.hp <= 0) {
      hero.alive = false;
      if (hero.mounted) {
        hero.mounted = false;
        this.titan.mountedByHeroId = null;
        this.stats.isMounted = false;
        this.stats.activeWeapon = 'blade';
      }
      this.spawnFloatingText(hero.x, hero.y - 68, `${hero.config.label} PADL!`, '#ef4444', 1.2);
    }
  }

  private evaluateAndAdvanceQuests() {
    const azrakHp = this.azrak ? Math.max(0, this.azrak.hp) : 0;
    const { updatedQuests, newlyUnlocked } = evaluateQuests(
      this.quests,
      this.stats,
      azrakHp,
      this.azrakDefeated,
      this.claimedThrone
    );
    this.quests = updatedQuests;

    if (newlyUnlocked) {
      this.audio.playQuestComplete();
      if (newlyUnlocked === 'quest2') {
        this.titan.freed = true;
        this.callbacks.onTitanFreedChange?.(true);
        this.spawnParticles(this.titan.x, this.titan.y - 30, '#a855f7', 38, 250);
        this.spawnParticles(this.titan.x, this.titan.y - 30, '#ef4444', 28, 230);
        this.audio.playDinoRoar();
        this.callbacks.onMessage?.(
          'KLETBA ZLOMENA! Fialovo-rudokrvácený T-Rex přešel na vaši stranu! Stiskni [T / Y] a osedlej ho!',
          'quest'
        );
      } else if (newlyUnlocked === 'quest3') {
        // Azrak descends from the Throne of Bones!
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
          'AZRAK SESTOUPIL Z TRŮNU KOSTI! Sraz tyrana k zemi a zmocni se Koruny věčnosti!',
          'critical'
        );
      } else if (newlyUnlocked === 'quest4') {
        this.callbacks.onMessage?.(
          'AZRAK PADL! Vystoupej na Trůn kosti nahoře a nasaď Korunu věčnosti!',
          'quest'
        );
      }
    }
    this.emitAllHud();
  }

  private claimThroneAndWin() {
    this.claimedThrone = true;
    this.evaluateAndAdvanceQuests();
    this.setState('victory');
    this.audio.playAscensionFanfare();
    this.spawnParticles(THRONE_X, THRONE_Y - 15, '#fbbf24', 50, 290);
    this.spawnParticles(THRONE_X, THRONE_Y - 15, '#a855f7', 30, 250);
    this.callbacks.onMessage?.(
      'Usedl jsi na Trůn kosti jako Nekonečný král!',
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
      const hx = h.mounted ? this.titan.x : h.x;
      const hy = h.mounted ? this.titan.y : h.y;
      const d = Math.hypot(hx - x, hy - y);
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
        mounted: h.mounted,
        kills: h.kills,
        inputSource: h.inputSource,
        gamepadIndex: h.gamepadIndex,
      }))
    );
    this.callbacks.onGamepadsChange?.(this.input.gamepadSlots.map((s) => ({ ...s })));
    this.callbacks.onTitanFreedChange?.(this.titan.freed);
    if (this.azrak) {
      this.callbacks.onBossChange?.({
        name: 'AZRAK – Pán Trůnu kosti',
        hp: Math.max(0, Math.round(this.azrak.hp)),
        maxHp: this.azrak.maxHp,
        active: !this.azrak.isSeated && !this.azrak.isDead,
        seated: Boolean(this.azrak.isSeated),
      });
    }
  }

  public dispose() {
    cancelAnimationFrame(this.rafId);
    this.input.destroy();
    this.resizeObserver?.disconnect();
    this.canvas.remove();
  }
}
