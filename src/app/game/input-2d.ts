import { applyGamepadDeadzone, normalizeMoveVector } from './rules';
import { GamepadSlotStatus } from './types';

export interface PlayerInputFrame {
  moveX: number;
  moveY: number;
  sprint: boolean;
  attackJustPressed: boolean;
  attackHeld: boolean;
  specialJustPressed: boolean;
  dashJustPressed: boolean;
  mountJustPressed: boolean;
  raptorsJustPressed: boolean;
  novaJustPressed: boolean;
  weaponCycleJustPressed: boolean;
  pauseJustPressed: boolean;
  confirmJustPressed: boolean;
  hasManualInput: boolean;
  gamepadIndex: number | null;
}

const EMPTY_INPUT = (): PlayerInputFrame => ({
  moveX: 0,
  moveY: 0,
  sprint: false,
  attackJustPressed: false,
  attackHeld: false,
  specialJustPressed: false,
  dashJustPressed: false,
  mountJustPressed: false,
  raptorsJustPressed: false,
  novaJustPressed: false,
  weaponCycleJustPressed: false,
  pauseJustPressed: false,
  confirmJustPressed: false,
  hasManualInput: false,
  gamepadIndex: null,
});

function shortGamepadName(id: string): string {
  if (!id) return 'Gamepad';
  const cleaned = id.replaceAll(/\([^)]*\)/g, '').trim();
  return cleaned.length > 18 ? `${cleaned.slice(0, 18)}…` : cleaned || 'Gamepad';
}

/**
 * Unified input hub supporting Keyboard (P1 WASD + P2 Arrows)
 * and up to 4 standard HTML5 Gamepads simultaneously.
 */
export class MultiInputManager {
  private keysHeld = new Set<string>();
  private keysJustPressed = new Set<string>();
  private prevGamepadButtons: boolean[][] = [[], [], [], []];
  private mouseDown = false;
  private mouseJustPressed = false;
  private mouseWorldX = 0;
  private mouseWorldY = 0;
  private mouseActive = false;

  public gamepadSlots: GamepadSlotStatus[] = [0, 1, 2, 3].map((index) => ({
    index,
    connected: false,
    id: '',
    shortName: `Gamepad ${index + 1}`,
  }));

  public onGamepadsChange?: (slots: GamepadSlotStatus[]) => void;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundVisibility: () => void;
  private boundGamepadConnected: () => void;
  private boundGamepadDisconnected: () => void;

  constructor() {
    this.boundKeyDown = (e) => {
      const code = e.code;
      const key = e.key.toLowerCase();
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      if (!this.keysHeld.has(code)) {
        this.keysJustPressed.add(code);
      }
      this.keysHeld.add(code);
      if (!this.keysHeld.has(key)) {
        this.keysJustPressed.add(key);
      }
      this.keysHeld.add(key);
    };

    this.boundKeyUp = (e) => {
      this.keysHeld.delete(e.code);
      this.keysHeld.delete(e.key.toLowerCase());
    };

    this.boundBlur = () => this.clearAll();
    this.boundVisibility = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        this.clearAll();
      }
    };

    this.boundGamepadConnected = () => this.refreshGamepadList();
    this.boundGamepadDisconnected = () => this.refreshGamepadList();

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.boundKeyDown);
      window.addEventListener('keyup', this.boundKeyUp);
      window.addEventListener('blur', this.boundBlur);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.boundVisibility);
      }
      window.addEventListener('gamepadconnected', this.boundGamepadConnected);
      window.addEventListener('gamepaddisconnected', this.boundGamepadDisconnected);
      this.refreshGamepadList();
    }
  }

  public destroy() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.boundKeyDown);
      window.removeEventListener('keyup', this.boundKeyUp);
      window.removeEventListener('blur', this.boundBlur);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', this.boundVisibility);
      }
      window.removeEventListener('gamepadconnected', this.boundGamepadConnected);
      window.removeEventListener('gamepaddisconnected', this.boundGamepadDisconnected);
    }
  }

  public clearAll() {
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.mouseDown = false;
    this.mouseJustPressed = false;
  }

  public setMouseDown(down: boolean) {
    if (down && !this.mouseDown) {
      this.mouseJustPressed = true;
    }
    this.mouseDown = down;
  }

  public setMouseWorld(x: number, y: number) {
    this.mouseWorldX = x;
    this.mouseWorldY = y;
    this.mouseActive = true;
  }

  public getMouseWorld(): { x: number; y: number; active: boolean } {
    return { x: this.mouseWorldX, y: this.mouseWorldY, active: this.mouseActive };
  }

  public isKeyJustPressed(...codes: string[]): boolean {
    return codes.some((c) => this.keysJustPressed.has(c));
  }

  public refreshGamepadList(): Gamepad[] {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return [];
    }
    const rawPads = navigator.getGamepads() || [];
    const connected: Gamepad[] = [];
    let changed = false;

    for (let i = 0; i < 4; i++) {
      const pad = rawPads[i] ?? null;
      const isConn = Boolean(pad && pad.connected);
      const id = isConn && pad ? pad.id : '';
      if (isConn && pad) {
        connected.push(pad);
      }
      if (
        this.gamepadSlots[i].connected !== isConn ||
        this.gamepadSlots[i].id !== id
      ) {
        this.gamepadSlots[i] = {
          index: i,
          connected: isConn,
          id,
          shortName: isConn ? shortGamepadName(id) : `Gamepad ${i + 1}`,
        };
        changed = true;
      }
    }

    if (changed) {
      this.onGamepadsChange?.(this.gamepadSlots.map((s) => ({ ...s })));
    }
    return connected;
  }

  public pollFrame(playerCount: number): PlayerInputFrame[] {
    const rawPads =
      typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function'
        ? navigator.getGamepads() || []
        : [];
    this.refreshGamepadList();

    const frames: PlayerInputFrame[] = [];
    for (let i = 0; i < 4; i++) {
      const frame = EMPTY_INPUT();
      const pad = rawPads[i] ?? null;
      const prevButtons = this.prevGamepadButtons[i] || [];
      const currButtons: boolean[] = [];

      if (pad && pad.connected) {
        frame.gamepadIndex = i;
        const btn = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
        const justBtn = (idx: number) => btn(idx) && !prevButtons[idx];

        for (let b = 0; b < pad.buttons.length; b++) {
          currButtons[b] = btn(b);
        }

        // Standard mapping: Left stick + D-pad
        let gx = applyGamepadDeadzone(pad.axes[0] ?? 0, 0.2);
        let gy = applyGamepadDeadzone(pad.axes[1] ?? 0, 0.2);
        if (btn(14)) gx -= 1; // D-Pad Left
        if (btn(15)) gx += 1; // D-Pad Right
        if (btn(12)) gy -= 1; // D-Pad Up
        if (btn(13)) gy += 1; // D-Pad Down

        const norm = normalizeMoveVector(gx, gy);
        frame.moveX = norm.x;
        frame.moveY = norm.y;

        // Buttons (Xbox / PlayStation standard layout):
        // 0 = A/Cross (Attack / Confirm), 1 = B/Circle (Dash), 2 = X/Square (Special/Kai strike)
        // 3 = Y/Triangle (Mount Titan), 4 = LB (Cycle weapon), 5 = RB (Raptors attack)
        // 6 = LT / 7 = RT (Sprint / Fire), 9 = Start (Pause / Confirm)
        frame.attackHeld = btn(0) || btn(7);
        frame.attackJustPressed = justBtn(0) || justBtn(7);
        frame.dashJustPressed = justBtn(1);
        frame.specialJustPressed = justBtn(2);
        frame.mountJustPressed = justBtn(3);
        frame.weaponCycleJustPressed = justBtn(4);
        frame.raptorsJustPressed = justBtn(5);
        frame.novaJustPressed =
          justBtn(8) ||
          ((btn(4) && btn(5)) && (justBtn(4) || justBtn(5))) ||
          ((btn(10) && btn(11)) && (justBtn(10) || justBtn(11)));
        frame.sprint = btn(6) || btn(10);
        frame.pauseJustPressed = justBtn(9);
        frame.confirmJustPressed = justBtn(0) || justBtn(9);

        frame.hasManualInput =
          Math.hypot(norm.x, norm.y) > 0.05 ||
          frame.attackHeld ||
          frame.dashJustPressed ||
          frame.specialJustPressed ||
          frame.mountJustPressed ||
          frame.raptorsJustPressed ||
          frame.novaJustPressed ||
          frame.weaponCycleJustPressed;
      }

      this.prevGamepadButtons[i] = currButtons;
      frames.push(frame);
    }

    // Keyboard P1 (WASD + Space + Q/E/T/F/1/2/3/Mouse) merges into slot 0
    const p1 = frames[0];
    let k1x = 0;
    let k1y = 0;
    if (this.keysHeld.has('KeyA')) k1x -= 1;
    if (this.keysHeld.has('KeyD')) k1x += 1;
    if (this.keysHeld.has('KeyW')) k1y -= 1;
    if (this.keysHeld.has('KeyS')) k1y += 1;
    // Allow arrows for P1 when only 1 player is selected!
    if (playerCount === 1) {
      if (this.keysHeld.has('ArrowLeft')) k1x -= 1;
      if (this.keysHeld.has('ArrowRight')) k1x += 1;
      if (this.keysHeld.has('ArrowUp')) k1y -= 1;
      if (this.keysHeld.has('ArrowDown')) k1y += 1;
    }

    if (k1x !== 0 || k1y !== 0) {
      const norm = normalizeMoveVector(k1x, k1y);
      p1.moveX = norm.x;
      p1.moveY = norm.y;
      p1.hasManualInput = true;
    }
    if (this.keysHeld.has('ShiftLeft')) p1.sprint = true;
    if (this.keysHeld.has('Space') || this.mouseDown) {
      p1.attackHeld = true;
      p1.hasManualInput = true;
    }
    if (this.keysJustPressed.has('Space') || this.mouseJustPressed) {
      p1.attackJustPressed = true;
      p1.hasManualInput = true;
    }
    if (this.keysJustPressed.has('KeyQ')) {
      p1.specialJustPressed = true;
      p1.hasManualInput = true;
    }
    if (this.keysJustPressed.has('KeyE')) {
      p1.dashJustPressed = true;
      p1.hasManualInput = true;
    }
    if (this.keysJustPressed.has('KeyT')) {
      p1.mountJustPressed = true;
      p1.hasManualInput = true;
    }
    if (this.keysJustPressed.has('KeyF')) {
      p1.raptorsJustPressed = true;
      p1.hasManualInput = true;
    }
    if (this.keysJustPressed.has('KeyG') || this.keysJustPressed.has('KeyV')) {
      p1.novaJustPressed = true;
      p1.hasManualInput = true;
    }
    if (
      this.keysJustPressed.has('KeyR') ||
      this.keysJustPressed.has('Digit1') ||
      this.keysJustPressed.has('Digit2') ||
      this.keysJustPressed.has('Digit3')
    ) {
      p1.weaponCycleJustPressed = this.keysJustPressed.has('KeyR');
    }
    if (this.keysJustPressed.has('Escape') || this.keysJustPressed.has('KeyP')) {
      p1.pauseJustPressed = true;
    }
    if (this.keysJustPressed.has('Enter') || this.keysJustPressed.has('Space')) {
      p1.confirmJustPressed = true;
    }

    // Keyboard P2 (Arrow keys + Enter / Slash / Period) merges into slot 1 when playerCount >= 2
    if (playerCount >= 2) {
      const p2 = frames[1];
      let k2x = 0;
      let k2y = 0;
      if (this.keysHeld.has('ArrowLeft')) k2x -= 1;
      if (this.keysHeld.has('ArrowRight')) k2x += 1;
      if (this.keysHeld.has('ArrowUp')) k2y -= 1;
      if (this.keysHeld.has('ArrowDown')) k2y += 1;

      if (k2x !== 0 || k2y !== 0) {
        const norm = normalizeMoveVector(k2x, k2y);
        p2.moveX = norm.x;
        p2.moveY = norm.y;
        p2.hasManualInput = true;
      }
      if (this.keysHeld.has('ShiftRight')) p2.sprint = true;
      if (this.keysHeld.has('Slash') || this.keysHeld.has('Numpad0')) {
        p2.attackHeld = true;
        p2.hasManualInput = true;
      }
      if (this.keysJustPressed.has('Slash') || this.keysJustPressed.has('Numpad0')) {
        p2.attackJustPressed = true;
        p2.hasManualInput = true;
      }
      if (this.keysJustPressed.has('Period') || this.keysJustPressed.has('Numpad1')) {
        p2.dashJustPressed = true;
        p2.hasManualInput = true;
      }
      if (this.keysJustPressed.has('Comma') || this.keysJustPressed.has('Numpad2')) {
        p2.specialJustPressed = true;
        p2.hasManualInput = true;
      }
      if (this.keysJustPressed.has('Numpad3')) {
        p2.novaJustPressed = true;
        p2.hasManualInput = true;
      }
    }

    return frames;
  }

  public endFrame() {
    this.keysJustPressed.clear();
    this.mouseJustPressed = false;
  }
}
