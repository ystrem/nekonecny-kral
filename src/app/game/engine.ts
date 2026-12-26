import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GameAudio } from './audio';
import { ModelFactory } from './procedural-models';
import {
  calculateAttackDamage,
  coolTitanHeat,
  evaluateQuests,
  INITIAL_PLAYER_STATS,
  INITIAL_QUESTS,
  updateCombo,
} from './rules';
import { EnemyType, GameState, PlayerStats, PlayerWeapon, Quest } from './types';

// Pre-allocated scratch math objects to ensure zero-GC in render loop
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();

interface ActiveEnemy {
  id: number;
  type: EnemyType;
  mesh: THREE.Group;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  telegraphTimer: number;
  attackCooldown: number;
  isTelegraphing: boolean;
  isDead: boolean;
  deathTimer: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  colorType: 'red' | 'violet' | 'gold' | 'smoke';
}

export class GameEngine {
  // Renderer & Scene
  public renderer: THREE.WebGLRenderer;
  public scene: THREE.Scene;
  public camera: THREE.PerspectiveCamera;
  public isSoftwareGl = false;

  // Audio Engine
  public audio = new GameAudio();

  // State
  public state: GameState = 'title';
  public stats: PlayerStats = { ...INITIAL_PLAYER_STATS };
  public quests: Quest[] = INITIAL_QUESTS.map((q) => ({ ...q }));

  // Callbacks to notify UI
  public onStatsChange?: (stats: PlayerStats) => void;
  public onQuestsChange?: (quests: Quest[]) => void;
  public onStateChange?: (state: GameState) => void;
  public onMessage?: (msg: string, type: 'info' | 'quest' | 'critical') => void;
  public onToggleQuestLog?: () => void;

  // Entities
  private playerGroup!: THREE.Group;
  private playerWeaponGroup!: THREE.Group;
  private playerLeftLeg!: THREE.Mesh;
  private playerRightLeg!: THREE.Mesh;

  private kaiGroup!: THREE.Group;
  private kaiSwordGroup!: THREE.Group;

  private titanGroup!: THREE.Group;
  private titanHead!: THREE.Group;
  private titanJaw!: THREE.Mesh;
  private titanTail!: THREE.Group;
  private titanLeftLeg!: THREE.Group;
  private titanRightLeg!: THREE.Group;

  private raptors: { group: THREE.Group; head: THREE.Group; tail: THREE.Group }[] = [];
  private enemies: ActiveEnemy[] = [];
  private nextEnemyId = 1;

  private azrakEnemy: ActiveEnemy | null = null;
  private azrakGroup!: THREE.Group;
  private azrakHead!: THREE.Group;
  private azrakHalberd!: THREE.Group;
  private azrakWingL!: THREE.Group;
  private azrakWingR!: THREE.Group;
  private azrakRisen = false;
  private azrakRiseTimer = 0;

  private crownGroup!: THREE.Group;
  private throneZone = new THREE.Vector3(0, 1.4, -40);
  private throneSeatPos = new THREE.Vector3(0, 2.1, -43.8);

  // Particle System pool
  private particlePool: Particle[] = [];
  private maxParticles = 120;

  // Controls & Inputs
  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private mousePos = { x: 0, y: 0 };
  private isMouseDown = false;

  // Animation & Gameplay parameters
  private clock = new THREE.Clock();
  private animFrameId = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private attackCooldown = 0;
  private attackPhase = 0; // 0: idle, >0: swinging/firing
  private stepCycle = 0;

  // Cinematic Title orbit angle
  private titleOrbitAngle = 0;

  // Game tracking
  private azrakDefeated = false;
  private claimedThrone = false;

  constructor(private container: HTMLElement) {
    // 1. Detect Software WebGL
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Initialize Three.js Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f0b14);
    this.scene.fog = new THREE.FogExp2(0x130d1a, 0.015);

    this.camera = new THREE.PerspectiveCamera(
      55,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.2,
      250
    );
    this.camera.position.set(0, 15, 25);

    // 4. Studio Environment Lighting
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Key Light & Hemisphere Light
    const keyLight = new THREE.DirectionalLight(0xff6e38, 2.2);
    keyLight.position.set(30, 45, 20);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 120;
      keyLight.shadow.camera.left = -40;
      keyLight.shadow.camera.right = 40;
      keyLight.shadow.camera.top = 40;
      keyLight.shadow.camera.bottom = -40;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0x7c3aed, 0x1f142b, 1.2);
    this.scene.add(hemiLight);

    // 5. Build Environment & World
    const env = ModelFactory.createEnvironment();
    this.scene.add(env);

    // Build Throne of Bones (Trůn kosti)
    const throne = ModelFactory.createThrone();
    throne.group.position.set(0, 0, -42);
    this.throneZone = throne.throneZone.clone().add(throne.group.position);
    this.throneSeatPos = throne.seatPos.clone().add(throne.group.position);
    this.crownGroup = throne.crown;
    this.scene.add(throne.group);

    // 6. Spawn Protagonist & Companions
    this.initPlayer();
    this.initKai();
    this.initTitan();
    this.initRaptorPack();

    // 7. Initialize Azrak seated upon the Throne of Bones right at the beginning
    this.initAzrakOnThrone();

    // 8. Initialize Particle Pool
    this.initParticlePool();

    // 9. Event Listeners
    this.bindEvents();

    // 10. Start Main Loop
    this.tick();
  }

  private initAzrakOnThrone() {
    const azrak = ModelFactory.createAzrak();
    this.azrakGroup = azrak.group;
    this.azrakHalberd = azrak.halberd;
    this.azrakWingL = azrak.wingLeft;
    this.azrakWingR = azrak.wingRight;
    this.azrakHead = azrak.head;

    // Seated upon the Throne of Bones
    this.azrakGroup.position.copy(this.throneSeatPos);
    this.azrakGroup.rotation.y = 0;
    this.scene.add(this.azrakGroup);

    this.azrakEnemy = {
      id: this.nextEnemyId++,
      type: 'azrak',
      mesh: this.azrakGroup,
      hp: 1200,
      maxHp: 1200,
      speed: 3.8,
      radius: 2.5,
      telegraphTimer: 0,
      attackCooldown: 2.0,
      isTelegraphing: false,
      isDead: false,
      deathTimer: 0,
    };
  }

  private initPlayer() {
    const player = ModelFactory.createPlayer();
    this.playerGroup = player.group;
    this.playerWeaponGroup = player.weaponGroup;
    this.playerLeftLeg = player.leftLeg;
    this.playerRightLeg = player.rightLeg;

    this.playerGroup.position.set(0, 0, 15);
    this.scene.add(this.playerGroup);
  }

  private initKai() {
    const kai = ModelFactory.createKai();
    this.kaiGroup = kai.group;
    this.kaiSwordGroup = kai.swordGroup;

    this.kaiGroup.position.set(-3, 0, 17);
    this.scene.add(this.kaiGroup);
  }

  private initTitan() {
    const titan = ModelFactory.createTitan();
    this.titanGroup = titan.group;
    this.titanHead = titan.head;
    this.titanJaw = titan.jaw;
    this.titanTail = titan.tail;
    this.titanLeftLeg = titan.leftLeg;
    this.titanRightLeg = titan.rightLeg;

    // Initially guards near the Throne of Bones serving Azrak
    this.titanGroup.position.set(6.5, 0, -38);
    this.scene.add(this.titanGroup);
  }

  private initRaptorPack() {
    const colors = [0x2e4a38, 0x3d352b, 0x482b40, 0x1e3a4b];
    for (let i = 0; i < 4; i++) {
      const raptor = ModelFactory.createRaptor(colors[i]);
      const angle = (i / 4) * Math.PI * 2;
      raptor.group.position.set(Math.cos(angle) * 5, 0, 18 + Math.sin(angle) * 5);
      this.scene.add(raptor.group);
      this.raptors.push(raptor);
    }
  }

  private initParticlePool() {
    const geo = new THREE.SphereGeometry(0.18, 5, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4422 });

    for (let i = 0; i < this.maxParticles; i++) {
      const mesh = new THREE.Mesh(geo, mat.clone());
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        colorType: 'red',
      });
    }
  }

  public spawnParticles(
    pos: THREE.Vector3,
    colorType: 'red' | 'violet' | 'gold' | 'smoke',
    count = 12,
    speed = 4
  ) {
    let spawned = 0;
    for (const p of this.particlePool) {
      if (p.life <= 0) {
        p.mesh.position.copy(pos);
        p.mesh.visible = true;
        p.life = 0.35 + Math.random() * 0.4;
        p.maxLife = p.life;
        p.colorType = colorType;

        const colorMap: Record<string, number> = {
          red: 0xef4444,
          violet: 0xa855f7,
          gold: 0xf59e0b,
          smoke: 0x334155,
        };
        (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorMap[colorType] || 0xffffff);

        p.vel.set(
          (Math.random() - 0.5) * speed,
          Math.random() * speed * 0.8 + 1,
          (Math.random() - 0.5) * speed
        );

        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private bindEvents() {
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      if (!this.keysHeld.has(key)) {
        this.justPressed.add(key);
      }
      this.keysHeld.add(key);

      // Handle pause toggle
      if (key === 'escape' || key === 'p') {
        if (this.state === 'playing') {
          this.pause();
        } else if (this.state === 'paused') {
          this.resume();
        }
      }

      // Handle mute
      if (key === 'm') {
        this.audio.toggleMute();
      }

      // Handle quest log toggle
      if (key === 'l') {
        this.onToggleQuestLog?.();
      }

      // Handle weapon hotkeys
      if (key === '1') this.switchWeapon('blade');
      if (key === '2') this.switchWeapon('titan_fire');
      if (key === '3') this.switchWeapon('titan_plasma');

      // Mount / Dismount
      if (key === 't') this.toggleMount();

      // Raptor pack attack command
      if (key === 'f') this.commandRaptors();

      // Space / Enter on Title Screen
      if ((key === 'enter' || key === ' ') && this.state === 'title') {
        this.start();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysHeld.delete(e.key.toLowerCase());
    });

    window.addEventListener('blur', () => {
      this.keysHeld.clear();
      this.justPressed.clear();
      this.isMouseDown = false;
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.keysHeld.clear();
        this.justPressed.clear();
      }
    });

    window.addEventListener('resize', () => {
      const width = this.container.clientWidth || window.innerWidth;
      const height = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(width, height);
    });

    this.container.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.isMouseDown = true;
        this.triggerPrimaryAttack();
      } else if (e.button === 2) {
        e.preventDefault();
        // Right click fires plasma or secondary
        this.triggerSecondaryAttack();
      }
    });

    this.container.addEventListener('contextmenu', (e) => e.preventDefault());

    this.container.addEventListener('mouseup', () => {
      this.isMouseDown = false;
    });

    this.container.addEventListener('mousemove', (e) => {
      const rect = this.container.getBoundingClientRect();
      this.mousePos.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mousePos.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    });
  }

  public start() {
    this.state = 'playing';
    document.body.dataset['state'] = 'playing';
    this.stats = { ...INITIAL_PLAYER_STATS };
    this.quests = INITIAL_QUESTS.map((q) => ({ ...q }));
    this.azrakDefeated = false;
    this.claimedThrone = false;

    // Azrak rises from the Throne of Bones!
    this.azrakRisen = true;
    this.azrakRiseTimer = 2.5;
    this.cameraTrauma = 0.65;
    this.audio.playAzrakRoar();
    this.spawnParticles(this.azrakGroup.position, 'violet', 40, 8);

    // Spawn Azrak's vanguard of Violet Skeletons and fiends!
    this.spawnEnemyWave(4, 'violet_skeleton');
    this.spawnEnemyWave(2, 'fiend');

    this.onStateChange?.(this.state);
    this.onStatsChange?.(this.stats);
    this.onQuestsChange?.(this.quests);
    this.onMessage?.('Azrak povstal z Trůnu kosti! "Vládnu všem z Trůnu kosti! Kostlivý titáne, fialové kostry, zničte tyto povstalce!"', 'critical');

    this.audio.playSwordSlash();
  }

  public pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    document.body.dataset['state'] = 'paused';
    this.onStateChange?.(this.state);
  }

  public resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    document.body.dataset['state'] = 'playing';
    this.keysHeld.clear();
    this.justPressed.clear();
    this.onStateChange?.(this.state);
  }

  public restart() {
    // Clear existing enemies
    for (const enemy of this.enemies) {
      this.scene.remove(enemy.mesh);
    }
    this.enemies = [];
    if (this.azrakEnemy) {
      this.scene.remove(this.azrakEnemy.mesh);
      this.azrakEnemy = null;
    }

    this.playerGroup.position.set(0, 0, 15);
    this.titanGroup.position.set(4, 0, 20);
    this.kaiGroup.position.set(-3, 0, 17);

    this.start();
  }

  public switchWeapon(weapon: PlayerWeapon) {
    if (weapon !== 'blade' && !this.stats.isMounted) {
      this.onMessage?.('Dračí dechy titána lze použít pouze v sedle Rudo-fialového titána!', 'info');
      return;
    }
    this.stats.activeWeapon = weapon;
    this.onStatsChange?.(this.stats);
    this.onMessage?.(
      weapon === 'blade'
        ? 'Aktivován meč: Černě temné a rudé ostří!'
        : weapon === 'titan_fire'
          ? 'Titán: Krevně rudý plamen připraven!'
          : 'Titán: Fialová plazma zkázy nabita!',
      'info'
    );
  }

  public toggleMount() {
    // Quest 1 must be completed or active to mount titan
    if (this.quests[0].status !== 'completed' && !this.stats.isMounted) {
      this.onMessage?.('Nejdříve musíš splnit Úkol 1 a prokázat svou sílu před Kostlivým Kaiem!', 'info');
      return;
    }

    this.stats.isMounted = !this.stats.isMounted;
    if (this.stats.isMounted) {
      this.stats.activeWeapon = 'titan_fire';
      this.audio.playDinoRoar();
      this.onMessage?.('Osedlal jsi Rudo-fialového titána! Žár plamene a plazmy je tvůj!', 'quest');
      this.spawnParticles(this.titanGroup.position, 'red', 20, 6);
    } else {
      this.stats.activeWeapon = 'blade';
      this.playerGroup.position.copy(this.titanGroup.position).add(new THREE.Vector3(2, 0, 0));
      this.playerGroup.visible = true;
      this.onMessage?.('Sesedl jsi z titána na zem s černě temným a rudým ostřím.', 'info');
    }
    this.onStatsChange?.(this.stats);
  }

  public commandRaptors() {
    this.audio.playDinoRoar();
    this.onMessage?.('POVEL PRO SMEČKU: Dravci útočí na nepřátelské linie!', 'info');

    // Make raptors charge the nearest enemy
    const target = this.getNearestEnemy(this.playerGroup.position);
    if (target) {
      for (const raptor of this.raptors) {
        _v1.subVectors(target.mesh.position, raptor.group.position).normalize();
        raptor.group.position.addScaledVector(_v1, 3.5);
      }
      this.applyDamageToEnemy(target, 45, true);
      this.spawnParticles(target.mesh.position, 'red', 16, 5);
    }
  }

  public triggerPrimaryAttack() {
    if (this.state !== 'playing' || this.attackCooldown > 0) return;

    this.attackCooldown = this.stats.isMounted ? 0.35 : 0.22;
    this.attackPhase = 1;

    if (this.stats.isMounted) {
      if (this.stats.activeWeapon === 'titan_fire') {
        this.fireTitanFlame();
      } else if (this.stats.activeWeapon === 'titan_plasma') {
        this.fireTitanPlasma();
      } else {
        this.performTitanStomp();
      }
    } else {
      this.performBladeSlash();
    }
  }

  public triggerSecondaryAttack() {
    if (this.state !== 'playing') return;
    if (this.stats.isMounted) {
      // Toggle between fire and plasma
      const nextWeapon = this.stats.activeWeapon === 'titan_fire' ? 'titan_plasma' : 'titan_fire';
      this.switchWeapon(nextWeapon);
      this.triggerPrimaryAttack();
    } else {
      // Blade spin / Kai synergy strike
      this.performKaiCoopStrike();
    }
  }

  private performBladeSlash() {
    this.audio.playSwordSlash();
    const hitRadius = 3.2;
    const hitAngle = Math.PI * 0.75;

    // Check hit in frontal arc
    const playerDir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.playerGroup.quaternion);

    let hitAny = false;
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      _v1.subVectors(enemy.mesh.position, this.playerGroup.position);
      const dist = _v1.length();
      if (dist <= hitRadius + enemy.radius) {
        const dot = _v1.normalize().dot(playerDir);
        if (dot > Math.cos(hitAngle / 2)) {
          const dmgResult = calculateAttackDamage(
            'blade',
            this.stats.combo,
            this.stats.kaiSynergy,
            false,
            Math.random()
          );
          this.applyDamageToEnemy(enemy, dmgResult.damage, dmgResult.isCrit);
          hitAny = true;
        }
      }
    }

    const { combo, timer } = updateCombo(this.stats.combo, this.stats.comboTimer, 0, hitAny);
    this.stats.combo = combo;
    this.stats.comboTimer = timer;
    this.onStatsChange?.(this.stats);
  }

  private performKaiCoopStrike() {
    if (this.stats.energy < 25) {
      this.onMessage?.('Nedostatek energie pro Kaiův společný útok!', 'info');
      return;
    }
    this.stats.energy -= 25;
    this.audio.playKaiStrike();
    this.onMessage?.('SPOLEČNÝ ÚDER S KAIEM: Čepel stínů a krvavý řez!', 'info');

    // Teleport Kai near player's forward view
    const forward = new THREE.Vector3(0, 0, 3).applyQuaternion(this.playerGroup.quaternion);
    this.kaiGroup.position.copy(this.playerGroup.position).add(forward);

    this.spawnParticles(this.kaiGroup.position, 'violet', 25, 7);
    this.cameraTrauma = Math.min(this.cameraTrauma + 0.35, 1.0);

    // Damage all enemies within 6 meters
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      const dist = enemy.mesh.position.distanceTo(this.kaiGroup.position);
      if (dist < 6.0) {
        this.applyDamageToEnemy(enemy, 90, true);
      }
    }
    this.onStatsChange?.(this.stats);
  }

  private fireTitanFlame() {
    if (this.stats.titanHeat >= this.stats.maxTitanHeat) {
      this.onMessage?.('Varování: Přehřátí titána! Nech ho chvíli vychladnout!', 'critical');
      return;
    }
    this.stats.titanHeat = Math.min(this.stats.maxTitanHeat, this.stats.titanHeat + 14);
    this.audio.playFireBreath();

    // Spawn massive fiery stream particles
    const titanDir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.titanGroup.quaternion);
    const snout = this.titanGroup.position.clone().add(new THREE.Vector3(0, 3.6, 2.8).applyQuaternion(this.titanGroup.quaternion));

    this.spawnParticles(snout, 'red', 24, 9);
    this.cameraTrauma = Math.min(this.cameraTrauma + 0.25, 0.8);

    // Damage enemies in cone
    let hitAny = false;
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      _v1.subVectors(enemy.mesh.position, this.titanGroup.position);
      const dist = _v1.length();
      if (dist < 14.0) {
        const dot = _v1.normalize().dot(titanDir);
        if (dot > 0.6) {
          const dmgResult = calculateAttackDamage('titan_fire', this.stats.combo, 50, true);
          this.applyDamageToEnemy(enemy, dmgResult.damage, dmgResult.isCrit);
          hitAny = true;
        }
      }
    }

    const { combo, timer } = updateCombo(this.stats.combo, this.stats.comboTimer, 0, hitAny);
    this.stats.combo = combo;
    this.stats.comboTimer = timer;
    this.onStatsChange?.(this.stats);
  }

  private fireTitanPlasma() {
    if (this.stats.titanHeat >= this.stats.maxTitanHeat) {
      this.onMessage?.('Varování: Přehřátí plazmového jádra titána!', 'critical');
      return;
    }
    this.stats.titanHeat = Math.min(this.stats.maxTitanHeat, this.stats.titanHeat + 25);
    this.audio.playPlasmaBeam();

    const snout = this.titanGroup.position.clone().add(new THREE.Vector3(0, 3.6, 2.8).applyQuaternion(this.titanGroup.quaternion));
    this.spawnParticles(snout, 'violet', 30, 12);
    this.cameraTrauma = Math.min(this.cameraTrauma + 0.45, 1.0);

    // Beam line check
    const titanDir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.titanGroup.quaternion);
    let hitAny = false;
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      _v1.subVectors(enemy.mesh.position, snout);
      const proj = _v1.dot(titanDir);
      if (proj > 0 && proj < 22) {
        _v2.copy(titanDir).multiplyScalar(proj);
        const distToLine = _v1.sub(_v2).length();
        if (distToLine < enemy.radius + 1.2) {
          const dmgResult = calculateAttackDamage('titan_plasma', this.stats.combo, 80, true);
          this.applyDamageToEnemy(enemy, dmgResult.damage, dmgResult.isCrit);
          hitAny = true;
        }
      }
    }

    const { combo, timer } = updateCombo(this.stats.combo, this.stats.comboTimer, 0, hitAny);
    this.stats.combo = combo;
    this.stats.comboTimer = timer;
    this.onStatsChange?.(this.stats);
  }

  private performTitanStomp() {
    this.audio.playTitanStep();
    this.cameraTrauma = Math.min(this.cameraTrauma + 0.4, 0.9);
    this.spawnParticles(this.titanGroup.position, 'smoke', 20, 6);

    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      const dist = enemy.mesh.position.distanceTo(this.titanGroup.position);
      if (dist < 7.5) {
        this.applyDamageToEnemy(enemy, 50, false);
      }
    }
  }

  private applyDamageToEnemy(enemy: ActiveEnemy, amount: number, isCrit: boolean) {
    enemy.hp -= amount;
    this.audio.playHit(isCrit);

    // Hit flash
    const targetMesh = enemy.mesh;
    this.spawnParticles(targetMesh.position, isCrit ? 'gold' : 'red', isCrit ? 16 : 8, 5);

    // Score gain
    this.stats.score += amount * 2;

    if (enemy.hp <= 0 && !enemy.isDead) {
      enemy.isDead = true;
      enemy.deathTimer = 0.5;
      this.stats.kills++;
      this.stats.score += 200;

      // Synergy boost
      this.stats.kaiSynergy = Math.min(100, this.stats.kaiSynergy + 8);

      if (enemy.type === 'azrak') {
        this.azrakDefeated = true;
        this.onMessage?.('AZRAK PADL! Pekelný tyran je poražen!', 'critical');
        this.spawnParticles(enemy.mesh.position, 'gold', 50, 10);
        this.audio.playAscensionFanfare();
      }

      this.checkQuestProgression();
    }
    this.onStatsChange?.(this.stats);
  }

  private checkQuestProgression() {
    const { updatedQuests, newlyUnlocked, allCompleted } = evaluateQuests(
      this.quests,
      this.stats,
      this.azrakEnemy ? this.azrakEnemy.hp : 0,
      this.azrakDefeated,
      this.claimedThrone
    );

    this.quests = updatedQuests;
    this.onQuestsChange?.(this.quests);

    if (newlyUnlocked) {
      this.audio.playQuestComplete();
      if (newlyUnlocked === 'quest2') {
        // Skeletal Bleeding T-Rex is freed from Azrak's bone curse!
        this.titanGroup.position.set(this.playerGroup.position.x + 4, 0, this.playerGroup.position.z + 3);
        this.spawnParticles(this.titanGroup.position, 'violet', 35, 8);
        this.audio.playDinoRoar();
        this.onMessage?.('KLETBA ZLOMENA! Fialovo-rudokrvácený kostlivý T-Rex se vytrhl z Azrakovy moci a slouží nyní tobě a Kaiovi! Nasedni stiskem [T]!', 'quest');
      } else if (newlyUnlocked === 'quest3') {
        this.onMessage?.('ÚKOL 2 DOKONČEN! Tyran Azrak sestupuje z Trůnu kosti a tasí Pekelnou halapartnu!', 'quest');
        this.spawnAzrakBoss();
      } else if (newlyUnlocked === 'quest4') {
        this.onMessage?.('ÚKOL 3 DOKONČEN! Azrak padl! Vystoupej na Trůn kosti a převezmi Korunu věčnosti!', 'quest');
      }
    }

    if (allCompleted && !this.claimedThrone) {
      this.claimedThrone = true;
      this.state = 'victory';
      document.body.dataset['state'] = 'gameover';

      // Player sits upon the Throne of Bones as the Infinite King!
      this.playerGroup.position.copy(this.throneSeatPos);
      this.playerGroup.rotation.y = 0;
      this.playerGroup.visible = true;

      // The Skeletal T-Rex and Kai bow beside the Throne of Bones
      this.titanGroup.position.set(6.5, 0, -38);
      this.titanGroup.rotation.y = -0.4;
      this.kaiGroup.position.set(-4.5, 0, -39);
      this.kaiGroup.rotation.y = 0.4;

      this.audio.playAscensionFanfare();
      this.onStateChange?.(this.state);
      this.onMessage?.('USEDLS NA TRŮN KOSTI! Stal jsi se Nekonečným králem vládnoucím všem dimenzím!', 'critical');
    }
  }

  private spawnEnemyWave(count: number, type: 'fiend' | 'gargoyle' | 'brute' | 'violet_skeleton') {
    for (let i = 0; i < count; i++) {
      let mesh: THREE.Group;
      let hp = 70;
      let radius = 1.0;
      let speed = 4.0;

      if (type === 'violet_skeleton') {
        mesh = ModelFactory.createVioletSkeleton();
        hp = 85;
        speed = 4.6;
      } else if (type === 'fiend') {
        mesh = ModelFactory.createNetherFiend();
        hp = 80;
        speed = 4.8;
      } else if (type === 'gargoyle') {
        mesh = ModelFactory.createGargoyle();
        hp = 60;
        speed = 5.2;
      } else {
        mesh = ModelFactory.createNetherFiend();
        hp = 140;
        radius = 1.6;
        speed = 3.0;
      }

      // Spawn at distance
      const angle = Math.random() * Math.PI * 2;
      const dist = 24 + Math.random() * 15;
      mesh.position.set(
        this.playerGroup.position.x + Math.cos(angle) * dist,
        0,
        this.playerGroup.position.z + Math.sin(angle) * dist
      );

      this.scene.add(mesh);
      this.enemies.push({
        id: this.nextEnemyId++,
        type,
        mesh,
        hp,
        maxHp: hp,
        speed,
        radius,
        telegraphTimer: 0,
        attackCooldown: 1.5 + Math.random(),
        isTelegraphing: false,
        isDead: false,
        deathTimer: 0,
      });
    }
  }

  private spawnAzrakBoss() {
    if (!this.azrakEnemy) return;

    // Azrak descends from the Throne of Bones down into the battle arena!
    this.azrakGroup.position.set(0, 0, -18);
    this.azrakEnemy.hp = this.azrakEnemy.maxHp;
    this.enemies.push(this.azrakEnemy);

    // Spawn guardian violet skeletons
    this.spawnEnemyWave(3, 'violet_skeleton');

    this.spawnParticles(this.azrakGroup.position, 'red', 40, 8);
    this.audio.playAzrakRoar();
    this.cameraTrauma = 0.85;
  }

  private getNearestEnemy(pos: THREE.Vector3): ActiveEnemy | null {
    let nearest: ActiveEnemy | null = null;
    let minDist = Infinity;
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      const d = enemy.mesh.position.distanceTo(pos);
      if (d < minDist) {
        minDist = d;
        nearest = enemy;
      }
    }
    return nearest;
  }

  /**
   * Main 60 FPS Animation & Simulation Tick
   */
  private tick = () => {
    const rawDt = this.clock.getDelta();
    // Skill clamp rule: Math.min(rawDt, 0.05)
    const dt = Math.min(rawDt, 0.05);

    if (this.state === 'playing') {
      this.updateSimulation(dt);
    } else if (this.state === 'title') {
      this.updateTitleCinematic(dt);
    }

    // Render pass
    this.renderer.render(this.scene, this.camera);

    // Continuous loop pacing
    if (this.isSoftwareGl) {
      // In software WebGL, use rAF or controlled pacing
      this.animFrameId = requestAnimationFrame(this.tick);
    } else {
      this.animFrameId = requestAnimationFrame(this.tick);
    }
  };

  private updateTitleCinematic(dt: number) {
    this.titleOrbitAngle += dt * 0.22;
    // Orbit sweeping past the Throne of Bones and the arena
    const camX = Math.sin(this.titleOrbitAngle) * 26;
    const camZ = -20 + Math.cos(this.titleOrbitAngle) * 24;
    const camY = 9 + Math.sin(this.titleOrbitAngle * 0.5) * 3;

    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(0, 3, -36);

    // Subtle breathing on Azrak, Crown, and Titan
    this.crownGroup.rotation.y += dt * 0.8;
    this.titanHead.rotation.x = Math.sin(this.titleOrbitAngle * 2) * 0.12;
    this.azrakWingL.rotation.y = 0.35 + Math.sin(this.titleOrbitAngle * 1.5) * 0.1;
    this.azrakWingR.rotation.y = -0.35 - Math.sin(this.titleOrbitAngle * 1.5) * 0.1;
  }

  private updateSimulation(dt: number) {
    // 1. Simulation hitstop check
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Azrak rise animation from the Throne of Bones
    if (this.azrakRiseTimer > 0) {
      this.azrakRiseTimer -= dt;
      this.azrakWingL.rotation.y = THREE.MathUtils.damp(this.azrakWingL.rotation.y, 0.85, 5, dt);
      this.azrakWingR.rotation.y = THREE.MathUtils.damp(this.azrakWingR.rotation.y, -0.85, 5, dt);
      this.azrakHalberd.rotation.x = THREE.MathUtils.damp(this.azrakHalberd.rotation.x, -0.45, 5, dt);
    }

    // 2. Cooldowns & Dissipation
    if (this.attackCooldown > 0) {
      this.attackCooldown -= dt;
    }
    this.stats.titanHeat = coolTitanHeat(this.stats.titanHeat, dt, this.isMouseDown && this.stats.isMounted);

    // Passive energy recharge
    this.stats.energy = Math.min(this.stats.maxEnergy, this.stats.energy + dt * 15);

    // Combo timer decay
    if (this.stats.comboTimer > 0) {
      const { combo, timer } = updateCombo(this.stats.combo, this.stats.comboTimer, dt, false);
      this.stats.combo = combo;
      this.stats.comboTimer = timer;
    }

    // 3. Movement input & character update
    this.handleMovement(dt);

    // 4. Update Companions (Kai & Raptors)
    this.updateCompanions(dt);

    // 5. Update Enemies & Azrak AI
    this.updateEnemies(dt);

    // 6. Check Throne Interaction (Quest 4)
    this.checkThroneInteraction();

    // 7. Update Particles
    this.updateParticles(dt);

    // 8. Dynamic Camera Follow with Screen Shake
    this.updateCamera(dt);

    // Clear single-frame edge triggers
    this.justPressed.clear();
  }

  private handleMovement(dt: number) {
    let moveX = 0;
    let moveZ = 0;

    if (this.keysHeld.has('w') || this.keysHeld.has('arrowup')) moveZ -= 1;
    if (this.keysHeld.has('s') || this.keysHeld.has('arrowdown')) moveZ += 1;
    if (this.keysHeld.has('a') || this.keysHeld.has('arrowleft')) moveX -= 1;
    if (this.keysHeld.has('d') || this.keysHeld.has('arrowright')) moveX += 1;

    const isMoving = moveX !== 0 || moveZ !== 0;
    const isSprint = this.keysHeld.has('shift');

    let baseSpeed = 7.0;
    if (this.stats.isMounted) {
      baseSpeed = 10.5; // Titan is much faster
    }
    if (isSprint) baseSpeed *= 1.35;

    const activeActor = this.stats.isMounted ? this.titanGroup : this.playerGroup;

    if (isMoving) {
      _v1.set(moveX, 0, moveZ).normalize();
      activeActor.position.addScaledVector(_v1, baseSpeed * dt);

      // Boundaries clamp within arena
      activeActor.position.x = Math.max(-50, Math.min(50, activeActor.position.x));
      activeActor.position.z = Math.max(-60, Math.min(60, activeActor.position.z));

      // Rotate towards movement direction
      const targetAngle = Math.atan2(_v1.x, _v1.z);
      activeActor.rotation.y = THREE.MathUtils.damp(activeActor.rotation.y, targetAngle, 12, dt);

      this.stepCycle += dt * baseSpeed * 1.5;

      // Leg walk animation
      if (this.stats.isMounted) {
        this.titanLeftLeg.rotation.x = Math.sin(this.stepCycle) * 0.45;
        this.titanRightLeg.rotation.x = -Math.sin(this.stepCycle) * 0.45;
        this.titanTail.rotation.y = Math.sin(this.stepCycle * 0.5) * 0.25;

        // Sound of heavy titan steps
        if (Math.sin(this.stepCycle) > 0.95) {
          this.audio.playTitanStep();
        }
      } else {
        this.playerLeftLeg.rotation.x = Math.sin(this.stepCycle) * 0.6;
        this.playerRightLeg.rotation.x = -Math.sin(this.stepCycle) * 0.6;
      }
    }

    // If mounted, sync player on titan's saddle
    if (this.stats.isMounted) {
      this.playerGroup.position.copy(this.titanGroup.position);
      this.playerGroup.position.y += 3.7;
      this.playerGroup.rotation.y = this.titanGroup.rotation.y;
      this.playerGroup.visible = true;

      // Kai also rides behind on the titan
      this.kaiGroup.position.copy(this.titanGroup.position);
      this.kaiGroup.position.y += 3.7;
      this.kaiGroup.position.add(new THREE.Vector3(0, 0, -0.6).applyQuaternion(this.titanGroup.quaternion));
      this.kaiGroup.rotation.y = this.titanGroup.rotation.y;
    }
  }

  private updateCompanions(dt: number) {
    if (!this.stats.isMounted) {
      // Kai follows player closely
      const targetKaiPos = this.playerGroup.position.clone().add(new THREE.Vector3(-2.4, 0, 1.2));
      _v1.subVectors(targetKaiPos, this.kaiGroup.position);
      if (_v1.length() > 0.4) {
        this.kaiGroup.position.addScaledVector(_v1.normalize(), 6.5 * dt);
        this.kaiGroup.rotation.y = THREE.MathUtils.damp(
          this.kaiGroup.rotation.y,
          Math.atan2(_v1.x, _v1.z),
          10,
          dt
        );
      }

      // Titan roams near player if dismounted
      const targetTitanPos = this.playerGroup.position.clone().add(new THREE.Vector3(4.0, 0, 3.0));
      _v2.subVectors(targetTitanPos, this.titanGroup.position);
      if (_v2.length() > 0.5) {
        this.titanGroup.position.addScaledVector(_v2.normalize(), 5.0 * dt);
      }
    }

    // Raptors pack formations
    for (let i = 0; i < this.raptors.length; i++) {
      const raptor = this.raptors[i];
      const angle = (i / this.raptors.length) * Math.PI * 2 + this.clock.getElapsedTime() * 0.8;
      const centerPos = this.stats.isMounted ? this.titanGroup.position : this.playerGroup.position;
      const targetPos = centerPos.clone().add(new THREE.Vector3(Math.cos(angle) * 5.0, 0, Math.sin(angle) * 5.0));

      _v3.subVectors(targetPos, raptor.group.position);
      raptor.group.position.addScaledVector(_v3.normalize(), 6.0 * dt);
      raptor.group.rotation.y = THREE.MathUtils.damp(
        raptor.group.rotation.y,
        Math.atan2(_v3.x, _v3.z),
        8,
        dt
      );
      raptor.tail.rotation.y = Math.sin(this.clock.getElapsedTime() * 6 + i) * 0.2;
    }
  }

  private updateEnemies(dt: number) {
    const playerTargetPos = this.stats.isMounted ? this.titanGroup.position : this.playerGroup.position;

    // Respawn regular minions if count is low and Azrak hasn't spawned yet
    const livingCount = this.enemies.filter((e) => !e.isDead && e.type !== 'azrak').length;
    if (livingCount < 3 && !this.azrakDefeated) {
      this.spawnEnemyWave(3, Math.random() > 0.5 ? 'fiend' : 'gargoyle');
    }

    for (const enemy of this.enemies) {
      if (enemy.isDead) {
        enemy.deathTimer -= dt;
        enemy.mesh.position.y -= dt * 2;
        if (enemy.deathTimer <= 0) {
          this.scene.remove(enemy.mesh);
        }
        continue;
      }

      _v1.subVectors(playerTargetPos, enemy.mesh.position);
      const dist = _v1.length();

      // Look at player
      enemy.mesh.rotation.y = Math.atan2(_v1.x, _v1.z);

      if (enemy.type === 'azrak') {
        // Azrak Boss behavior
        this.updateAzrakBoss(enemy, dist, dt);
      } else {
        // Minion behavior
        if (dist > enemy.radius + 1.5) {
          enemy.mesh.position.addScaledVector(_v1.normalize(), enemy.speed * dt);
        } else {
          // Attack player
          enemy.attackCooldown -= dt;
          if (enemy.attackCooldown <= 0) {
            enemy.attackCooldown = 1.8;
            this.damagePlayer(15);
            this.audio.playHit(false);
          }
        }
      }
    }
  }

  private updateAzrakBoss(azrak: ActiveEnemy, distToPlayer: number, dt: number) {
    // Wing flapping
    const wingFlap = Math.sin(this.clock.getElapsedTime() * 4) * 0.25;
    this.azrakWingL.rotation.y = 0.4 + wingFlap;
    this.azrakWingR.rotation.y = -0.4 - wingFlap;

    // Movement
    if (distToPlayer > 4.5) {
      _v1.subVectors(
        this.stats.isMounted ? this.titanGroup.position : this.playerGroup.position,
        azrak.mesh.position
      ).normalize();
      azrak.mesh.position.addScaledVector(_v1, azrak.speed * dt);
    }

    azrak.attackCooldown -= dt;
    if (azrak.attackCooldown <= 0) {
      azrak.attackCooldown = 3.2;
      // Azrak Halberd Swing & Nether Shockwave
      this.audio.playDinoRoar();
      this.cameraTrauma = 0.7;
      this.spawnParticles(azrak.mesh.position, 'red', 30, 8);

      if (distToPlayer < 9.0) {
        this.damagePlayer(25);
        this.onMessage?.('Azrak zasadil ničivý úder pekelnou halapartnou!', 'critical');
      }
    }
  }

  private damagePlayer(amount: number) {
    if (this.stats.isMounted) {
      // Titan absorbs 50% damage
      amount = Math.round(amount * 0.5);
    }
    this.stats.hp = Math.max(0, this.stats.hp - amount);
    this.cameraTrauma = Math.min(this.cameraTrauma + 0.45, 1.0);
    this.spawnParticles(this.playerGroup.position, 'red', 10, 4);

    if (this.stats.hp <= 0) {
      this.state = 'gameover';
      document.body.dataset['state'] = 'gameover';
      this.audio.playDefeatSting();
      this.onStateChange?.(this.state);
      this.onMessage?.('Byl jsi poražen Azrakovými silami! Zkus to znovu!', 'critical');
    }
    this.onStatsChange?.(this.stats);
  }

  private checkThroneInteraction() {
    if (this.quests[2].status === 'completed' && !this.claimedThrone) {
      // Floating crown rotation and bob
      this.crownGroup.rotation.y += 0.03;
      this.crownGroup.position.y = 3.4 + Math.sin(this.clock.getElapsedTime() * 3) * 0.15;

      const playerPos = this.stats.isMounted ? this.titanGroup.position : this.playerGroup.position;
      const distToThrone = playerPos.distanceTo(this.throneZone);

      if (distToThrone < 4.0) {
        this.checkQuestProgression();
      }
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particlePool) {
      if (p.life > 0) {
        p.life -= dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.y -= 9.8 * dt * 0.5; // Gravity
        const scale = (p.life / p.maxLife) * 1.2;
        p.mesh.scale.set(scale, scale, scale);

        if (p.life <= 0) {
          p.mesh.visible = false;
        }
      }
    }
  }

  private updateCamera(dt: number) {
    const target = this.stats.isMounted ? this.titanGroup : this.playerGroup;

    // Follow offset: behind and above
    const offset = this.stats.isMounted ? new THREE.Vector3(0, 11, 16) : new THREE.Vector3(0, 7.5, 12);
    offset.applyQuaternion(target.quaternion);

    const desiredCamPos = target.position.clone().add(offset);

    // Apply Screenshake trauma (trauma^2)
    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.4);
      const shakeMag = this.cameraTrauma * this.cameraTrauma * 1.5;
      desiredCamPos.x += (Math.random() - 0.5) * shakeMag;
      desiredCamPos.y += (Math.random() - 0.5) * shakeMag;
      desiredCamPos.z += (Math.random() - 0.5) * shakeMag;
    }

    // Exponential damping
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamPos.x, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredCamPos.y, 8, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamPos.z, 8, dt);

    const lookTarget = target.position.clone().add(new THREE.Vector3(0, this.stats.isMounted ? 3.5 : 1.2, 0));
    this.camera.lookAt(lookTarget);
  }

  public dispose() {
    cancelAnimationFrame(this.animFrameId);
    this.renderer.dispose();
  }
}
