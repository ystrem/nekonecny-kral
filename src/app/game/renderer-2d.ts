import { ChapterId, EnemyType, HeroConfig, InputSource, PlayerWeapon } from './types';
import { getControlLabel, OVERWORLD_TOTAL_DISTANCE } from './rules';

export const WORLD_WIDTH = 1360;
export const WORLD_HEIGHT = 860;
export const ARENA_LEFT = 140;
export const ARENA_RIGHT = WORLD_WIDTH - 140;
export const ARENA_TOP = 155;
export const ARENA_BOTTOM = WORLD_HEIGHT - 55;
export const THRONE_X = WORLD_WIDTH / 2;
export const THRONE_Y = 175;
export const OVERWORLD_ROAD_TOP = 415;
export const OVERWORLD_ROAD_BOTTOM = 785;

export interface HeroEntity {
  config: HeroConfig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  mounted: boolean;
  mountedTitanId: number | null;
  hitFlash: number;
  attackTimer: number;
  attackCooldown: number;
  attackAngle: number;
  dashTimer: number;
  dashCooldown: number;
  specialCooldown: number;
  walkPhase: number;
  kills: number;
  inputSource: InputSource;
  gamepadIndex: number | null;
  manualClaimed: boolean;
  respawnTimer: number;
}

export interface EnemyEntity {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  speed: number;
  hitFlash: number;
  telegraphTimer: number;
  telegraphDuration: number;
  attackCooldown: number;
  walkPhase: number;
  isDead: boolean;
  deathTimer: number;
  facingX: number;
  isSeated?: boolean;
  riseAnim?: number;
  shieldActive?: boolean;
  isBoss?: boolean;
}

export interface Projectile2D {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  fromEnemy: boolean;
}

export interface RaptorEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  walkPhase: number;
  facingX: number;
  attackCooldown: number;
}

export interface TitanEntity {
  id: number; // 0 = Rudý, 1 = Fialový, 2 = Smaragdový, 3 = Zlatý T-Rex
  name: string;
  variant: 'crimson' | 'violet' | 'emerald' | 'amber';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  walkPhase: number;
  freed: boolean;
  mountedByHeroId: number | null;
  jawOpen: number;
  hitFlash: number;
  activeBreath: 'none' | 'fire' | 'plasma';
  breathTimer: number;
  breathAngle: number;
}

export interface Particle2D {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
}

export interface FloatingText2D {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface SlashEffect2D {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  isWide: boolean;
}

export interface NovaTargetPoint {
  x: number;
  y: number;
}

export interface NovaEffect2D {
  active: boolean;
  x: number;
  y: number;
  elapsed: number;
  duration: number;
  targetPoints: NovaTargetPoint[];
}

export interface GestureTrailPoint {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface RenderFrameState {
  time: number;
  chapter: ChapterId;
  castleRoomIndex: number;
  castleGateOpen: boolean;
  overworldDistance: number;
  overworldRidingAll: boolean;
  isTitle: boolean;
  heroes: HeroEntity[];
  enemies: EnemyEntity[];
  projectiles: Projectile2D[];
  raptors: RaptorEntity[];
  titans: TitanEntity[];
  azrak: EnemyEntity | null;
  particles: Particle2D[];
  floatingTexts: FloatingText2D[];
  slashes: SlashEffect2D[];
  crownAvailable: boolean;
  crownClaimed: boolean;
  shakeX: number;
  shakeY: number;
  activeWeapon: PlayerWeapon;
  mountPromptTitanId: number | null;
  novaEffect: NovaEffect2D;
  novaReady: boolean;
  gestureTrail: GestureTrailPoint[];
}

interface PillarPos {
  x: number;
  y: number;
  hasBrazier: boolean;
}

const THRONE_PILLARS: PillarPos[] = [
  { x: 185, y: 240, hasBrazier: true },
  { x: WORLD_WIDTH - 185, y: 240, hasBrazier: true },
  { x: 185, y: 455, hasBrazier: true },
  { x: WORLD_WIDTH - 185, y: 455, hasBrazier: true },
  { x: 185, y: 675, hasBrazier: true },
  { x: WORLD_WIDTH - 185, y: 675, hasBrazier: true },
  { x: 430, y: 200, hasBrazier: true },
  { x: WORLD_WIDTH - 430, y: 200, hasBrazier: true },
];

const CASTLE_PILLARS: PillarPos[] = [
  { x: 300, y: 245, hasBrazier: true },
  { x: 680, y: 245, hasBrazier: true },
  { x: 1060, y: 245, hasBrazier: true },
  { x: 300, y: 685, hasBrazier: true },
  { x: 1060, y: 685, hasBrazier: true },
];

export class Renderer2D {
  private ctx: CanvasRenderingContext2D;
  private viewportW = 1280;
  private viewportH = 720;
  private dpr = 1;
  private currentScale = 1;
  private currentOffsetX = 0;
  private currentOffsetY = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.resize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight);
  }

  public resize(width: number, height: number) {
    this.viewportW = Math.max(1, width);
    this.viewportH = Math.max(1, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewportW * this.dpr);
    this.canvas.height = Math.round(this.viewportH * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const scaleX = this.viewportW / WORLD_WIDTH;
    const scaleY = this.viewportH / WORLD_HEIGHT;
    this.currentScale = Math.max(Math.min(scaleX, scaleY), 0.35);
    this.currentOffsetX = (this.viewportW - WORLD_WIDTH * this.currentScale) * 0.5;
    this.currentOffsetY = (this.viewportH - WORLD_HEIGHT * this.currentScale) * 0.5;
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.currentOffsetX) / this.currentScale,
      y: (sy - this.currentOffsetY) / this.currentScale,
    };
  }

  public render(state: RenderFrameState) {
    const ctx = this.ctx;
    ctx.fillStyle =
      state.chapter === 'overworld'
        ? '#14111a'
        : state.chapter === 'castle'
          ? '#0c0b10'
          : '#09060d';
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    ctx.save();
    ctx.translate(this.currentOffsetX + state.shakeX, this.currentOffsetY + state.shakeY);
    ctx.scale(this.currentScale, this.currentScale);

    // 1. Chapter Environment
    if (state.chapter === 'throne') {
      this.drawThroneEnvironment(state.time, state.crownAvailable);
    } else if (state.chapter === 'castle') {
      this.drawCastleEnvironment(state.time, state.castleRoomIndex, state.castleGateOpen);
    } else {
      this.drawOverworldEnvironment(state.time, state.overworldDistance);
    }

    // 2. Enemy attack telegraph rings
    this.drawTelegraphs(state.enemies, state.time);

    // 2.5. Subtle golden readiness ring under lead hero when Nova is charged
    if (!state.isTitle && state.novaReady && state.heroes[0]?.alive) {
      this.drawNovaReadyAura(state.heroes[0], state.time);
    }

    // 3. Throne of Bones dais
    if (state.chapter === 'throne') {
      this.drawThroneOfBones(state.time, state.crownAvailable, state.crownClaimed);
    }

    // 4. Both Titans' breath VFX
    for (const titan of state.titans) {
      if (titan.activeBreath !== 'none' && titan.breathTimer > 0) {
        this.drawTitanBreath(titan, state.time);
      }
    }

    // 5. Y-sorted dynamic drawables
    const drawList: { sortY: number; draw: () => void }[] = [];

    if (state.chapter === 'throne') {
      for (const p of THRONE_PILLARS) {
        drawList.push({
          sortY: p.y,
          draw: () => this.drawPillar(p, state.time, false),
        });
      }
    } else if (state.chapter === 'castle') {
      for (const p of CASTLE_PILLARS) {
        drawList.push({
          sortY: p.y,
          draw: () => this.drawPillar(p, state.time, true),
        });
      }
    }

    for (const r of state.raptors) {
      drawList.push({
        sortY: r.y,
        draw: () => this.drawRaptor(r, state.time),
      });
    }

    // Render BOTH T-Rex Titans!
    for (const titan of state.titans) {
      const showPrompt = state.mountPromptTitanId === titan.id;
      drawList.push({
        sortY: titan.y,
        draw: () =>
          this.drawTitan(
            titan,
            state.time,
            state.heroes,
            showPrompt,
            state.overworldRidingAll
          ),
      });
    }

    if (!state.overworldRidingAll) {
      for (const h of state.heroes) {
        if (h.mounted && h.mountedTitanId !== null) continue;
        drawList.push({
          sortY: h.y,
          draw: () => this.drawHero(h, state.time),
        });
      }
    }

    for (const e of state.enemies) {
      drawList.push({
        sortY: e.type === 'azrak' && e.isSeated ? THRONE_Y + 6 : e.y,
        draw: () => {
          switch (e.type) {
            case 'azrak':
              this.drawAzrak(e, state.time);
              break;
            case 'violet_skeleton':
              this.drawVioletSkeleton(e, state.time);
              break;
            case 'gargoyle':
              this.drawGargoyle(e, state.time);
              break;
            case 'imp_stalker':
              this.drawImpStalker(e, state.time);
              break;
            case 'shield_soldier':
              this.drawShieldSoldier(e, state.time);
              break;
            case 'mancubus':
              this.drawMancubus(e, state.time);
              break;
            case 'agaddon_hunter':
              this.drawAgaddonHunter(e, state.time);
              break;
            case 'vagary':
              this.drawVagary(e, state.time);
              break;
            case 'cyberdemon':
              this.drawCyberdemon(e, state.time);
              break;
            case 'frost_wraith':
            case 'frost_colossus':
            case 'magma_golem':
            case 'magma_tyrant':
            case 'venom_spider':
            case 'plague_hydra':
            case 'moss_troll':
            case 'elder_treant':
            case 'sand_scorpion':
            case 'dune_pharaoh':
            case 'storm_harpy':
            case 'thunder_drake':
            case 'bone_reaper':
            case 'crystal_sentinel':
            case 'star_archon':
            case 'gold_knight':
              this.drawRealmEnemy(e, state.time);
              break;
            default:
              this.drawNetherFiend(e, state.time);
              break;
          }
        },
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) {
      item.draw();
    }

    this.drawProjectiles(state.projectiles, state.time);
    this.drawSlashes(state.slashes);
    this.drawParticles(state.particles);
    this.drawFloatingTexts(state.floatingTexts);

    if (state.chapter === 'overworld') {
      this.drawOverworldForeground(state.overworldDistance, state.time);
    }

    // Swipe-up gesture trail feedback
    if (state.gestureTrail.length > 1) {
      this.drawGestureTrail(state.gestureTrail);
    }

    const grad = ctx.createRadialGradient(
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.45,
      WORLD_HEIGHT * 0.36,
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.5,
      WORLD_WIDTH * 0.75
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(
      1,
      state.chapter === 'overworld' ? 'rgba(10,7,14,0.28)' : 'rgba(5,2,10,0.45)'
    );
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Epic full-screen Nova light effect drawn on top of the vignette for maximum brilliance!
    if (state.novaEffect.active) {
      this.drawNovaEffect(state.novaEffect);
    }

    ctx.restore();
  }

  private drawThroneEnvironment(time: number, crownAvailable: boolean) {
    const ctx = this.ctx;

    const lavaGrad = ctx.createLinearGradient(0, 0, WORLD_WIDTH, 0);
    lavaGrad.addColorStop(0, '#5a1008');
    lavaGrad.addColorStop(0.08, '#dc2626');
    lavaGrad.addColorStop(0.11, '#f97316');
    lavaGrad.addColorStop(0.89, '#f97316');
    lavaGrad.addColorStop(0.92, '#dc2626');
    lavaGrad.addColorStop(1, '#5a1008');
    ctx.fillStyle = lavaGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    for (let i = 0; i < 14; i++) {
      const ly = ((i * 75 + time * 26) % (WORLD_HEIGHT + 80)) - 40;
      const pulse = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.3);
      ctx.fillStyle = `rgba(253, 224, 71, ${0.18 + pulse * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(58 + (i % 3) * 18, ly, 16, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(WORLD_WIDTH - 58 - (i % 3) * 18, ly + 22, 16, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#181220';
    ctx.fillRect(ARENA_LEFT - 14, 0, ARENA_RIGHT - ARENA_LEFT + 28, WORLD_HEIGHT);

    ctx.fillStyle = '#2b1e33';
    ctx.fillRect(ARENA_LEFT - 14, 0, 18, WORLD_HEIGHT);
    ctx.fillRect(ARENA_RIGHT - 4, 0, 18, WORLD_HEIGHT);

    const wallGrad = ctx.createLinearGradient(0, 0, 0, ARENA_TOP + 15);
    wallGrad.addColorStop(0, '#0a070f');
    wallGrad.addColorStop(0.7, '#1d1428');
    wallGrad.addColorStop(1, '#2b1b36');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(ARENA_LEFT, 0, ARENA_RIGHT - ARENA_LEFT, ARENA_TOP + 12);

    ctx.strokeStyle = 'rgba(147, 51, 234, 0.08)';
    ctx.lineWidth = 2;
    for (let x = ARENA_LEFT; x <= ARENA_RIGHT; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA_TOP);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = ARENA_TOP; y <= WORLD_HEIGHT; y += 60) {
      ctx.beginPath();
      ctx.moveTo(ARENA_LEFT, y);
      ctx.lineTo(ARENA_RIGHT, y);
      ctx.stroke();
    }

    const rugW = 190;
    const rugX = THRONE_X - rugW * 0.5;
    ctx.fillStyle = '#2a1026';
    ctx.fillRect(rugX, THRONE_Y + 25, rugW, WORLD_HEIGHT - THRONE_Y);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(rugX + 8, THRONE_Y + 25, rugW - 16, WORLD_HEIGHT - THRONE_Y);

    ctx.save();
    ctx.translate(THRONE_X, WORLD_HEIGHT * 0.56);
    const sigilAlpha = crownAvailable ? 0.35 + Math.sin(time * 4) * 0.15 : 0.18;
    ctx.strokeStyle = crownAvailable
      ? `rgba(245, 158, 11, ${sigilAlpha})`
      : `rgba(168, 85, 247, ${sigilAlpha})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 125, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(239, 68, 68, ${sigilAlpha * 0.9})`;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + time * 0.1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 96, Math.sin(a) * 96);
      ctx.lineTo(Math.cos(a) * 125, Math.sin(a) * 125);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(220, 38, 38, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ARENA_LEFT + 60, 320);
    ctx.lineTo(ARENA_LEFT + 190, 380);
    ctx.lineTo(ARENA_LEFT + 260, 520);
    ctx.moveTo(ARENA_RIGHT - 60, 350);
    ctx.lineTo(ARENA_RIGHT - 210, 420);
    ctx.lineTo(ARENA_RIGHT - 270, 590);
    ctx.stroke();
  }

  private drawCastleEnvironment(time: number, roomIndex: number, gateOpen: boolean) {
    const ctx = this.ctx;

    ctx.fillStyle = '#0d0d12';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    const floorPalettes = [
      ['#262c34', '#161b22'], // Říše Železa
      ['#153047', '#0c1d2e'], // Ledová říše
      ['#361419', '#1c0a0e'], // Říše Krve
    ];
    const [floorTop, floorBot] = floorPalettes[Math.min(2, roomIndex)];
    const floorGrad = ctx.createLinearGradient(0, ARENA_TOP, 0, WORLD_HEIGHT);
    floorGrad.addColorStop(0, floorTop);
    floorGrad.addColorStop(1, floorBot);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(ARENA_LEFT - 40, ARENA_TOP, ARENA_RIGHT - ARENA_LEFT + 80, WORLD_HEIGHT - ARENA_TOP);

    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 2.5;
    const tileH = 56;
    const tileW = 92;
    for (let row = 0; row < 14; row++) {
      const y = ARENA_TOP + row * tileH;
      const offset = (row % 2) * (tileW * 0.5);
      ctx.beginPath();
      ctx.moveTo(ARENA_LEFT - 40, y);
      ctx.lineTo(ARENA_RIGHT + 40, y);
      ctx.stroke();
      for (let x = ARENA_LEFT - 40 - offset; x < ARENA_RIGHT + 40; x += tileW) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + tileH);
        ctx.stroke();
      }
    }

    const wallPalettes = [
      ['#0f141b', '#334155', '#475569'], // Říše Železa
      ['#082f49', '#0369a1', '#38bdf8'], // Ledová říše
      ['#2b090e', '#7f1d1d', '#991b1b'], // Říše Krve
    ];
    const [wall0, wall1, wall2] = wallPalettes[Math.min(2, roomIndex)];
    const wallGrad = ctx.createLinearGradient(0, 0, 0, ARENA_TOP + 12);
    wallGrad.addColorStop(0, wall0);
    wallGrad.addColorStop(0.55, wall1);
    wallGrad.addColorStop(1, wall2);
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, ARENA_TOP + 10);

    const archPositions = [260, 470, 680, 890, 1100];
    for (let i = 0; i < archPositions.length; i++) {
      const ax = archPositions[i];
      ctx.fillStyle = '#141219';
      ctx.strokeStyle = '#47434f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ax - 52, ARENA_TOP + 6);
      ctx.lineTo(ax - 52, 74);
      ctx.quadraticCurveTo(ax - 52, 22, ax, 14);
      ctx.quadraticCurveTo(ax + 52, 22, ax + 52, 74);
      ctx.lineTo(ax + 52, ARENA_TOP + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const isCenter = i === 2;
      const winColor =
        roomIndex === 2
          ? isCenter
            ? '#a855f7'
            : '#22c55e'
          : roomIndex === 1
            ? '#dc2626'
            : isCenter
              ? '#f59e0b'
              : '#ef4444';
      const glow = ctx.createRadialGradient(ax, 76, 6, ax, 76, 66);
      glow.addColorStop(0, winColor + 'bb');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ax, 76, 66, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1f1d24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, 24);
      ctx.lineTo(ax, 134);
      ctx.moveTo(ax - 38, 86);
      ctx.lineTo(ax + 38, 86);
      ctx.stroke();

      if (i === 1 || i === 3) {
        this.drawCastleBanner(ax - 74, 24, time + i, roomIndex === 2 ? '#7e22ce' : '#991b1b');
        this.drawCastleBanner(ax + 74, 24, time + i + 1, roomIndex === 2 ? '#7e22ce' : '#991b1b');
      }
    }

    ctx.fillStyle = '#25232b';
    ctx.fillRect(0, ARENA_TOP, ARENA_LEFT - 24, WORLD_HEIGHT);
    ctx.fillRect(ARENA_RIGHT + 24, ARENA_TOP, WORLD_WIDTH - ARENA_RIGHT, WORLD_HEIGHT);

    const rugY = 470;
    const rugH = 148;
    ctx.fillStyle = roomIndex === 2 ? '#291538' : '#3a141c';
    ctx.fillRect(ARENA_LEFT - 24, rugY, ARENA_RIGHT - ARENA_LEFT + 48, rugH);
    ctx.strokeStyle = roomIndex === 2 ? '#a855f7' : '#d97706';
    ctx.lineWidth = 3;
    ctx.strokeRect(ARENA_LEFT - 16, rugY + 10, ARENA_RIGHT - ARENA_LEFT + 32, rugH - 20);

    ctx.save();
    ctx.translate(WORLD_WIDTH * 0.5, rugY + rugH * 0.5);
    const runePulse = 0.22 + 0.1 * Math.sin(time * 3);
    ctx.strokeStyle =
      roomIndex === 2
        ? `rgba(168, 85, 247, ${runePulse + 0.12})`
        : `rgba(249, 115, 22, ${runePulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 95, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 68, Math.sin(a) * 68);
      ctx.lineTo(Math.cos(a) * 95, Math.sin(a) * 95);
      ctx.stroke();
    }
    ctx.restore();

    const gateX = ARENA_RIGHT + 20;
    const gateY = 448;
    const gateH = 192;
    ctx.save();
    ctx.fillStyle = '#3f3b48';
    ctx.strokeStyle = '#0a090d';
    ctx.lineWidth = 4;
    ctx.fillRect(gateX - 16, gateY - 22, 68, gateH + 44);
    ctx.strokeRect(gateX - 16, gateY - 22, 68, gateH + 44);

    if (gateOpen) {
      const pg = ctx.createLinearGradient(gateX - 4, gateY, gateX + 54, gateY);
      if (roomIndex >= 2) {
        pg.addColorStop(0, '#fbbf24');
        pg.addColorStop(0.5, '#34d399');
        pg.addColorStop(1, '#065f46');
      } else {
        pg.addColorStop(0, '#fb923c');
        pg.addColorStop(0.5, '#ef4444');
        pg.addColorStop(1, '#450a0a');
      }
      ctx.fillStyle = pg;
      ctx.fillRect(gateX - 4, gateY, 52, gateH);

      const bounce = Math.sin(time * 7) * 7;
      ctx.fillStyle = roomIndex >= 2 ? '#fef08a' : '#fed7aa';
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'right';
      const label = roomIndex >= 2 ? '► NA T-REXECH PO ZEMI ►' : '► DALŠÍ SÍŇ HRADU ►';
      ctx.strokeStyle = '#09060d';
      ctx.lineWidth = 4;
      ctx.strokeText(label, gateX - 24 + bounce, gateY + gateH * 0.5 + 5);
      ctx.fillText(label, gateX - 24 + bounce, gateY + gateH * 0.5 + 5);
    } else {
      ctx.fillStyle = '#09080c';
      ctx.fillRect(gateX - 4, gateY, 52, gateH);
      ctx.strokeStyle = '#52525b';
      ctx.lineWidth = 5;
      for (let by = gateY + 18; by < gateY + gateH; by += 26) {
        ctx.beginPath();
        ctx.moveTo(gateX - 4, by);
        ctx.lineTo(gateX + 48, by);
        ctx.stroke();
      }
      for (let bx = gateX + 8; bx <= gateX + 38; bx += 14) {
        ctx.beginPath();
        ctx.moveTo(bx, gateY);
        ctx.lineTo(bx, gateY + gateH);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawCastleBanner(x: number, y: number, time: number, color: string) {
    const ctx = this.ctx;
    const sway = Math.sin(time * 2.4) * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#141118';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(16, 0);
    ctx.lineTo(16 + sway * 0.5, 92);
    ctx.lineTo(sway, 114);
    ctx.lineTo(-16 + sway * 0.5, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(sway * 0.4, 84);
    ctx.stroke();
    ctx.restore();
  }

  private drawOverworldEnvironment(time: number, distance: number) {
    const ctx = this.ctx;
    const progress = Math.max(0, Math.min(1, distance / OVERWORLD_TOTAL_DISTANCE));

    // 8 completely distinct biome palettes (zero repetition across the journey)
    const biomeIdx = Math.min(7, Math.floor(progress * 8));
    const palettes = [
      // 0: Sopečná říše
      { skyTop: '#1f0d14', skyMid: '#7c2d12', skyLow: '#f97316', hill: '#3b1d17', ground: '#2e1b18', road: '#4c342b', rim: '#f97316', spark: 'rgba(251,146,60,0.65)', sun: '#fed7aa' },
      // 1: Jedová říše
      { skyTop: '#0f1c0b', skyMid: '#365314', skyLow: '#84cc16', hill: '#1f3314', ground: '#1c2913', road: '#3a422b', rim: '#a3e635', spark: 'rgba(190,242,100,0.6)', sun: '#d9f99d' },
      // 2: Zelená říše
      { skyTop: '#0c2329', skyMid: '#14532d', skyLow: '#34d399', hill: '#163d2d', ground: '#1e3a28', road: '#4e4234', rim: '#10b981', spark: 'rgba(110,231,183,0.5)', sun: '#bbf7d0' },
      // 3: Pouštní říše
      { skyTop: '#362109', skyMid: '#92400e', skyLow: '#facc15', hill: '#713f12', ground: '#5c3c16', road: '#855825', rim: '#eab308', spark: 'rgba(253,224,71,0.55)', sun: '#fef08a' },
      // 4: Blesková říše
      { skyTop: '#0a1228', skyMid: '#1e3a8a', skyLow: '#38bdf8', hill: '#172554', ground: '#1a243d', road: '#354057', rim: '#60a5fa', spark: 'rgba(147,197,253,0.65)', sun: '#e0f2fe' },
      // 5: Fialová říše
      { skyTop: '#1a0e2e', skyMid: '#581c87', skyLow: '#c084fc', hill: '#351c42', ground: '#2a1c38', road: '#4b3b57', rim: '#a855f7', spark: 'rgba(216,180,254,0.55)', sun: '#f5d0fe' },
      // 6: Hvězdná říše
      { skyTop: '#140826', skyMid: '#701a75', skyLow: '#f472b6', hill: '#3b114f', ground: '#2a1236', road: '#4b2d59', rim: '#e879f9', spark: 'rgba(240,171,252,0.75)', sun: '#fdf4ff' },
      // 7: Zlatá říše
      { skyTop: '#1e1b4b', skyMid: '#b45309', skyLow: '#fde047', hill: '#4a321d', ground: '#4a3c23', road: '#6b563a', rim: '#fbbf24', spark: 'rgba(254,240,138,0.7)', sun: '#fef9c3' },
    ];
    const pal = palettes[biomeIdx];

    const sky = ctx.createLinearGradient(0, 0, 0, 420);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(0.55, pal.skyMid);
    sky.addColorStop(1, pal.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_WIDTH, 425);

    const sunX = 1110 - progress * 240;
    const sunY = 175 - Math.sin(progress * Math.PI) * 55;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 165);
    sunGlow.addColorStop(0, pal.sun);
    sunGlow.addColorStop(0.4, pal.spark);
    sunGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 165, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();

    // Stars in Hvězdná říše (6) & Lightning bolt flash in Blesková říše (4)
    if (biomeIdx === 6 || biomeIdx === 7) {
      ctx.fillStyle = '#fef9c3';
      for (let s = 0; s < 22; s++) {
        const sx = (s * 97 + Math.sin(time + s) * 4) % WORLD_WIDTH;
        const sy = 24 + ((s * 53) % 190);
        const sr = 1.4 + (s % 3) * 0.7;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (biomeIdx === 4 && Math.sin(time * 9.5) > 0.72) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(860, 0);
      ctx.lineTo(820, 120);
      ctx.lineTo(875, 130);
      ctx.lineTo(815, 290);
      ctx.stroke();
    }

    const mShift = (distance * 0.08) % 360;
    ctx.fillStyle = pal.hill;
    ctx.beginPath();
    ctx.moveTo(0, 420);
    for (let x = -360; x <= WORLD_WIDTH + 360; x += 180) {
      const px = x - mShift;
      const peakH = 140 + ((Math.abs(Math.floor(x / 180)) * 57) % 105);
      ctx.lineTo(px, 420 - peakH);
      ctx.lineTo(px + 90, 340);
    }
    ctx.lineTo(WORLD_WIDTH, 420);
    ctx.closePath();
    ctx.fill();

    if (progress < 0.25) {
      const cx = 170 - distance * 0.28;
      ctx.fillStyle = '#14111b';
      ctx.fillRect(cx - 50, 220, 100, 195);
      ctx.fillRect(cx - 65, 190, 28, 225);
      ctx.fillRect(cx + 37, 190, 28, 225);
      ctx.beginPath();
      ctx.moveTo(cx - 24, 220);
      ctx.lineTo(cx, 150);
      ctx.lineTo(cx + 24, 220);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 10, 255, 6, 18);
      ctx.fillRect(cx + 4, 255, 6, 18);
    }

    if (progress > 0.72) {
      const goalX = WORLD_WIDTH + 220 - ((progress - 0.72) / 0.28) * 340;
      ctx.fillStyle = '#78350f';
      ctx.fillRect(goalX - 80, 200, 160, 220);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(goalX - 18, 120, 36, 300);
      ctx.beginPath();
      ctx.moveTo(goalX - 30, 120);
      ctx.lineTo(goalX, 68);
      ctx.lineTo(goalX + 30, 120);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(goalX - 8, 240, 16, 48);

      // Welcoming Skeletal T-Rex Guardians standing at the Golden Citadel finish!
      const drawEndRex = (rx: number, ry: number, facing: number, body: string, rib: string) => {
        ctx.save();
        ctx.translate(rx, ry);
        ctx.scale(facing, 1);
        ctx.fillStyle = body;
        ctx.strokeStyle = '#0a050c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-18, -16);
        ctx.lineTo(-56, -8);
        ctx.lineTo(-16, -6);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, -20, 28, 15, -0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = rib;
        ctx.lineWidth = 3;
        for (let r = -12; r <= 12; r += 8) {
          ctx.beginPath();
          ctx.arc(r, -20, 11, -1.1, 1.1);
          ctx.stroke();
        }
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.roundRect(18, -44, 28, 17, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(34, -36, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-10, -8, 10, 18);
        ctx.fillRect(6, -8, 10, 18);
        ctx.restore();
      };
      drawEndRex(goalX - 122, 412, 1, '#0b2922', '#34d399');
      drawEndRex(goalX + 122, 412, -1, '#33200a', '#fbbf24');
    }

    const hShift = (distance * 0.22) % 420;
    ctx.fillStyle = pal.hill;
    ctx.beginPath();
    ctx.moveTo(0, 425);
    for (let x = -420; x <= WORLD_WIDTH + 420; x += 210) {
      const hx = x - hShift;
      ctx.quadraticCurveTo(hx + 105, 318 + Math.sin(x * 0.02) * 28, hx + 210, 378);
    }
    ctx.lineTo(WORLD_WIDTH, 425);
    ctx.closePath();
    ctx.fill();

    const propSpacing = 220;
    for (let i = -1; i <= 8; i++) {
      const sx = i * propSpacing - ((distance * 0.45) % propSpacing);
      if (biomeIdx === 0) {
        // Volcano cones
        ctx.fillStyle = '#3b1d17';
        ctx.beginPath();
        ctx.moveTo(sx - 44, 412);
        ctx.lineTo(sx - 10, 310);
        ctx.lineTo(sx + 10, 310);
        ctx.lineTo(sx + 44, 412);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.fillRect(sx - 8, 308, 16, 8);
      } else if (biomeIdx === 1) {
        // Acid pools
        ctx.fillStyle = '#84cc16';
        ctx.beginPath();
        ctx.ellipse(sx, 405, 48, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (biomeIdx === 3) {
        // Desert pyramids
        ctx.fillStyle = '#ca8a04';
        ctx.beginPath();
        ctx.moveTo(sx - 56, 412);
        ctx.lineTo(sx, 290);
        ctx.lineTo(sx + 56, 412);
        ctx.closePath();
        ctx.fill();
      } else if (biomeIdx === 5) {
        // Giant bone arches
        ctx.strokeStyle = '#e7e2d5';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(sx, 408, 62, Math.PI, 0);
        ctx.stroke();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sx, 408, 52, Math.PI, 0);
        ctx.stroke();
      } else if (biomeIdx === 6) {
        // Glowing crystals
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.moveTo(sx - 18, 412);
        ctx.lineTo(sx, 282);
        ctx.lineTo(sx + 18, 412);
        ctx.closePath();
        ctx.fill();
      } else {
        // Pine trees (Zelená, Blesková, Zlatá)
        ctx.fillStyle = biomeIdx === 7 ? '#78350f' : biomeIdx === 4 ? '#1e3a5f' : '#122e24';
        ctx.fillRect(sx - 5, 358, 10, 52);
        ctx.beginPath();
        ctx.moveTo(sx - 32, 370);
        ctx.lineTo(sx, 294);
        ctx.lineTo(sx + 32, 370);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(sx - 24, 340);
        ctx.lineTo(sx, 272);
        ctx.lineTo(sx + 24, 340);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, 400, WORLD_WIDTH, WORLD_HEIGHT - 400);

    const roadGrad = ctx.createLinearGradient(0, OVERWORLD_ROAD_TOP, 0, OVERWORLD_ROAD_BOTTOM);
    roadGrad.addColorStop(0, pal.road);
    roadGrad.addColorStop(0.5, pal.ground);
    roadGrad.addColorStop(1, pal.hill);
    ctx.fillStyle = roadGrad;
    ctx.fillRect(0, OVERWORLD_ROAD_TOP, WORLD_WIDTH, OVERWORLD_ROAD_BOTTOM - OVERWORLD_ROAD_TOP);

    const roadShift = distance % 120;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = -120; x < WORLD_WIDTH + 120; x += 120) {
      const rx = x - roadShift;
      ctx.fillRect(rx, OVERWORLD_ROAD_TOP + 62, 54, 10);
      ctx.fillRect(rx + 48, OVERWORLD_ROAD_TOP + 185, 62, 10);
      ctx.fillRect(rx + 18, OVERWORLD_ROAD_TOP + 290, 46, 8);
    }

    ctx.fillStyle = pal.rim;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, OVERWORLD_ROAD_TOP - 8, WORLD_WIDTH, 10);
    ctx.fillRect(0, OVERWORLD_ROAD_BOTTOM - 2, WORLD_WIDTH, 10);
    ctx.globalAlpha = 1;

    for (let i = 0; i < 16; i++) {
      const mx = (((i * 197 - distance * 0.65 - time * 24) % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
      const my = 130 + ((i * 83) % 520) + Math.sin(time * 2 + i) * 14;
      ctx.fillStyle = pal.spark;
      ctx.beginPath();
      ctx.arc(mx, my, 2.5 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawOverworldForeground(distance: number, time: number) {
    const ctx = this.ctx;
    const shift = (distance * 1.18) % 240;
    for (let x = -240; x < WORLD_WIDTH + 240; x += 240) {
      const fx = x - shift;
      ctx.fillStyle = '#171411';
      ctx.beginPath();
      ctx.ellipse(fx + 50, WORLD_HEIGHT - 14, 34, 18, 0, Math.PI, 0);
      ctx.fill();

      const sway = Math.sin(time * 5 + x * 0.05) * 5;
      ctx.strokeStyle = '#365314';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx + 140, WORLD_HEIGHT);
      ctx.lineTo(fx + 132 + sway, WORLD_HEIGHT - 36);
      ctx.moveTo(fx + 150, WORLD_HEIGHT);
      ctx.lineTo(fx + 156 + sway, WORLD_HEIGHT - 44);
      ctx.stroke();
    }
  }

  private drawThroneOfBones(time: number, crownAvailable: boolean, crownClaimed: boolean) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(THRONE_X, THRONE_Y);

    const glow = ctx.createRadialGradient(0, -25, 10, 0, -25, 170);
    glow.addColorStop(0, crownAvailable ? 'rgba(245,158,11,0.45)' : 'rgba(147,51,234,0.45)');
    glow.addColorStop(0.55, 'rgba(220,38,38,0.18)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -25, 170, 0, Math.PI * 2);
    ctx.fill();

    const tiers = [
      { w: 230, h: 24, y: 26, color: '#271e2f' },
      { w: 186, h: 22, y: 8, color: '#392c40' },
      { w: 142, h: 20, y: -10, color: '#d6d3cb' },
    ];
    for (const t of tiers) {
      ctx.fillStyle = t.color;
      ctx.strokeStyle = '#09060d';
      ctx.lineWidth = 3;
      ctx.fillRect(-t.w / 2, t.y, t.w, t.h);
      ctx.strokeRect(-t.w / 2, t.y, t.w, t.h);
    }

    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(i * 30, 38, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e1029';
      ctx.fillRect(i * 30 - 3, 37, 2, 2);
      ctx.fillRect(i * 30 + 1, 37, 2, 2);
    }

    for (let r = 0; r < 3; r++) {
      const spread = 56 + r * 20;
      const height = 105 - r * 14;
      ctx.strokeStyle = r % 2 === 0 ? '#c084fc' : '#e5dfd3';
      ctx.lineWidth = 10 - r * 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-48, -10);
      ctx.quadraticCurveTo(-spread - 18, -height * 0.65, -spread + 20, -height);
      ctx.stroke();
      ctx.strokeStyle = r % 2 === 0 ? '#dc2626' : '#e5dfd3';
      ctx.beginPath();
      ctx.moveTo(48, -10);
      ctx.quadraticCurveTo(spread + 18, -height * 0.65, spread - 20, -height);
      ctx.stroke();
    }

    ctx.fillStyle = '#e7e2d5';
    ctx.strokeStyle = '#110c17';
    ctx.lineWidth = 3;
    ctx.fillRect(-38, -98, 76, 92);
    ctx.strokeRect(-38, -98, 76, 92);

    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 3;
    for (let y = -84; y <= -20; y += 16) {
      ctx.beginPath();
      ctx.moveTo(-30, y);
      ctx.lineTo(30, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#1b1421';
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-24, -132, 48, 36, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-20, -124);
    ctx.lineTo(-44, -158);
    ctx.lineTo(-10, -132);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, -124);
    ctx.lineTo(44, -158);
    ctx.lineTo(10, -132);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d946ef';
    ctx.beginPath();
    ctx.arc(-9, -114, 4, 0, Math.PI * 2);
    ctx.arc(9, -114, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#581c2b';
    ctx.fillRect(-34, -22, 68, 16);

    if (!crownClaimed) {
      const bob = Math.sin(time * 3.5) * 6;
      const cy = crownAvailable ? -38 + bob : -146 + bob * 0.4;
      ctx.save();
      ctx.translate(0, cy);
      if (crownAvailable) {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, 34 + Math.sin(time * 5) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-16, 8);
      ctx.lineTo(-18, -10);
      ctx.lineTo(-8, 0);
      ctx.lineTo(0, -16);
      ctx.lineTo(8, 0);
      ctx.lineTo(18, -10);
      ctx.lineTo(16, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.arc(-10, 3, 2.5, 0, Math.PI * 2);
      ctx.arc(10, 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (crownAvailable && !crownClaimed) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▲ VYSTOUPEJ NA TRŮN KOSTI -> TEMNÝ HRAD ▲', 0, 74);
    }

    ctx.restore();
  }

  private drawPillar(p: PillarPos, time: number, isCastle: boolean) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(p.x, p.y);

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 30, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isCastle ? '#32303a' : '#251d2e';
    ctx.strokeStyle = '#0c0812';
    ctx.lineWidth = 3;
    ctx.fillRect(-18, -74, 36, 80);
    ctx.strokeRect(-18, -74, 36, 80);

    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(-15, -72, 8, 76);

    ctx.fillStyle = isCastle ? '#4a4654' : '#362942';
    ctx.fillRect(-23, -82, 46, 12);
    ctx.strokeRect(-23, -82, 46, 12);

    if (p.hasBrazier) {
      const flicker = Math.sin(time * 9 + p.x * 0.1 + p.y * 0.1) * 4;
      const g = ctx.createRadialGradient(0, -92, 4, 0, -92, 65 + flicker);
      g.addColorStop(0, isCastle ? 'rgba(249, 115, 22, 0.55)' : 'rgba(251, 146, 60, 0.5)');
      g.addColorStop(0.5, 'rgba(220, 38, 38, 0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -92, 65 + flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isCastle ? '#f97316' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(-12, -82);
      ctx.quadraticCurveTo(-8, -112 - flicker, 0, -118 - flicker);
      ctx.quadraticCurveTo(8, -112 - flicker, 12, -82);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-6, -82);
      ctx.quadraticCurveTo(-3, -100 - flicker * 0.5, 0, -104 - flicker * 0.5);
      ctx.quadraticCurveTo(3, -100 - flicker * 0.5, 6, -82);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  private drawTelegraphs(enemies: EnemyEntity[], time: number) {
    const ctx = this.ctx;
    for (const e of enemies) {
      if (e.isDead || e.telegraphTimer <= 0 || e.telegraphDuration <= 0) continue;
      const progress = 1 - e.telegraphTimer / e.telegraphDuration;
      const maxR =
        e.type === 'azrak' || e.type === 'cyberdemon'
          ? 145
          : e.type === 'vagary'
            ? 128
            : e.type === 'mancubus'
              ? 105
              : e.radius + 36;

      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle =
        e.type === 'azrak' || e.type === 'cyberdemon'
          ? `rgba(239, 68, 68, ${0.45 + Math.sin(time * 24) * 0.25})`
          : e.type === 'vagary'
            ? 'rgba(52, 211, 153, 0.78)'
            : 'rgba(249, 115, 22, 0.72)';
      ctx.lineWidth = e.isBoss ? 4 : 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, maxR, maxR * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle =
        e.type === 'vagary' ? 'rgba(16, 185, 129, 0.18)' : 'rgba(220, 38, 38, 0.2)';
      ctx.beginPath();
      ctx.ellipse(0, 0, maxR * progress, maxR * 0.72 * progress, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /* -------------------------------------------------------------------------- */
  /*  TWO DISTINCT BLEEDING SKELETAL T-REX TITANS (Crimson & Violet!)           */
  /* -------------------------------------------------------------------------- */
  private drawTitan(
    titan: TitanEntity,
    time: number,
    heroes: HeroEntity[],
    showMountPrompt: boolean,
    ridingAll: boolean
  ) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(titan.x, titan.y);

    const isViolet = titan.variant === 'violet';
    const isEmerald = titan.variant === 'emerald';
    const isAmber = titan.variant === 'amber';
    const bob = Math.sin(titan.walkPhase) * 4;
    const facing = titan.facingX >= 0 ? 1 : -1;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 12, ridingAll ? 82 : 74, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!titan.freed) {
      ctx.strokeStyle = isViolet
        ? `rgba(192, 132, 252, ${0.55 + Math.sin(time * 5) * 0.2})`
        : isEmerald
          ? `rgba(52, 211, 153, ${0.55 + Math.sin(time * 5) * 0.2})`
          : isAmber
            ? `rgba(251, 191, 36, ${0.55 + Math.sin(time * 5) * 0.2})`
            : `rgba(239, 68, 68, ${0.55 + Math.sin(time * 5 + 1) * 0.2})`;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 8, 84, 30, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.scale(facing, 1);
    ctx.translate(0, bob);

    const flash = titan.hitFlash > 0;
    const bodyColor = flash
      ? '#ffffff'
      : isViolet
        ? '#1e1033'
        : isEmerald
          ? '#0b2922'
          : isAmber
            ? '#33200a'
            : '#2e1118';
    const headColor = flash
      ? '#ffffff'
      : isViolet
        ? '#24113d'
        : isEmerald
          ? '#0f362c'
          : isAmber
            ? '#42280c'
            : '#35131b';
    const backLegColor = isViolet
      ? '#140924'
      : isEmerald
        ? '#071c17'
        : isAmber
          ? '#241606'
          : '#1f0b11';
    const ribPrimary = isViolet
      ? '#c084fc'
      : isEmerald
        ? '#34d399'
        : isAmber
          ? '#fbbf24'
          : '#ef4444';
    const ribSecondary = isViolet
      ? '#ef4444'
      : isEmerald
        ? '#22d3ee'
        : isAmber
          ? '#f97316'
          : '#c084fc';
    const eyeColor =
      titan.activeBreath === 'plasma'
        ? '#f0abfc'
        : isViolet
          ? '#d946ef'
          : isEmerald
            ? '#6ee7b7'
            : isAmber
              ? '#fde047'
              : '#ff1e38';
    const dripColor = ribPrimary;

    const tailWag = Math.sin(time * 3.5 + titan.walkPhase * 0.5 + titan.id * 1.4) * 10;
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#0a050c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, -38);
    ctx.quadraticCurveTo(-76, -32 + tailWag, -118, -18 + tailWag);
    ctx.quadraticCurveTo(-76, -12 + tailWag, -24, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const legSwing = Math.sin(titan.walkPhase) * 12;
    ctx.fillStyle = backLegColor;
    ctx.beginPath();
    ctx.roundRect(-24 - legSwing, -22, 22, 34, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, -40, 56, 30, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const rx = -24 + i * 12;
      ctx.strokeStyle = i % 2 === 0 ? ribPrimary : ribSecondary;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(rx, -40, 22, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();

      if (i % 2 === 0) {
        const dropY = (time * 42 + i * 18 + titan.id * 11) % 24;
        ctx.fillStyle = dripColor;
        ctx.beginPath();
        ctx.arc(rx + 6, -16 + dropY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = 0; i < 5; i++) {
      const sx = -32 + i * 16;
      ctx.fillStyle = i % 2 === 0 ? ribPrimary : ribSecondary;
      ctx.beginPath();
      ctx.moveTo(sx - 6, -64);
      ctx.lineTo(sx, -84 - (i % 2) * 5);
      ctx.lineTo(sx + 6, -64);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.roundRect(8 + legSwing, -22, 24, 36, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e7e2d5';
    ctx.fillRect(24 + legSwing, 8, 12, 6);
    ctx.fillRect(-10 - legSwing, 6, 10, 6);

    ctx.save();
    ctx.translate(46, -68);
    ctx.fillStyle = headColor;
    ctx.strokeStyle = '#09050c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-16, -24, 58, 32, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = ribSecondary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -20);
    ctx.lineTo(36, -16);
    ctx.stroke();

    ctx.fillStyle = ribPrimary;
    ctx.beginPath();
    ctx.moveTo(-10, -22);
    ctx.lineTo(-22, -48);
    ctx.lineTo(2, -22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = ribSecondary;
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.lineTo(-4, -52);
    ctx.lineTo(16, -22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.arc(14, -10, 5.5, 0, Math.PI * 2);
    ctx.fill();

    const jawAngle = 0.08 + titan.jawOpen * 0.45;
    ctx.save();
    ctx.translate(-2, 4);
    ctx.rotate(jawAngle);
    ctx.fillStyle = '#1b0d1f';
    ctx.beginPath();
    ctx.roundRect(-6, 0, 46, 14, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f5f5f4';
    for (let t = 0; t < 4; t++) {
      ctx.beginPath();
      ctx.moveTo(6 + t * 9, 0);
      ctx.lineTo(9 + t * 9, -8);
      ctx.lineTo(12 + t * 9, 0);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();

    const saddleW = ridingAll ? 56 : 32;
    ctx.fillStyle = isViolet ? '#3b0764' : isEmerald ? '#064e3b' : isAmber ? '#78350f' : '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(-saddleW * 0.5, -70, saddleW, 11);
    ctx.strokeRect(-saddleW * 0.5, -70, saddleW, 11);

    if (ridingAll) {
      const assigned = heroes.filter((h) => h.alive && h.mountedTitanId === titan.id);
      assigned.forEach((rider, idx) => {
        const rx = (idx - (assigned.length - 1) * 0.5) * 18;
        this.drawCompactRider(rider, rx, -68);
      });
    } else if (titan.mountedByHeroId !== null) {
      const rider = heroes.find((h) => h.config.id === titan.mountedByHeroId);
      if (rider) {
        this.drawCompactRider(rider, 0, -68);
      }
    }

    ctx.restore();

    ctx.save();
    ctx.translate(titan.x, titan.y - 118);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const labelColor = isViolet ? '#e879f9' : isEmerald ? '#6ee7b7' : isAmber ? '#fde047' : '#fb923c';
    if (!titan.freed) {
      ctx.fillStyle = isViolet ? '#d8b4fe' : '#fca5a5';
      ctx.fillText(`${titan.name} (V moci Azraka)`, 0, 0);
    } else if (ridingAll) {
      ctx.fillStyle = labelColor;
      ctx.fillText(titan.name, 0, -6);
    } else if (showMountPrompt && titan.mountedByHeroId === null) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`[T / Y] OSEDLAT: ${titan.name}`, 0, -4 + Math.sin(time * 6) * 2);
    } else if (titan.mountedByHeroId !== null) {
      ctx.fillStyle = labelColor;
      ctx.fillText(titan.name, 0, -4);
    }
    ctx.restore();
  }

  private drawCompactRider(rider: HeroEntity, x: number, y: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = rider.config.primaryColor;
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-8, -22, 16, 22, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rider.config.isSkeleton ? '#f5f0e1' : rider.config.primaryColor;
    ctx.beginPath();
    ctx.arc(0, -29, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = rider.config.accentColor;
    ctx.fillRect(0, -31, 6, 3.5);
    ctx.restore();
  }

  private drawTitanBreath(titan: TitanEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    const snoutX = titan.x + (titan.facingX >= 0 ? 78 : -78);
    const snoutY = titan.y - 68;
    ctx.translate(snoutX, snoutY);
    ctx.rotate(titan.breathAngle);

    if (titan.activeBreath === 'fire') {
      const flicker = Math.sin(time * 36) * 14;
      const g = ctx.createLinearGradient(0, 0, 290, 0);
      if (titan.variant === 'emerald') {
        g.addColorStop(0, 'rgba(209, 250, 229, 0.95)');
        g.addColorStop(0.35, 'rgba(16, 185, 129, 0.88)');
        g.addColorStop(1, 'rgba(6, 78, 59, 0)');
      } else if (titan.variant === 'amber') {
        g.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
        g.addColorStop(0.35, 'rgba(245, 158, 11, 0.9)');
        g.addColorStop(1, 'rgba(180, 83, 9, 0)');
      } else {
        g.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
        g.addColorStop(0.35, 'rgba(239, 68, 68, 0.88)');
        g.addColorStop(1, 'rgba(153, 27, 27, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(290, -86 + flicker);
      ctx.lineTo(310, 0);
      ctx.lineTo(290, 86 + flicker);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();
    } else {
      const pulse = 14 + Math.sin(time * 45) * 6;
      const g = ctx.createLinearGradient(0, 0, 440, 0);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      g.addColorStop(0.25, 'rgba(217, 70, 239, 0.9)');
      g.addColorStop(1, 'rgba(126, 34, 206, 0.1)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(0, -pulse, 440, pulse * 2, pulse);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(0, -pulse * 0.35, 420, pulse * 0.7);
    }

    ctx.restore();
  }

  private drawHero(h: HeroEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(h.x, h.y);

    if (!h.alive) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 4, 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = h.config.accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(10, 6);
      ctx.moveTo(10, -8);
      ctx.lineTo(-10, 6);
      ctx.stroke();
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${h.config.label} PADL`, 0, -18);
      ctx.restore();
      return;
    }

    const moving = Math.hypot(h.vx, h.vy) > 10;
    const bounce = moving ? Math.abs(Math.sin(h.walkPhase)) * 6 : Math.sin(time * 3 + h.config.id) * 1.5;
    const squashX = h.dashTimer > 0 ? 1.24 : 1;
    const squashY = h.dashTimer > 0 ? 0.8 : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = h.config.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 6, 22, 10, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, -bounce);
    ctx.scale((h.facingX >= 0 ? 1 : -1) * squashX, squashY);

    const flash = h.hitFlash > 0;
    ctx.fillStyle = flash ? '#ffffff' : h.config.accentColor;
    ctx.beginPath();
    ctx.moveTo(-8, -32);
    ctx.lineTo(-22, -4 + (moving ? Math.sin(h.walkPhase) * 4 : 0));
    ctx.lineTo(4, -6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? '#ffffff' : h.config.primaryColor;
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-12, -34, 24, 28, 6);
    ctx.fill();
    ctx.stroke();

    if (h.config.isSkeleton) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -26);
      ctx.lineTo(8, -26);
      ctx.moveTo(-8, -20);
      ctx.lineTo(8, -20);
      ctx.stroke();
    } else {
      ctx.fillStyle = h.config.accentColor;
      ctx.fillRect(-12, -16, 24, 5);
    }

    ctx.fillStyle = flash ? '#ffffff' : h.config.isSkeleton ? '#ede8d8' : h.config.primaryColor;
    ctx.beginPath();
    ctx.roundRect(-11, -54, 22, 21, 7);
    ctx.fill();
    ctx.stroke();

    if (h.config.hasHorns) {
      ctx.fillStyle = h.config.accentColor;
      ctx.beginPath();
      ctx.moveTo(-8, -52);
      ctx.lineTo(-14, -64);
      ctx.lineTo(-2, -54);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(8, -52);
      ctx.lineTo(14, -64);
      ctx.lineTo(2, -54);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = h.config.isSkeleton ? '#38bdf8' : h.config.weaponColor;
    ctx.fillRect(0, -47, 9, 4);

    const legOff = moving ? Math.sin(h.walkPhase) * 6 : 0;
    ctx.fillStyle = flash ? '#ffffff' : '#18181b';
    ctx.fillRect(-9 + legOff, -8, 6, 12);
    ctx.fillRect(3 - legOff, -8, 6, 12);

    ctx.save();
    ctx.translate(12, -22);
    const swing = h.attackTimer > 0 ? Math.sin((h.attackTimer / 0.2) * Math.PI) * 1.9 : -0.35;
    ctx.rotate(swing);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, -34, 7, 36);
    ctx.fillStyle = h.config.weaponColor;
    ctx.fillRect(5, -34, 3, 36);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-5, 0, 17, 5);
    ctx.restore();

    ctx.restore();

    ctx.fillStyle = 'rgba(9, 6, 13, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-28, -76, 56, 15, 4);
    ctx.fill();
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = h.config.accentColor;
    ctx.fillText(`${h.config.label}·${getControlLabel(h.inputSource, h.gamepadIndex)}`, 0, -65);

    const pct = Math.max(0, h.hp / h.maxHp);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-18, -59, 36, 4);
    ctx.fillStyle = pct > 0.35 ? h.config.accentColor : '#ef4444';
    ctx.fillRect(-18, -59, 36 * pct, 4);

    ctx.restore();
  }

  private drawImpStalker(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const bob = e.isDead ? 0 : Math.abs(Math.sin(e.walkPhase)) * 5;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.4) : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);
    ctx.translate(0, -bob);

    ctx.fillStyle = '#991b1b';
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(-12, -26 + s * 6);
      ctx.lineTo(-22, -32 + s * 6);
      ctx.lineTo(-10, -20 + s * 6);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = flash ? '#ffffff' : '#7f1d1d';
    ctx.strokeStyle = '#110708';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -34, 24, 26, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : '#521515';
    ctx.beginPath();
    ctx.roundRect(-6, -49, 20, 18, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.moveTo(-2, -48);
    ctx.lineTo(-16, -60);
    ctx.lineTo(4, -44);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.fillRect(4, -43, 6, 3.5);
    const orb = 5 + Math.sin(time * 14 + e.id) * 1.5;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(16, -24, orb, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#450a0a';
    ctx.fillRect(-9, -8, 6, 12);
    ctx.fillRect(3, -8, 6, 12);

    ctx.restore();
    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 62, 30, e.hp / e.maxHp, '#f97316');
    }
  }

  private drawShieldSoldier(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.4) : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);

    ctx.fillStyle = flash ? '#ffffff' : '#2f323b';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-13, -38, 26, 30, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : '#40434e';
    ctx.beginPath();
    ctx.roundRect(-10, -56, 20, 19, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-2, -49, 10, 4);

    const legOff = Math.sin(e.walkPhase) * 5;
    ctx.fillStyle = '#1f2128';
    ctx.fillRect(-9 + legOff, -8, 7, 13);
    ctx.fillRect(2 - legOff, -8, 7, 13);

    if (e.shieldActive !== false) {
      const pulse = 0.72 + 0.18 * Math.sin(time * 9 + e.id);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse * 0.65})`;
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(12, -48, 12, 48, 4);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 68, 36, e.hp / e.maxHp, '#ef4444');
    }
  }

  private drawMancubus(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const waddle = e.isDead ? 0 : Math.sin(e.walkPhase) * 3;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.5) : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);
    ctx.translate(0, -Math.abs(waddle));

    ctx.fillStyle = flash ? '#ffffff' : '#6b4238';
    ctx.strokeStyle = '#120a09';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -34, 30, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(-16, -42, 32, 22);
    const glow = 0.7 + 0.3 * Math.sin(time * 8 + e.id);
    ctx.fillStyle = `rgba(249, 115, 22, ${glow})`;
    ctx.fillRect(-11, -37, 22, 12);

    ctx.fillStyle = '#374151';
    ctx.fillRect(-30, -56, 18, 16);
    ctx.fillRect(12, -56, 18, 16);

    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#09090b';
    ctx.fillRect(18, -38, 28, 15);
    ctx.strokeRect(18, -38, 28, 15);
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(42, -35, 5, 9);

    ctx.fillStyle = flash ? '#ffffff' : '#57362e';
    ctx.beginPath();
    ctx.roundRect(-12, -72, 24, 20, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bef264';
    ctx.fillRect(0, -65, 8, 4);

    ctx.fillStyle = '#27272a';
    ctx.fillRect(-18, -8, 12, 15);
    ctx.fillRect(6, -8, 12, 15);

    ctx.restore();
    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 84, 52, e.hp / e.maxHp, '#fb923c');
    }
  }

  private drawAgaddonHunter(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const stride = e.isDead ? 0 : Math.abs(Math.sin(e.walkPhase)) * 5;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.45) : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);
    ctx.translate(0, -stride);

    ctx.fillStyle = flash ? '#ffffff' : '#26232f';
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-16, -56, 32, 42, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath();
    ctx.moveTo(-16, -54);
    ctx.lineTo(-34, -68);
    ctx.lineTo(-14, -38);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -54);
    ctx.lineTo(34, -68);
    ctx.lineTo(14, -38);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#3f3b4a';
    ctx.beginPath();
    ctx.roundRect(-12, -78, 24, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff2e4c';
    ctx.fillRect(-1, -69, 9, 4);

    const thrust = Math.sin(time * 8 + e.id) * 4;
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(16 + thrust, -56, 7, 46);
    ctx.fillStyle = '#f87171';
    ctx.beginPath();
    ctx.moveTo(14 + thrust, -56);
    ctx.lineTo(20 + thrust, -84);
    ctx.lineTo(26 + thrust, -56);
    ctx.closePath();
    ctx.fill();

    const legOff = Math.sin(e.walkPhase) * 6;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-11 + legOff, -14, 8, 20);
    ctx.fillRect(3 - legOff, -14, 8, 20);

    ctx.restore();
    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 92, 46, e.hp / e.maxHp, '#f43f5e');
    }
  }

  private drawVagary(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.6) : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 48, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);

    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const lx = -16 + i * 16;
      const step = Math.sin(time * 8 + i * 2 + e.walkPhase) * 7;
      ctx.beginPath();
      ctx.moveTo(lx, -22);
      ctx.lineTo(lx - 26 + i * 10, -40 + step);
      ctx.lineTo(lx - 42 + i * 18, 8);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(lx, -22);
      ctx.lineTo(lx + 30, -38 - step);
      ctx.lineTo(lx + 46, 8);
      ctx.stroke();
    }

    ctx.fillStyle = flash ? '#ffffff' : '#14532d';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(-20, -32, 26, 20, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : '#27272a';
    ctx.strokeStyle = '#09090b';
    ctx.beginPath();
    ctx.roundRect(-8, -56, 36, 36, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e7e5e4';
    ctx.beginPath();
    ctx.roundRect(0, -80, 26, 26, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(10, -70, 9, 5);

    ctx.restore();
    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 96, 68, e.hp / e.maxHp, '#4ade80');
    }
  }

  private drawCyberdemon(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.65) : 1;
    const stomp = e.isDead ? 0 : Math.abs(Math.sin(e.walkPhase)) * 5;

    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 54, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);
    ctx.translate(0, -stomp);

    ctx.fillStyle = flash ? '#ffffff' : '#4a1d1f';
    ctx.strokeStyle = '#0a070a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(-34, -84, 68, 70, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1f2937';
    ctx.fillRect(-18, -68, 36, 32);
    const pulse = 0.75 + 0.25 * Math.sin(time * 12);
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, -52, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#09090b';
    ctx.lineWidth = 3;
    ctx.fillRect(26, -64, 42, 22);
    ctx.strokeRect(26, -64, 42, 22);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(62, -60, 8, 14);

    ctx.fillStyle = flash ? '#ffffff' : '#2f1417';
    ctx.beginPath();
    ctx.roundRect(-20, -118, 40, 36, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e7e2d5';
    ctx.beginPath();
    ctx.moveTo(-16, -112);
    ctx.quadraticCurveTo(-48, -138, -56, -98);
    ctx.lineTo(-40, -96);
    ctx.quadraticCurveTo(-36, -118, -12, -104);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -112);
    ctx.quadraticCurveTo(48, -138, 56, -98);
    ctx.lineTo(40, -96);
    ctx.quadraticCurveTo(36, -118, 12, -104);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.fillRect(-10, -102, 7, 5);
    ctx.fillRect(3, -102, 7, 5);

    const legOff = Math.sin(e.walkPhase) * 8;
    ctx.fillStyle = '#27272a';
    ctx.fillRect(-24 + legOff, -16, 18, 28);
    ctx.fillRect(6 - legOff, -16, 18, 28);

    ctx.restore();
    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 134, 86, e.hp / e.maxHp, '#ef4444');
    }
  }

  private drawAzrak(azrak: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(azrak.x, azrak.y);

    const flash = azrak.hitFlash > 0;
    const flap = Math.sin(time * (azrak.isSeated ? 2.5 : 5.5)) * 18;
    const riseOffset = azrak.riseAnim ? Math.sin(azrak.riseAnim * Math.PI) * 14 : 0;

    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 48, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -riseOffset);
    const scale = azrak.isDead ? Math.max(0.05, azrak.deathTimer / 0.6) : 1;
    ctx.scale(azrak.facingX >= 0 ? scale : -scale, scale);

    ctx.fillStyle = flash ? '#ffffff' : '#581c25';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -58);
    ctx.lineTo(-82, -102 + flap);
    ctx.lineTo(-68, -32 + flap * 0.4);
    ctx.lineTo(-22, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(18, -58);
    ctx.lineTo(82, -102 + flap);
    ctx.lineTo(68, -32 + flap * 0.4);
    ctx.lineTo(22, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : '#16111c';
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-28, -74, 56, 62, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff4500';
    ctx.beginPath();
    ctx.roundRect(-14, -60, 28, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.roundRect(-6, -52, 12, 14, 3);
    ctx.fill();

    ctx.fillStyle = flash ? '#ffffff' : '#1c1324';
    ctx.beginPath();
    ctx.roundRect(-19, -104, 38, 32, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-14, -98);
    ctx.lineTo(-34, -138);
    ctx.lineTo(-2, -104);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -98);
    ctx.lineTo(34, -138);
    ctx.lineTo(2, -104);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ff0044';
    ctx.beginPath();
    ctx.arc(-7, -89, 4.5, 0, Math.PI * 2);
    ctx.arc(7, -89, 4.5, 0, Math.PI * 2);
    ctx.fill();

    if (!azrak.isSeated) {
      ctx.fillStyle = '#140f1a';
      ctx.fillRect(-20, -14, 14, 24);
      ctx.fillRect(6, -14, 14, 24);
    }

    ctx.save();
    ctx.translate(36, -42);
    ctx.rotate(azrak.telegraphTimer > 0 ? -0.9 : 0.25);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-3, -64, 6, 98);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(3, -62);
    ctx.lineTo(32, -46);
    ctx.lineTo(26, -18);
    ctx.lineTo(3, -28);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  private drawVioletSkeleton(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const bob = e.isDead ? 0 : Math.abs(Math.sin(e.walkPhase)) * 4;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.4) : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);
    ctx.translate(0, -bob);

    ctx.fillStyle = flash ? '#ffffff' : '#c084fc';
    ctx.strokeStyle = '#3b0764';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -30, 20, 24, 5);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#581c87';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -23);
    ctx.lineTo(7, -23);
    ctx.moveTo(-7, -17);
    ctx.lineTo(7, -17);
    ctx.stroke();

    ctx.fillStyle = flash ? '#ffffff' : '#d8b4fe';
    ctx.beginPath();
    ctx.roundRect(-9, -48, 18, 19, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-3, -48);
    ctx.lineTo(0, -58);
    ctx.lineTo(3, -48);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f0abfc';
    ctx.fillRect(0, -41, 7, 4);

    const legOff = Math.sin(e.walkPhase + time) * 4;
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(-7 + legOff, -6, 5, 11);
    ctx.fillRect(2 - legOff, -6, 5, 11);

    ctx.fillStyle = '#9333ea';
    ctx.fillRect(10, -36, 7, 26);

    ctx.restore();

    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 62, 32, e.hp / e.maxHp, '#c084fc');
    }
  }

  private drawNetherFiend(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const bob = Math.abs(Math.sin(e.walkPhase + time * 0.5)) * 4;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.4) : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);
    ctx.translate(0, -bob);

    ctx.fillStyle = flash ? '#ffffff' : '#1b1420';
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-20, -28, 40, 26, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f97316';
    ctx.fillRect(-10, -22, 20, 14);

    ctx.fillStyle = '#ef4444';
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(s * 10 - 4, -28);
      ctx.lineTo(s * 10, -40);
      ctx.lineTo(s * 10 + 4, -28);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = '#ff0033';
    ctx.beginPath();
    ctx.arc(12, -20, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#110c14';
    ctx.fillRect(-16, -4, 7, 10);
    ctx.fillRect(9, -4, 7, 10);

    ctx.restore();

    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 48, 36, e.hp / e.maxHp, '#f97316');
    }
  }

  private drawGargoyle(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(e.x, e.y);

    const flash = e.hitFlash > 0;
    const hover = 18 + Math.sin(time * 7 + e.id) * 6;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.4) : 1;

    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -hover);
    ctx.scale((e.facingX >= 0 ? 1 : -1) * scale, scale);

    const flap = Math.sin(time * 14 + e.id) * 10;
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-6, -18);
    ctx.lineTo(-28, -32 + flap);
    ctx.lineTo(-22, -6 + flap * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, -18);
    ctx.lineTo(28, -32 + flap);
    ctx.lineTo(22, -6 + flap * 0.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? '#ffffff' : '#475569';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -24, 20, 22, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#c084fc';
    ctx.fillRect(1, -18, 6, 3);

    ctx.restore();

    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(e.x, e.y - 54, 30, e.hp / e.maxHp, '#a855f7');
    }
  }

  private drawRaptor(r: RaptorEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.scale(r.facingX >= 0 ? 1 : -1, 1);

    const bob = Math.abs(Math.sin(r.walkPhase + time * 2)) * 3;

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 5, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);

    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-28, -10);
    ctx.lineTo(-8, -8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = r.color;
    ctx.strokeStyle = '#0b1410';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -14, 14, 8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(8, -24, 14, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(15, -22, 3, 3);

    ctx.fillStyle = '#0f1f17';
    ctx.fillRect(-5, -7, 4, 11);
    ctx.fillRect(4, -7, 4, 11);

    ctx.restore();
  }

  private drawProjectiles(projectiles: Projectile2D[], time: number) {
    const ctx = this.ctx;
    for (const p of projectiles) {
      const pulse = 1 + Math.sin(time * 24 + p.x) * 0.14;
      ctx.save();
      ctx.translate(p.x, p.y - 22);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.coreColor;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawRealmEnemy(e: EnemyEntity, time: number) {
    const ctx = this.ctx;
    const flash = e.hitFlash > 0;
    const bob = Math.sin(e.walkPhase * 4.5 + time * 4) * 3.5;
    const scale = e.isDead ? Math.max(0.05, e.deathTimer / 0.5) : 1;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 6, e.radius * 1.05, e.radius * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Telegraph ring before enemy strikes
    if (e.telegraphTimer > 0 && !e.isDead) {
      ctx.strokeStyle = 'rgba(254,240,138,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 4, e.radius + 10, (e.radius + 10) * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(0, bob);
    ctx.scale(e.facingX >= 0 ? scale : -scale, scale);

    switch (e.type) {
      case 'frost_wraith': {
        // Floating icy cloak ghost with frost spear
        ctx.fillStyle = flash ? '#ffffff' : '#0284c7';
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -60);
        ctx.lineTo(18, -12);
        ctx.lineTo(8, -2);
        ctx.lineTo(0, -10);
        ctx.lineTo(-10, -2);
        ctx.lineTo(-18, -14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(0, -44, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c4a6e';
        ctx.fillRect(-5, -46, 3.5, 3.5);
        ctx.fillRect(2, -46, 3.5, 3.5);
        // Frost spear
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(12, -16);
        ctx.lineTo(36, -54);
        ctx.stroke();
        break;
      }
      case 'frost_colossus': {
        // Towering glacier golem with jagged ice horns
        ctx.fillStyle = flash ? '#ffffff' : '#0369a1';
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-36, -86, 72, 72, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath();
        ctx.moveTo(-26, -84);
        ctx.lineTo(-46, -122);
        ctx.lineTo(-10, -90);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(26, -84);
        ctx.lineTo(46, -122);
        ctx.lineTo(10, -90);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-16, -68, 10, 8);
        ctx.fillRect(6, -68, 10, 8);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -44, 13, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'magma_golem': {
        // Cracked volcanic rock golem with glowing magma belly
        ctx.fillStyle = flash ? '#ffffff' : '#292524';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-22, -48, 44, 42, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(0, -28, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-10, -42, 6, 4);
        ctx.fillRect(4, -42, 6, 4);
        break;
      }
      case 'magma_tyrant': {
        // Huge erupting volcano crown boss with flaming fists
        ctx.fillStyle = flash ? '#ffffff' : '#431407';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(-42, -4);
        ctx.lineTo(-28, -94);
        ctx.lineTo(28, -94);
        ctx.lineTo(42, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Erupting crown flame
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(-26, -94);
        ctx.lineTo(-10, -132 + Math.sin(time * 9) * 8);
        ctx.lineTo(0, -104);
        ctx.lineTo(14, -136 - Math.sin(time * 8) * 8);
        ctx.lineTo(26, -94);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, -56, 15, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'venom_spider': {
        // 6-legged lime toxic arachnid
        ctx.strokeStyle = '#4d7c0f';
        ctx.lineWidth = 4;
        for (let l = -1; l <= 1; l++) {
          const lx = l * 10;
          ctx.beginPath();
          ctx.moveTo(lx, -18);
          ctx.lineTo(lx - 26, -34);
          ctx.lineTo(lx - 30, 0);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(lx, -18);
          ctx.lineTo(lx + 26, -34);
          ctx.lineTo(lx + 30, 0);
          ctx.stroke();
        }
        ctx.fillStyle = flash ? '#ffffff' : '#365314';
        ctx.beginPath();
        ctx.ellipse(0, -22, 22, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(-7, -24, 4, 0, Math.PI * 2);
        ctx.arc(7, -24, 4, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'plague_hydra': {
        // Three-headed toxic serpent dragon boss
        const sway = Math.sin(time * 5) * 8;
        ctx.fillStyle = flash ? '#ffffff' : '#1a2e05';
        ctx.strokeStyle = '#84cc16';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, -26, 40, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        const heads = [
          { dx: -26, dy: -96 + sway },
          { dx: 0, dy: -116 - sway * 0.6 },
          { dx: 28, dy: -94 + sway * 0.8 },
        ];
        for (const h of heads) {
          ctx.strokeStyle = '#4d7c0f';
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(h.dx * 0.3, -44);
          ctx.lineTo(h.dx, h.dy);
          ctx.stroke();
          ctx.fillStyle = flash ? '#ffffff' : '#65a30d';
          ctx.beginPath();
          ctx.ellipse(h.dx + 6, h.dy, 15, 10, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(h.dx + 12, h.dy - 3, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case 'moss_troll': {
        // Hunchback mossy boulder troll with leaf tuft
        ctx.fillStyle = flash ? '#ffffff' : '#166534';
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(0, -30, 26, 28, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(-8, -54, 9, 0, Math.PI * 2);
        ctx.arc(6, -56, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(6, -34, 7, 5);
        break;
      }
      case 'elder_treant': {
        // Towering ancient tree boss with branch antlers & amber eyes
        ctx.fillStyle = flash ? '#ffffff' : '#451a03';
        ctx.strokeStyle = '#052e16';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(-26, -98, 52, 94, 8);
        ctx.fill();
        ctx.stroke();
        // Lush leafy crown + branch horns
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(0, -108, 36, 0, Math.PI * 2);
        ctx.arc(-28, -96, 22, 0, Math.PI * 2);
        ctx.arc(28, -96, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-13, -76, 8, 7);
        ctx.fillRect(5, -76, 8, 7);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-10, -48, 20, 14);
        break;
      }
      case 'sand_scorpion': {
        // Golden desert scorpion with curved stinging tail & pincers
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-18, -18);
        ctx.quadraticCurveTo(-48, -42, -16, -58);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(-14, -58, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flash ? '#ffffff' : '#eab308';
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -18, 22, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(24, -22, 9, 0.4, Math.PI * 1.8);
        ctx.fill();
        break;
      }
      case 'dune_pharaoh': {
        // Golden nemes headdress boss with glowing ankh staff
        ctx.fillStyle = flash ? '#ffffff' : '#92400e';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-28, -4);
        ctx.lineTo(-18, -76);
        ctx.lineTo(18, -76);
        ctx.lineTo(28, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Nemes crown headdress
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(-34, -76);
        ctx.lineTo(-16, -116);
        ctx.lineTo(16, -116);
        ctx.lineTo(34, -76);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-24, -92);
        ctx.lineTo(24, -92);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-10, -90, 6, 5);
        ctx.fillRect(4, -90, 6, 5);
        // Floating ankh staff
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(36, -10);
        ctx.lineTo(36, -96);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(36, -106, 9, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'storm_harpy': {
        // Winged blue lightning harpy swooping
        const wf = Math.sin(time * 12) * 14;
        ctx.fillStyle = flash ? '#ffffff' : '#3b82f6';
        ctx.beginPath();
        ctx.moveTo(0, -36);
        ctx.lineTo(-34, -56 + wf);
        ctx.lineTo(-20, -24 + wf * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -36);
        ctx.lineTo(34, -56 + wf);
        ctx.lineTo(20, -24 + wf * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1e3a8a';
        ctx.beginPath();
        ctx.arc(0, -40, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(3, -44, 6, 4);
        break;
      }
      case 'thunder_drake': {
        // Huge winged lightning dragon boss with electric arcs
        const wf = Math.sin(time * 8) * 18;
        ctx.fillStyle = flash ? '#ffffff' : '#1d4ed8';
        ctx.strokeStyle = '#93c5fd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-12, -58);
        ctx.lineTo(-84, -108 + wf);
        ctx.lineTo(-62, -38 + wf * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(12, -58);
        ctx.lineTo(84, -108 + wf);
        ctx.lineTo(62, -38 + wf * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = flash ? '#ffffff' : '#1e3a8a';
        ctx.beginPath();
        ctx.roundRect(-24, -84, 48, 66, 12);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-6, -118);
        ctx.lineTo(4, -92);
        ctx.lineTo(-2, -92);
        ctx.lineTo(8, -68);
        ctx.stroke();
        ctx.fillRect(4, -76, 10, 6);
        break;
      }
      case 'bone_reaper': {
        // Hooded purple death reaper carrying a curved scythe
        ctx.fillStyle = flash ? '#ffffff' : '#3b0764';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -64);
        ctx.lineTo(20, -4);
        ctx.lineTo(-20, -4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f5f0e1';
        ctx.beginPath();
        ctx.arc(0, -46, 9, 0, Math.PI * 2);
        ctx.fill();
        // Scythe
        ctx.strokeStyle = '#e7e2d5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(16, -2);
        ctx.lineTo(24, -64);
        ctx.stroke();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(16, -60, 16, -1.2, 0.4);
        ctx.stroke();
        break;
      }
      case 'crystal_sentinel': {
        // Floating diamond magenta/cyan prism construct
        ctx.fillStyle = flash ? '#ffffff' : '#d946ef';
        ctx.strokeStyle = '#fdf4ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -62);
        ctx.lineTo(22, -32);
        ctx.lineTo(0, -6);
        ctx.lineTo(-22, -32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -32, 7, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'star_archon': {
        // Cosmic winged archon boss with orbiting glowing stars
        ctx.strokeStyle = '#f0abfc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -68, 44, 0, Math.PI * 2);
        ctx.stroke();
        for (let s = 0; s < 4; s++) {
          const ang = time * 2.5 + s * (Math.PI / 2);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 44, -68 + Math.sin(ang) * 44, 5.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = flash ? '#ffffff' : '#701a75';
        ctx.strokeStyle = '#f5d0fe';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -112);
        ctx.lineTo(28, -58);
        ctx.lineTo(0, -8);
        ctx.lineTo(-28, -58);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(0, -70, 11, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'gold_knight': {
        // Plumed gilded champion knight with shield and lance
        ctx.fillStyle = flash ? '#ffffff' : '#ca8a04';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-18, -54, 36, 46, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(-4, -56);
        ctx.lineTo(-14, -76);
        ctx.lineTo(8, -64);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(10, -44, 10, 28);
        break;
      }
      default:
        break;
    }

    ctx.restore();

    if (!e.isDead && e.hp < e.maxHp) {
      this.drawEnemyHpBar(0, e.isBoss ? -136 : -74, e.isBoss ? 78 : 42, e.hp / e.maxHp, e.isBoss ? '#fbbf24' : '#ef4444');
    }

    ctx.restore();
  }

  private drawEnemyHpBar(x: number, y: number, w: number, pct: number, color: string) {
    const ctx = this.ctx;
    const clamped = Math.max(0, Math.min(1, pct));
    ctx.fillStyle = '#09060d';
    ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 7);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, y, w * clamped, 5);
  }

  private drawSlashes(slashes: SlashEffect2D[]) {
    const ctx = this.ctx;
    for (const s of slashes) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.translate(s.x, s.y - 22);
      ctx.rotate(s.angle);
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = s.isWide ? 14 * alpha : 9 * alpha;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, s.radius, -1.05, 1.05);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  private drawParticles(particles: Particle2D[]) {
    const ctx = this.ctx;
    for (const p of particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private drawFloatingTexts(texts: FloatingText2D[]) {
    const ctx = this.ctx;
    for (const t of texts) {
      if (!t.active) continue;
      const alpha = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(16 * t.scale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#09060d';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  private drawNovaReadyAura(hero: HeroEntity, time: number) {
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
    ctx.save();
    ctx.translate(hero.x, hero.y);
    const radius = 34 + pulse * 10;
    const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, radius + 14);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.28)');
    glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.16)');
    glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, 4, radius + 12, (radius + 12) * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(253, 224, 71, ${0.42 + pulse * 0.35})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 4, radius, radius * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private drawGestureTrail(points: GestureTrailPoint[]) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const alpha = Math.max(0, b.life / b.maxLife);
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.9})`;
      ctx.lineWidth = 10 * alpha;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 4 * alpha;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawNovaEffect(nova: NovaEffect2D) {
    const ctx = this.ctx;
    const p = Math.max(0, Math.min(1, nova.elapsed / Math.max(0.01, nova.duration)));
    const fadeOut = 1 - p;
    const easeOut = 1 - Math.pow(1 - p, 3);
    const maxRadius = Math.hypot(WORLD_WIDTH, WORLD_HEIGHT);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1. Rotating volumetric sunburst / god rays radiating across the whole screen
    const rayAlpha = Math.sin(Math.min(1, p * 1.15) * Math.PI) * 0.55;
    if (rayAlpha > 0.01) {
      ctx.save();
      ctx.translate(nova.x, nova.y - 24);
      ctx.rotate(p * 1.1);
      const rayCount = 16;
      const rayLen = 260 + easeOut * maxRadius * 1.05;
      for (let i = 0; i < rayCount; i++) {
        const a = (i / rayCount) * Math.PI * 2;
        const spread = i % 2 === 0 ? 0.085 : 0.048;
        ctx.fillStyle =
          i % 3 === 0
            ? `rgba(254, 249, 195, ${rayAlpha})`
            : i % 3 === 1
              ? `rgba(245, 158, 11, ${rayAlpha * 0.85})`
              : `rgba(192, 132, 252, ${rayAlpha * 0.75})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - spread) * rayLen, Math.sin(a - spread) * rayLen);
        ctx.lineTo(Math.cos(a + spread) * rayLen, Math.sin(a + spread) * rayLen);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Vertical heavenly pillar of light crashing down onto the caster
    const pillarAlpha = Math.max(0, 1 - p * 1.25);
    if (pillarAlpha > 0.01) {
      const pillarW = (1 - p * 0.45) * 190 + 36;
      const pg = ctx.createLinearGradient(nova.x - pillarW, 0, nova.x + pillarW, 0);
      pg.addColorStop(0, 'rgba(168, 85, 247, 0)');
      pg.addColorStop(0.28, `rgba(245, 158, 11, ${pillarAlpha * 0.55})`);
      pg.addColorStop(0.5, `rgba(255, 255, 255, ${pillarAlpha * 0.92})`);
      pg.addColorStop(0.72, `rgba(245, 158, 11, ${pillarAlpha * 0.55})`);
      pg.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = pg;
      ctx.fillRect(nova.x - pillarW, 0, pillarW * 2, WORLD_HEIGHT);
    }

    // 3. Expanding runic mandala star beneath the epicenter
    const mandalaAlpha = Math.max(0, 1 - p * 1.35) * 0.8;
    if (mandalaAlpha > 0.01) {
      const mRadius = 60 + easeOut * 340;
      ctx.save();
      ctx.translate(nova.x, nova.y);
      ctx.scale(1, 0.52);
      ctx.rotate(-p * 1.6);
      ctx.strokeStyle = `rgba(254, 240, 138, ${mandalaAlpha})`;
      ctx.lineWidth = 6 * fadeOut + 2;
      ctx.beginPath();
      ctx.arc(0, 0, mRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(217, 70, 239, ${mandalaAlpha * 0.85})`;
      ctx.lineWidth = 4 * fadeOut + 1;
      for (let i = 0; i < 8; i++) {
        const a1 = (i / 8) * Math.PI * 2;
        const a2 = ((i + 3) / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a1) * mRadius, Math.sin(a1) * mRadius);
        ctx.lineTo(Math.cos(a2) * mRadius, Math.sin(a2) * mRadius);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Chain-judgment light beams & starbursts on every annihilated enemy
    const beamAlpha = Math.max(0, 1 - p * 1.55);
    if (beamAlpha > 0.01) {
      for (let i = 0; i < nova.targetPoints.length; i++) {
        const tp = nova.targetPoints[i];
        const midX = (nova.x + tp.x) * 0.5 + Math.sin(i * 5.7 + p * 30) * 32;
        const midY = (nova.y - 24 + tp.y - 22) * 0.5 - 40 + Math.cos(i * 4.3 + p * 26) * 28;

        ctx.strokeStyle = `rgba(245, 158, 11, ${beamAlpha * 0.85})`;
        ctx.lineWidth = 10 * beamAlpha + 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(nova.x, nova.y - 24);
        ctx.quadraticCurveTo(midX, midY, tp.x, tp.y - 22);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${beamAlpha})`;
        ctx.lineWidth = 4 * beamAlpha + 1;
        ctx.beginPath();
        ctx.moveTo(nova.x, nova.y - 24);
        ctx.quadraticCurveTo(midX, midY, tp.x, tp.y - 22);
        ctx.stroke();

        // Impact starburst at enemy site
        const burstR = 24 + easeOut * 88;
        const bg = ctx.createRadialGradient(tp.x, tp.y - 22, 4, tp.x, tp.y - 22, burstR);
        bg.addColorStop(0, `rgba(255, 255, 255, ${beamAlpha})`);
        bg.addColorStop(0.35, `rgba(253, 224, 71, ${beamAlpha * 0.85})`);
        bg.addColorStop(0.7, `rgba(192, 132, 252, ${beamAlpha * 0.45})`);
        bg.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y - 22, burstR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Three expanding concentric shockwave rings across the full viewport
    const rings = [
      { delay: 0, color: 'rgba(255, 255, 255, ', width: 28 },
      { delay: 0.08, color: 'rgba(251, 191, 36, ', width: 22 },
      { delay: 0.16, color: 'rgba(192, 132, 252, ', width: 18 },
    ];
    for (const ring of rings) {
      const rp = (p - ring.delay) / (1 - ring.delay);
      if (rp <= 0 || rp >= 1) continue;
      const re = 1 - Math.pow(1 - rp, 2.6);
      const r = re * maxRadius * 1.1;
      const ra = (1 - rp) * 0.92;
      ctx.strokeStyle = `${ring.color}${ra})`;
      ctx.lineWidth = Math.max(2, ring.width * (1 - rp));
      ctx.beginPath();
      ctx.arc(nova.x, nova.y - 22, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 6. Central incandescent supernova core
    const coreRadius = 40 + easeOut * 520;
    const coreAlpha = Math.max(0, 1 - p * 1.45);
    if (coreAlpha > 0.01) {
      const cg = ctx.createRadialGradient(nova.x, nova.y - 22, 8, nova.x, nova.y - 22, coreRadius);
      cg.addColorStop(0, `rgba(255, 255, 255, ${coreAlpha * 0.95})`);
      cg.addColorStop(0.22, `rgba(254, 240, 138, ${coreAlpha * 0.72})`);
      cg.addColorStop(0.55, `rgba(245, 158, 11, ${coreAlpha * 0.35})`);
      cg.addColorStop(0.82, `rgba(168, 85, 247, ${coreAlpha * 0.16})`);
      cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(nova.x, nova.y - 22, coreRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7. Full-screen white-gold flash peaking quickly then gently dissipating
    let flashAlpha = 0;
    if (p < 0.12) {
      flashAlpha = (p / 0.12) * 0.88;
    } else {
      flashAlpha = Math.max(0, Math.pow(1 - (p - 0.12) / 0.88, 2.2) * 0.82);
    }
    if (flashAlpha > 0.01) {
      const fg = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      fg.addColorStop(0, `rgba(255, 251, 235, ${flashAlpha})`);
      fg.addColorStop(0.5, `rgba(253, 224, 71, ${flashAlpha * 0.72})`);
      fg.addColorStop(1, `rgba(216, 180, 254, ${flashAlpha * 0.65})`);
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    ctx.restore();
  }
}
