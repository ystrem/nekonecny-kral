import { EnemyType, HeroConfig, InputSource, PlayerWeapon } from './types';
import { getControlLabel } from './rules';

export const WORLD_WIDTH = 1360;
export const WORLD_HEIGHT = 860;
export const ARENA_LEFT = 140;
export const ARENA_RIGHT = WORLD_WIDTH - 140;
export const ARENA_TOP = 155;
export const ARENA_BOTTOM = WORLD_HEIGHT - 55;
export const THRONE_X = WORLD_WIDTH / 2;
export const THRONE_Y = 175;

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

export interface RenderFrameState {
  time: number;
  isTitle: boolean;
  heroes: HeroEntity[];
  enemies: EnemyEntity[];
  raptors: RaptorEntity[];
  titan: TitanEntity;
  azrak: EnemyEntity | null;
  particles: Particle2D[];
  floatingTexts: FloatingText2D[];
  slashes: SlashEffect2D[];
  crownAvailable: boolean;
  crownClaimed: boolean;
  shakeX: number;
  shakeY: number;
  activeWeapon: PlayerWeapon;
  mountPromptVisible: boolean;
}

interface PillarPos {
  x: number;
  y: number;
  hasBrazier: boolean;
}

const PILLARS: PillarPos[] = [
  { x: 185, y: 240, hasBrazier: true },
  { x: WORLD_WIDTH - 185, y: 240, hasBrazier: true },
  { x: 185, y: 455, hasBrazier: true },
  { x: WORLD_WIDTH - 185, y: 455, hasBrazier: true },
  { x: 185, y: 675, hasBrazier: true },
  { x: WORLD_WIDTH - 185, y: 675, hasBrazier: true },
  { x: 430, y: 200, hasBrazier: true },
  { x: WORLD_WIDTH - 430, y: 200, hasBrazier: true },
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

    // Fit full arena cleanly while keeping aspect ratio and filling background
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
    // Full backdrop behind arena
    ctx.fillStyle = '#09060d';
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    ctx.save();
    ctx.translate(this.currentOffsetX + state.shakeX, this.currentOffsetY + state.shakeY);
    ctx.scale(this.currentScale, this.currentScale);

    // 1. Arena floor, lava rivers, rune path
    this.drawEnvironment(state.time, state.crownAvailable);

    // 2. Enemy attack telegraph rings (drawn under actors)
    this.drawTelegraphs(state.enemies, state.time);

    // 3. Throne of Bones dais & backrest
    this.drawThroneOfBones(state.time, state.crownAvailable, state.crownClaimed);

    // 4. Titan breath VFX (drawn beneath heads when angled)
    if (state.titan.activeBreath !== 'none' && state.titan.breathTimer > 0) {
      this.drawTitanBreath(state.titan, state.time);
    }

    // 5. Y-sorted dynamic drawables
    const drawList: { sortY: number; draw: () => void }[] = [];

    // Pillars
    for (const p of PILLARS) {
      drawList.push({
        sortY: p.y,
        draw: () => this.drawPillar(p, state.time),
      });
    }

    // Raptors
    for (const r of state.raptors) {
      drawList.push({
        sortY: r.y,
        draw: () => this.drawRaptor(r, state.time),
      });
    }

    // Titan T-Rex
    drawList.push({
      sortY: state.titan.y,
      draw: () => this.drawTitan(state.titan, state.time, state.heroes, state.mountPromptVisible),
    });

    // Heroes (when not mounted)
    for (const h of state.heroes) {
      if (h.mounted && state.titan.mountedByHeroId === h.config.id) continue;
      drawList.push({
        sortY: h.y,
        draw: () => this.drawHero(h, state.time),
      });
    }

    // Enemies (including Azrak!)
    for (const e of state.enemies) {
      drawList.push({
        sortY: e.type === 'azrak' && e.isSeated ? THRONE_Y + 6 : e.y,
        draw: () => {
          if (e.type === 'azrak') {
            this.drawAzrak(e, state.time);
          } else if (e.type === 'violet_skeleton') {
            this.drawVioletSkeleton(e, state.time);
          } else if (e.type === 'gargoyle') {
            this.drawGargoyle(e, state.time);
          } else {
            this.drawNetherFiend(e, state.time);
          }
        },
      });
    }

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) {
      item.draw();
    }

    // 6. Slash arcs
    this.drawSlashes(state.slashes);

    // 7. Particles
    this.drawParticles(state.particles);

    // 8. Floating damage numbers
    this.drawFloatingTexts(state.floatingTexts);

    // 9. Atmospheric vignette
    const grad = ctx.createRadialGradient(
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.45,
      WORLD_HEIGHT * 0.35,
      WORLD_WIDTH * 0.5,
      WORLD_HEIGHT * 0.5,
      WORLD_WIDTH * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(5,2,10,0.45)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.restore();
  }

  private drawEnvironment(time: number, crownAvailable: boolean) {
    const ctx = this.ctx;

    // Outer lava chasm
    const lavaGrad = ctx.createLinearGradient(0, 0, WORLD_WIDTH, 0);
    lavaGrad.addColorStop(0, '#5a1008');
    lavaGrad.addColorStop(0.08, '#dc2626');
    lavaGrad.addColorStop(0.11, '#f97316');
    lavaGrad.addColorStop(0.89, '#f97316');
    lavaGrad.addColorStop(0.92, '#dc2626');
    lavaGrad.addColorStop(1, '#5a1008');
    ctx.fillStyle = lavaGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Animated magma ripples in side rivers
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

    // Fortress dark obsidian floor slab
    ctx.fillStyle = '#181220';
    ctx.fillRect(ARENA_LEFT - 14, 0, ARENA_RIGHT - ARENA_LEFT + 28, WORLD_HEIGHT);

    // Raised stone cliff bevels along lava edges
    ctx.fillStyle = '#2b1e33';
    ctx.fillRect(ARENA_LEFT - 14, 0, 18, WORLD_HEIGHT);
    ctx.fillRect(ARENA_RIGHT - 4, 0, 18, WORLD_HEIGHT);

    // North fortress wall behind Throne of Bones
    const wallGrad = ctx.createLinearGradient(0, 0, 0, ARENA_TOP + 15);
    wallGrad.addColorStop(0, '#0a070f');
    wallGrad.addColorStop(0.7, '#1d1428');
    wallGrad.addColorStop(1, '#2b1b36');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(ARENA_LEFT, 0, ARENA_RIGHT - ARENA_LEFT, ARENA_TOP + 12);

    // Subtle stone flagstones grid
    ctx.strokeStyle = 'rgba(147, 51, 234, 0.08)';
    ctx.lineWidth = 2;
    const tileW = 80;
    const tileH = 60;
    for (let x = ARENA_LEFT; x <= ARENA_RIGHT; x += tileW) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA_TOP);
      ctx.lineTo(x, WORLD_HEIGHT);
      ctx.stroke();
    }
    for (let y = ARENA_TOP; y <= WORLD_HEIGHT; y += tileH) {
      ctx.beginPath();
      ctx.moveTo(ARENA_LEFT, y);
      ctx.lineTo(ARENA_RIGHT, y);
      ctx.stroke();
    }

    // Crimson & violet ceremonial carpet/runeway leading to Throne of Bones
    const rugW = 190;
    const rugX = THRONE_X - rugW * 0.5;
    ctx.fillStyle = '#2a1026';
    ctx.fillRect(rugX, THRONE_Y + 25, rugW, WORLD_HEIGHT - THRONE_Y);
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(rugX + 8, THRONE_Y + 25, rugW - 16, WORLD_HEIGHT - THRONE_Y);

    // Central battle sigil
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

    // Flowing blood-lava fissures in floor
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

  private drawThroneOfBones(time: number, crownAvailable: boolean, crownClaimed: boolean) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(THRONE_X, THRONE_Y);

    // Glow behind throne
    const glow = ctx.createRadialGradient(0, -25, 10, 0, -25, 170);
    glow.addColorStop(0, crownAvailable ? 'rgba(245,158,11,0.45)' : 'rgba(147,51,234,0.45)');
    glow.addColorStop(0.55, 'rgba(220,38,38,0.18)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -25, 170, 0, Math.PI * 2);
    ctx.fill();

    // 3 stepped skull dais tiers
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

    // Small glowing violet skulls along the step fronts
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

    // Giant curving Bone Ribs flanking the Throne of Bones
    for (let r = 0; r < 3; r++) {
      const spread = 56 + r * 20;
      const height = 105 - r * 14;
      ctx.strokeStyle = r % 2 === 0 ? '#c084fc' : '#e5dfd3';
      ctx.lineWidth = 10 - r * 2;
      ctx.lineCap = 'round';
      // Left rib
      ctx.beginPath();
      ctx.moveTo(-48, -10);
      ctx.quadraticCurveTo(-spread - 18, -height * 0.65, -spread + 20, -height);
      ctx.stroke();
      // Right rib (dripping crimson)
      ctx.strokeStyle = r % 2 === 0 ? '#dc2626' : '#e5dfd3';
      ctx.beginPath();
      ctx.moveTo(48, -10);
      ctx.quadraticCurveTo(spread + 18, -height * 0.65, spread - 20, -height);
      ctx.stroke();
    }

    // Spine backrest
    ctx.fillStyle = '#e7e2d5';
    ctx.strokeStyle = '#110c17';
    ctx.lineWidth = 3;
    ctx.fillRect(-38, -98, 76, 92);
    ctx.strokeRect(-38, -98, 76, 92);

    // Vertebrae ribs etched into backrest
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 3;
    for (let y = -84; y <= -20; y += 16) {
      ctx.beginPath();
      ctx.moveTo(-30, y);
      ctx.lineTo(30, y);
      ctx.stroke();
    }

    // Colossal horned skull crowning the backrest
    ctx.fillStyle = '#1b1421';
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-24, -132, 48, 36, 10);
    ctx.fill();
    ctx.stroke();

    // Crown skull horns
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

    // Glowing eyes on bone throne skull
    ctx.fillStyle = '#d946ef';
    ctx.beginPath();
    ctx.arc(-9, -114, 4, 0, Math.PI * 2);
    ctx.arc(9, -114, 4, 0, Math.PI * 2);
    ctx.fill();

    // Seat cushion
    ctx.fillStyle = '#581c2b';
    ctx.fillRect(-34, -22, 68, 16);

    // Floating Crown of Eternity (visible clearly when Azrak falls!)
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
      ctx.fillText('▲ VYSTOUPEJ NA TRŮN KOSTI ▲', 0, 74);
    }

    ctx.restore();
  }

  private drawPillar(p: PillarPos, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 30, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Basalt pillar body
    ctx.fillStyle = '#251d2e';
    ctx.strokeStyle = '#0c0812';
    ctx.lineWidth = 3;
    ctx.fillRect(-18, -74, 36, 80);
    ctx.strokeRect(-18, -74, 36, 80);

    // Highlight edge
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(-15, -72, 8, 76);

    // Cap
    ctx.fillStyle = '#362942';
    ctx.fillRect(-23, -82, 46, 12);
    ctx.strokeRect(-23, -82, 46, 12);

    if (p.hasBrazier) {
      const flicker = Math.sin(time * 9 + p.x * 0.1 + p.y * 0.1) * 4;
      const g = ctx.createRadialGradient(0, -92, 4, 0, -92, 65 + flicker);
      g.addColorStop(0, 'rgba(251, 146, 60, 0.5)');
      g.addColorStop(0.5, 'rgba(220, 38, 38, 0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -92, 65 + flicker, 0, Math.PI * 2);
      ctx.fill();

      // Flame
      ctx.fillStyle = '#ef4444';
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
      const maxR = e.type === 'azrak' ? 145 : e.radius + 36;

      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle =
        e.type === 'azrak'
          ? `rgba(239, 68, 68, ${0.45 + Math.sin(time * 24) * 0.25})`
          : 'rgba(192, 132, 252, 0.7)';
      ctx.lineWidth = e.type === 'azrak' ? 4 : 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, maxR, maxR * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle =
        e.type === 'azrak' ? 'rgba(220, 38, 38, 0.22)' : 'rgba(168, 85, 247, 0.18)';
      ctx.beginPath();
      ctx.ellipse(0, 0, maxR * progress, maxR * 0.72 * progress, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawTitan(
    titan: TitanEntity,
    time: number,
    heroes: HeroEntity[],
    showMountPrompt: boolean
  ) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(titan.x, titan.y);

    const bob = Math.sin(titan.walkPhase) * 4;
    const facing = titan.facingX >= 0 ? 1 : -1;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 74, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    // Purple curse ring while serving Azrak
    if (!titan.freed) {
      ctx.strokeStyle = `rgba(168, 85, 247, ${0.55 + Math.sin(time * 5) * 0.2})`;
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
    const bodyColor = flash ? '#ffffff' : '#251329';
    const boneLeft = '#dc2626'; // Bleeding crimson bone
    const boneRight = '#c084fc'; // Violet necromantic bone

    // Tail with bone spikes
    const tailWag = Math.sin(time * 3.5 + titan.walkPhase * 0.5) * 10;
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

    // Back leg
    const legSwing = Math.sin(titan.walkPhase) * 10;
    ctx.fillStyle = '#1b0f20';
    ctx.beginPath();
    ctx.roundRect(-24 - legSwing, -22, 22, 34, 6);
    ctx.fill();
    ctx.stroke();

    // Massive skeletal torso
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(0, -40, 52, 30, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Exposed Ribcage: bleeding crimson & violet ribs!
    for (let i = 0; i < 5; i++) {
      const rx = -24 + i * 12;
      ctx.strokeStyle = i % 2 === 0 ? boneLeft : boneRight;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(rx, -40, 22, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();

      // Dripping crimson blood drops
      if (i % 2 === 0) {
        const dropY = ((time * 42 + i * 18) % 24);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(rx + 6, -16 + dropY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Dual-element dorsal spikes (Red fire & Violet plasma)
    for (let i = 0; i < 5; i++) {
      const sx = -32 + i * 16;
      ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#a855f7';
      ctx.beginPath();
      ctx.moveTo(sx - 6, -64);
      ctx.lineTo(sx, -84 - (i % 2) * 5);
      ctx.lineTo(sx + 6, -64);
      ctx.closePath();
      ctx.fill();
    }

    // Front leg
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.roundRect(8 + legSwing, -22, 24, 36, 6);
    ctx.fill();
    ctx.stroke();

    // Clawed feet
    ctx.fillStyle = '#e7e2d5';
    ctx.fillRect(24 + legSwing, 8, 12, 6);
    ctx.fillRect(-10 - legSwing, 6, 10, 6);

    // Skeletal Skull & Jaw
    ctx.save();
    ctx.translate(46, -68);
    // Upper skull
    ctx.fillStyle = flash ? '#ffffff' : '#2a1630';
    ctx.strokeStyle = '#09050c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-16, -24, 58, 32, 8);
    ctx.fill();
    ctx.stroke();

    // Violet skull armor plates
    ctx.strokeStyle = boneRight;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, -20);
    ctx.lineTo(36, -16);
    ctx.stroke();

    // Dual Horns (red & violet)
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-10, -22);
    ctx.lineTo(-22, -48);
    ctx.lineTo(2, -22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.lineTo(-4, -52);
    ctx.lineTo(16, -22);
    ctx.closePath();
    ctx.fill();

    // Glowing Eye
    ctx.fillStyle = titan.activeBreath === 'plasma' ? '#d946ef' : '#ff1e38';
    ctx.beginPath();
    ctx.arc(14, -10, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Lower jaw
    const jawAngle = 0.08 + titan.jawOpen * 0.45;
    ctx.save();
    ctx.translate(-2, 4);
    ctx.rotate(jawAngle);
    ctx.fillStyle = '#201024';
    ctx.beginPath();
    ctx.roundRect(-6, 0, 46, 14, 5);
    ctx.fill();
    ctx.stroke();
    // Fangs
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

    // Saddle & Rider!
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.fillRect(-16, -70, 32, 10);
    ctx.strokeRect(-16, -70, 32, 10);

    if (titan.mountedByHeroId !== null) {
      const rider = heroes.find((h) => h.config.id === titan.mountedByHeroId);
      if (rider) {
        ctx.save();
        ctx.translate(0, -68);
        // Compact mounted hero silhouette
        ctx.fillStyle = rider.config.primaryColor;
        ctx.strokeStyle = '#09060d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-10, -24, 20, 24, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = rider.config.isSkeleton ? '#f5f0e1' : rider.config.primaryColor;
        ctx.beginPath();
        ctx.arc(0, -32, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = rider.config.accentColor;
        ctx.fillRect(0, -34, 7, 4);
        ctx.restore();
      }
    }

    ctx.restore();

    // Status tag above T-Rex
    ctx.save();
    ctx.translate(titan.x, titan.y - 116);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    if (!titan.freed) {
      ctx.fillStyle = '#c084fc';
      ctx.fillText('Kostlivý T-Rex (V moci Azraka)', 0, 0);
    } else if (showMountPrompt && titan.mountedByHeroId === null) {
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('[T / Y] OSEDLAT TITÁNA', 0, -4 + Math.sin(time * 6) * 2);
    } else if (titan.mountedByHeroId !== null) {
      ctx.fillStyle = '#fb923c';
      ctx.fillText('Rudo-fialový titán', 0, -4);
    }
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
      g.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      g.addColorStop(0.35, 'rgba(239, 68, 68, 0.88)');
      g.addColorStop(1, 'rgba(153, 27, 27, 0)');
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
      // Violet plasma beam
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
      // Fallen marker waiting for auto-revive or retry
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

    // Ground contact shadow + colored player ring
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

    // Flowing cape
    ctx.fillStyle = flash ? '#ffffff' : h.config.accentColor;
    ctx.beginPath();
    ctx.moveTo(-8, -32);
    ctx.lineTo(-22, -4 + (moving ? Math.sin(h.walkPhase) * 4 : 0));
    ctx.lineTo(4, -6);
    ctx.closePath();
    ctx.fill();

    // Torso
    ctx.fillStyle = flash ? '#ffffff' : h.config.primaryColor;
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-12, -34, 24, 28, 6);
    ctx.fill();
    ctx.stroke();

    // Belt or rib stripes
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

    // Head / Helmet / Skull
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

    // Glowing Visor / Eyes
    ctx.fillStyle = h.config.isSkeleton ? '#38bdf8' : h.config.weaponColor;
    ctx.fillRect(0, -47, 9, 4);

    // Legs
    const legOff = moving ? Math.sin(h.walkPhase) * 6 : 0;
    ctx.fillStyle = flash ? '#ffffff' : '#18181b';
    ctx.fillRect(-9 + legOff, -8, 6, 12);
    ctx.fillRect(3 - legOff, -8, 6, 12);

    // Weapon (Sword with dark core + glowing crimson/accent edge)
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

    // Label tag (H1 · WASD / GP 1 / AI)
    ctx.fillStyle = 'rgba(9, 6, 13, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-28, -76, 56, 15, 4);
    ctx.fill();
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = h.config.accentColor;
    ctx.fillText(`${h.config.label}·${getControlLabel(h.inputSource, h.gamepadIndex)}`, 0, -65);

    // Mini HP bar below label
    const pct = Math.max(0, h.hp / h.maxHp);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-18, -59, 36, 4);
    ctx.fillStyle = pct > 0.35 ? h.config.accentColor : '#ef4444';
    ctx.fillRect(-18, -59, 36 * pct, 4);

    ctx.restore();
  }

  private drawAzrak(azrak: EnemyEntity, time: number) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(azrak.x, azrak.y);

    const flash = azrak.hitFlash > 0;
    const flap = Math.sin(time * (azrak.isSeated ? 2.5 : 5.5)) * 18;
    const riseOffset = azrak.riseAnim ? Math.sin(azrak.riseAnim * Math.PI) * 14 : 0;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 48, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -riseOffset);
    const scale = azrak.isDead ? Math.max(0.05, azrak.deathTimer / 0.6) : 1;
    ctx.scale(azrak.facingX >= 0 ? scale : -scale, scale);

    // Wings
    ctx.fillStyle = flash ? '#ffffff' : '#581c25';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    // Left wing
    ctx.beginPath();
    ctx.moveTo(-18, -58);
    ctx.lineTo(-82, -102 + flap);
    ctx.lineTo(-68, -32 + flap * 0.4);
    ctx.lineTo(-22, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Right wing
    ctx.beginPath();
    ctx.moveTo(18, -58);
    ctx.lineTo(82, -102 + flap);
    ctx.lineTo(68, -32 + flap * 0.4);
    ctx.lineTo(22, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armored Demon Torso
    ctx.fillStyle = flash ? '#ffffff' : '#16111c';
    ctx.strokeStyle = '#09060d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-28, -74, 56, 62, 10);
    ctx.fill();
    ctx.stroke();

    // Burning lava core
    ctx.fillStyle = '#ff4500';
    ctx.beginPath();
    ctx.roundRect(-14, -60, 28, 30, 5);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.roundRect(-6, -52, 12, 14, 3);
    ctx.fill();

    // Head & Curved Demon Horns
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

    // Eyes
    ctx.fillStyle = '#ff0044';
    ctx.beginPath();
    ctx.arc(-7, -89, 4.5, 0, Math.PI * 2);
    ctx.arc(7, -89, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    if (!azrak.isSeated) {
      ctx.fillStyle = '#140f1a';
      ctx.fillRect(-20, -14, 14, 24);
      ctx.fillRect(6, -14, 14, 24);
    }

    // Nether Halberd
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

    // Ribcage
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

    // Skull
    ctx.fillStyle = flash ? '#ffffff' : '#d8b4fe';
    ctx.beginPath();
    ctx.roundRect(-9, -48, 18, 19, 6);
    ctx.fill();
    ctx.stroke();

    // Crest horn
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(-3, -48);
    ctx.lineTo(0, -58);
    ctx.lineTo(3, -48);
    ctx.closePath();
    ctx.fill();

    // Soulfire violet eyes
    ctx.fillStyle = '#f0abfc';
    ctx.fillRect(0, -41, 7, 4);

    // Legs
    const legOff = Math.sin(e.walkPhase + time) * 4;
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(-7 + legOff, -6, 5, 11);
    ctx.fillRect(2 - legOff, -6, 5, 11);

    // Violet cleaver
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

    // Glowing magma belly
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-10, -22, 20, 14);

    // Back spikes
    ctx.fillStyle = '#ef4444';
    for (let s = -1; s <= 1; s++) {
      ctx.beginPath();
      ctx.moveTo(s * 10 - 4, -28);
      ctx.lineTo(s * 10, -40);
      ctx.lineTo(s * 10 + 4, -28);
      ctx.closePath();
      ctx.fill();
    }

    // Eye
    ctx.fillStyle = '#ff0033';
    ctx.beginPath();
    ctx.arc(12, -20, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Legs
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

    // Tail
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.moveTo(-10, -14);
    ctx.lineTo(-28, -10);
    ctx.lineTo(-8, -8);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = r.color;
    ctx.strokeStyle = '#0b1410';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -14, 14, 8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Snout & eye
    ctx.beginPath();
    ctx.roundRect(8, -24, 14, 9, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(15, -22, 3, 3);

    // Legs
    ctx.fillStyle = '#0f1f17';
    ctx.fillRect(-5, -7, 4, 11);
    ctx.fillRect(4, -7, 4, 11);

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
}
