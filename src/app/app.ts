import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameEngine2D } from './game/engine-2d';
import { clampPlayerCount, getControlLabel, INITIAL_PLAYER_STATS, INITIAL_QUESTS } from './game/rules';
import {
  BossHudSnapshot,
  GamepadSlotStatus,
  GameState,
  HeroHudSnapshot,
  PlayerCount,
  PlayerStats,
  PlayerWeapon,
  Quest,
} from './game/types';

@Component({
  selector: 'app-root',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit, AfterViewInit, OnDestroy {
  public canvasContainer = viewChild<ElementRef<HTMLDivElement>>('canvasContainer');
  private engine: GameEngine2D | null = null;

  public readonly playerCountOptions: readonly PlayerCount[] = [1, 2, 3, 4];

  public gameState = signal<GameState>('title');
  public selectedPlayerCount = signal<PlayerCount>(4);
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

  public bossHpPercent = computed(() => {
    const b = this.boss();
    return Math.max(0, Math.min(100, Math.round((b.hp / Math.max(1, b.maxHp)) * 100)));
  });

  public heroHpPercent(hero: HeroHudSnapshot): number {
    return Math.max(0, Math.min(100, Math.round((hero.hp / Math.max(1, hero.maxHp)) * 100)));
  }

  public controlBadge(hero: HeroHudSnapshot): string {
    return getControlLabel(hero.inputSource, hero.gamepadIndex);
  }

  private messageTimeout: number | null = null;
  private shouldAutostart = false;

  ngOnInit() {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const rawPlayers = Number(urlParams.get('players'));
      if (Number.isFinite(rawPlayers) && rawPlayers >= 1) {
        this.selectedPlayerCount.set(clampPlayerCount(rawPlayers));
      }
      if (urlParams.get('autostart') === '1') {
        this.shouldAutostart = true;
      }
    }
  }

  ngAfterViewInit() {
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
      onTitanFreedChange: (freed) => this.titanFreed.set(freed),
      onMessage: (text, type) => this.showMessage(text, type),
      onToggleQuestLog: () => this.toggleQuestLog(),
    };
    this.engine.setPlayerCount(this.selectedPlayerCount());

    if (this.shouldAutostart) {
      this.shouldAutostart = false;
      this.engine.start(this.selectedPlayerCount());
    }
  }

  ngOnDestroy() {
    if (this.engine) {
      this.engine.dispose();
      this.engine = null;
    }
    if (this.messageTimeout) {
      window.clearTimeout(this.messageTimeout);
    }
  }

  public setPlayerCount(count: PlayerCount) {
    this.selectedPlayerCount.set(count);
    this.engine?.setPlayerCount(count);
  }

  public startGame() {
    if (!this.engine) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.engine.start(this.selectedPlayerCount());
  }

  public restartGame() {
    if (!this.engine) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.engine.restart(this.selectedPlayerCount());
  }

  public returnToTitle() {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.engine?.returnToTitle();
  }

  public pauseGame() {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.engine?.pause();
  }

  public resumeGame() {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.engine?.resume();
  }

  public toggleMute() {
    if (this.engine) {
      this.isMuted.set(this.engine.audio.toggleMute());
    }
  }

  public toggleMount() {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.engine?.toggleMount(0);
  }

  public selectWeapon(weapon: PlayerWeapon) {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.engine?.switchWeapon(weapon);
  }

  public commandRaptors() {
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.engine?.commandRaptors();
  }

  public toggleQuestLog() {
    this.showQuestLog.update((v) => !v);
  }

  public showMessage(text: string, type: 'info' | 'quest' | 'critical' = 'info') {
    this.activeMessage.set({ text, type });
    if (this.messageTimeout) {
      window.clearTimeout(this.messageTimeout);
    }
    this.messageTimeout = window.setTimeout(() => {
      this.activeMessage.set(null);
    }, 4500);
  }
}
