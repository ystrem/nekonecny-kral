import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameEngine2D } from './game/engine-2d';
import {
  CHAPTER_LIST,
  clampPlayerCount,
  getControlLabel,
  INITIAL_PLAYER_STATS,
  INITIAL_QUESTS,
  normalizeChapterId,
} from './game/rules';
import {
  BossHudSnapshot,
  ChapterHudSnapshot,
  ChapterId,
  GamepadSlotStatus,
  GameState,
  HeroHudSnapshot,
  PlayerCount,
  PlayerStats,
  PlayerWeapon,
  Quest,
  RealmMapNode,
} from './game/types';
import { WorldMap } from './game/world-map';

@Component({
  selector: 'app-root',
  imports: [MatIconModule, WorldMap],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit, AfterViewInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  public canvasContainer = viewChild<ElementRef<HTMLDivElement>>('canvasContainer');
  private engine: GameEngine2D | null = null;

  public readonly playerCountOptions: readonly PlayerCount[] = [1, 2, 3, 4];
  public readonly chapterOptions = CHAPTER_LIST;

  public gameState = signal<GameState>('title');
  public selectedPlayerCount = signal<PlayerCount>(4);
  public selectedChapter = signal<ChapterId>('throne');
  public activeMapNodeId = signal<string>('throne');
  public playerStats = signal<PlayerStats>({ ...INITIAL_PLAYER_STATS });
  public quests = signal<Quest[]>(INITIAL_QUESTS.map((q) => ({ ...q })));
  public heroes = signal<HeroHudSnapshot[]>([]);
  public gamepads = signal<GamepadSlotStatus[]>([0, 1, 2, 3].map((index) => ({
    index,
    connected: false,
    id: '',
    shortName: `Gamepad ${index + 1}`,
  })));
  public boss = signal<BossHudSnapshot>({
    name: 'AZRAK – Pán Trůnu kosti',
    hp: 1100,
    maxHp: 1100,
    active: false,
    seated: true,
  });
  public chapterHud = signal<ChapterHudSnapshot>({
    id: 'throne',
    title: 'I. Trůn kosti',
    zoneName: 'Azrak & 2 T-Rexové',
    progress: 0,
    maxProgress: 1,
    gateOpen: false,
  });
  public titanFreed = signal<boolean>(false);
  public activeMessage = signal<{ text: string; type: string } | null>(null);
  public isMuted = signal<boolean>(false);
  public showQuestLog = signal<boolean>(false);

  public activeQuest = computed(() => {
    return this.quests().find((q) => q.status === 'active') || this.quests()[this.quests().length - 1];
  });

  public connectedGamepadCount = computed(() => {
    return this.gamepads().filter((g) => g.connected).length;
  });

  public energyPercent = computed(() => {
    const s = this.playerStats();
    return Math.max(0, Math.min(100, Math.round((s.energy / s.maxEnergy) * 100)));
  });

  public titanHeatPercent = computed(() => {
    const s = this.playerStats();
    return Math.max(0, Math.min(100, Math.round((s.titanHeat / s.maxTitanHeat) * 100)));
  });

  public novaPercent = computed(() => {
    const s = this.playerStats();
    return Math.max(0, Math.min(100, Math.round((s.novaCharge / Math.max(1, s.novaMaxCharge)) * 100)));
  });

  public novaReady = computed(() => {
    const s = this.playerStats();
    return s.novaMaxCharge > 0 && s.novaCharge >= s.novaMaxCharge;
  });

  public bossHpPercent = computed(() => {
    const b = this.boss();
    return Math.max(0, Math.min(100, Math.round((b.hp / Math.max(1, b.maxHp)) * 100)));
  });

  public overworldProgressPercent = computed(() => {
    const c = this.chapterHud();
    if (c.id !== 'overworld') return 0;
    return Math.max(0, Math.min(100, c.progress));
  });

  public heroHpPercent(hero: HeroHudSnapshot): number {
    return Math.max(0, Math.min(100, Math.round((hero.hp / Math.max(1, hero.maxHp)) * 100)));
  }

  public controlBadge(hero: HeroHudSnapshot): string {
    return getControlLabel(hero.inputSource, hero.gamepadIndex);
  }

  private messageTimeout: number | null = null;
  private shouldAutostart = false;
  private shouldOpenMap = false;

  ngOnInit() {
    if (this.isBrowser) {
      const urlParams = new URLSearchParams(window.location.search);
      const rawPlayers = Number(urlParams.get('players'));
      if (Number.isFinite(rawPlayers) && rawPlayers >= 1) {
        this.selectedPlayerCount.set(clampPlayerCount(rawPlayers));
      }
      const rawChapter = urlParams.get('chapter');
      if (rawChapter) {
        this.selectedChapter.set(normalizeChapterId(rawChapter));
      }
      if (urlParams.get('autostart') === '1') {
        this.shouldAutostart = true;
      }
      if (urlParams.get('map') === '1') {
        this.shouldOpenMap = true;
      }
    }
  }

  ngAfterViewInit() {
    if (!this.isBrowser) return;

    const container = this.canvasContainer()?.nativeElement;
    if (!container) return;

    this.engine = new GameEngine2D(container);
    this.engine.callbacks = {
      onStateChange: (state) => this.gameState.set(state),
      onStatsChange: (stats) => this.playerStats.set({ ...stats }),
      onQuestsChange: (quests) => this.quests.set([...quests]),
      onHeroesChange: (heroes) => this.heroes.set(heroes),
      onGamepadsChange: (slots) => this.gamepads.set(slots),
      onBossChange: (boss) => this.boss.set(boss),
      onChapterChange: (chapter) => this.chapterHud.set(chapter),
      onTitanFreedChange: (freed) => this.titanFreed.set(freed),
      onMessage: (text, type) => this.showMessage(text, type),
      onToggleQuestLog: () => this.toggleQuestLog(),
    };
    this.engine.setPlayerCount(this.selectedPlayerCount());
    this.engine.setStartChapter(this.selectedChapter());

    if (this.shouldAutostart) {
      this.shouldAutostart = false;
      this.engine.start(this.selectedPlayerCount(), this.selectedChapter());
    } else if (this.shouldOpenMap) {
      this.shouldOpenMap = false;
      this.engine.openMap();
    }
  }

  ngOnDestroy() {
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
    if (this.messageTimeout && this.isBrowser) {
      window.clearTimeout(this.messageTimeout);
    }
  }

  private blurActiveElement() {
    if (this.isBrowser && typeof document !== 'undefined') {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
  }

  public setPlayerCount(count: PlayerCount) {
    this.selectedPlayerCount.set(count);
    this.engine?.setPlayerCount(count);
  }

  public setChapter(chapter: ChapterId) {
    this.selectedChapter.set(chapter);
    this.engine?.setStartChapter(chapter);
  }

  public startGame() {
    if (!this.engine) return;
    this.blurActiveElement();
    this.engine.start(this.selectedPlayerCount(), this.selectedChapter());
  }

  public restartGame(chapter?: ChapterId) {
    if (!this.engine) return;
    const target = chapter ?? this.selectedChapter();
    this.selectedChapter.set(target);
    this.blurActiveElement();
    this.engine.restart(this.selectedPlayerCount(), target);
  }

  public openMap() {
    if (!this.engine) return;
    this.blurActiveElement();
    this.engine.openMap();
  }

  public closeMap() {
    this.blurActiveElement();
    this.engine?.closeMap();
  }

  public launchFromMap(node: RealmMapNode) {
    if (!this.engine) return;
    this.selectedChapter.set(node.chapter);
    this.activeMapNodeId.set(node.id);
    this.blurActiveElement();
    this.engine.start(this.selectedPlayerCount(), node.chapter, {
      castleRoomIndex: node.castleRoomIndex,
      overworldStartRatio: node.overworldStartRatio,
    });
  }

  public returnToTitle() {
    this.blurActiveElement();
    this.engine?.returnToTitle();
  }

  public pauseGame() {
    this.blurActiveElement();
    this.engine?.pause();
  }

  public resumeGame() {
    this.blurActiveElement();
    this.engine?.resume();
  }

  public toggleMute() {
    if (this.engine) {
      this.isMuted.set(this.engine.audio.toggleMute());
    }
  }

  public toggleMount() {
    this.blurActiveElement();
    this.engine?.toggleMount(0);
  }

  public selectWeapon(weapon: PlayerWeapon) {
    this.blurActiveElement();
    this.engine?.switchWeapon(weapon);
  }

  public commandRaptors() {
    this.blurActiveElement();
    this.engine?.commandRaptors();
  }

  public triggerNova() {
    this.blurActiveElement();
    this.engine?.triggerNovaBlast(0);
  }

  public toggleQuestLog() {
    this.showQuestLog.update((v) => !v);
  }

  public showMessage(text: string, type: 'info' | 'quest' | 'critical' = 'info') {
    this.activeMessage.set({ text, type });
    if (!this.isBrowser) return;
    if (this.messageTimeout) {
      window.clearTimeout(this.messageTimeout);
    }
    this.messageTimeout = window.setTimeout(() => {
      this.activeMessage.set(null);
    }, 4500);
  }
}
