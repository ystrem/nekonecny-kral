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
import { GameEngine } from './game/engine';
import { INITIAL_PLAYER_STATS, INITIAL_QUESTS } from './game/rules';
import { GameState, PlayerStats, PlayerWeapon, Quest } from './game/types';

@Component({
  selector: 'app-root',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit, AfterViewInit, OnDestroy {
  // View child for the WebGL Canvas container
  public canvasContainer = viewChild<ElementRef<HTMLDivElement>>('canvasContainer');

  // Game Engine instance
  private engine: GameEngine | null = null;

  // Reactive UI Signals
  public gameState = signal<GameState>('title');
  public playerStats = signal<PlayerStats>({ ...INITIAL_PLAYER_STATS });
  public quests = signal<Quest[]>(INITIAL_QUESTS.map((q) => ({ ...q })));
  public activeMessage = signal<{ text: string; type: string } | null>(null);
  public isMuted = signal<boolean>(false);
  public showQuestLog = signal<boolean>(false);

  // Derived state
  public activeQuest = computed(() => {
    return this.quests().find((q) => q.status === 'active') || this.quests()[this.quests().length - 1];
  });

  public hpPercent = computed(() => {
    const s = this.playerStats();
    return Math.max(0, Math.min(100, Math.round((s.hp / s.maxHp) * 100)));
  });

  public energyPercent = computed(() => {
    const s = this.playerStats();
    return Math.max(0, Math.min(100, Math.round((s.energy / s.maxEnergy) * 100)));
  });

  public titanHeatPercent = computed(() => {
    const s = this.playerStats();
    return Math.max(0, Math.min(100, Math.round((s.titanHeat / s.maxTitanHeat) * 100)));
  });

  private messageTimeout: number | null = null;

  ngOnInit() {
    // Check for autostart=1 query param (Ultra Mode requirement)
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('autostart') === '1') {
        setTimeout(() => this.startGame(), 100);
      }
    }
  }

  ngAfterViewInit() {
    const container = this.canvasContainer()?.nativeElement;
    if (!container) return;

    this.engine = new GameEngine(container);

    // Sync callbacks
    this.engine.onStateChange = (state) => this.gameState.set(state);
    this.engine.onStatsChange = (stats) => this.playerStats.set({ ...stats });
    this.engine.onQuestsChange = (quests) => this.quests.set([...quests]);
    this.engine.onMessage = (text, type) => this.showMessage(text, type);
    this.engine.onToggleQuestLog = () => this.toggleQuestLog();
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

  public startGame() {
    if (!this.engine) return;
    this.engine.start();
  }

  public pauseGame() {
    this.engine?.pause();
  }

  public resumeGame() {
    this.engine?.resume();
  }

  public restartGame() {
    this.engine?.restart();
  }

  public toggleMute() {
    if (this.engine) {
      const muted = this.engine.audio.toggleMute();
      this.isMuted.set(muted);
    }
  }

  public toggleMount() {
    this.engine?.toggleMount();
  }

  public selectWeapon(weapon: PlayerWeapon) {
    this.engine?.switchWeapon(weapon);
  }

  public commandRaptors() {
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
