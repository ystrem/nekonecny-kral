import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { findNextRealmNodeIndex, REALM_MAP_NODES } from './rules';
import { RealmMapNode } from './types';

@Component({
  selector: 'app-world-map',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(window:keydown)': 'onKeyDown($event)',
  },
  template: `
    <div class="absolute inset-0 z-30 flex flex-col justify-between bg-[#0f172a] overflow-hidden select-none">
      <!-- Top Header Strip -->
      <div class="relative z-10 flex items-center justify-between px-4 sm:px-6 py-3 bg-neutral-950/90 border-b border-amber-600/40">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg bg-amber-950 border border-amber-400/70 flex items-center justify-center text-amber-300">
            <mat-icon>map</mat-icon>
          </div>
          <div>
            <h2 class="text-sm sm:text-base font-black tracking-widest uppercase text-amber-200 leading-tight">
              MAPA ŘÍŠE · NEKONEČNÝ KRÁL
            </h2>
            <p class="text-[11px] font-mono text-neutral-400">
              12 jedinečných říší bez opakování · T-Rexové hlídají začátek i konec výpravy
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <span class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-neutral-900 border border-neutral-700 text-[10px] font-mono text-amber-300">
            <mat-icon class="text-sm leading-none">groups</mat-icon>
            {{ playerCount() }} {{ playerCount() === 1 ? 'hrdina' : 'hrdinové' }}
          </span>
          <button
            type="button"
            (click)="closeMap.emit()"
            class="px-3.5 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <mat-icon class="text-base">close</mat-icon>
            <span>Zpět</span>
          </button>
        </div>
      </div>

      <!-- Illustrated Castle Crashers–Style Realm Map SVG -->
      <div class="relative flex-1 min-h-0 flex items-center justify-center bg-[#0c1a2e] overflow-hidden p-1 sm:p-3">
        <svg
          viewBox="0 0 1280 620"
          class="w-full h-full max-w-[1440px] max-h-full rounded-2xl border-4 border-amber-700/70 shadow-2xl"
          role="img"
          aria-label="Ilustrovaná mapa říše ve stylu Castle Crashers"
        >
          <defs>
            <linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#0e2a47" />
              <stop offset="50%" stop-color="#143a5e" />
              <stop offset="100%" stop-color="#0a1f36" />
            </linearGradient>
            <linearGradient id="landBase" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#3b2638" />
              <stop offset="16%" stop-color="#475569" />
              <stop offset="28%" stop-color="#0c4a6e" />
              <stop offset="38%" stop-color="#7f1d1d" />
              <stop offset="47%" stop-color="#9a3412" />
              <stop offset="56%" stop-color="#3f6212" />
              <stop offset="63%" stop-color="#14532d" />
              <stop offset="70%" stop-color="#a16207" />
              <stop offset="77%" stop-color="#1e3a8a" />
              <stop offset="84%" stop-color="#581c87" />
              <stop offset="91%" stop-color="#86198f" />
              <stop offset="100%" stop-color="#ca8a04" />
            </linearGradient>
            <radialGradient id="goldGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#fef08a" stop-opacity="0.72" />
              <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="ashGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#a855f7" stop-opacity="0.52" />
              <stop offset="100%" stop-color="#3b0764" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="iceGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#7dd3fc" stop-opacity="0.65" />
              <stop offset="100%" stop-color="#0284c7" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="volcanoGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#fb923c" stop-opacity="0.72" />
              <stop offset="100%" stop-color="#9a3412" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="swampGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#a3e635" stop-opacity="0.55" />
              <stop offset="100%" stop-color="#365314" stop-opacity="0" />
            </radialGradient>
            <radialGradient id="crystalGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#f0abfc" stop-opacity="0.68" />
              <stop offset="100%" stop-color="#701a75" stop-opacity="0" />
            </radialGradient>
            <linearGradient id="riverGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#38bdf8" />
              <stop offset="100%" stop-color="#0284c7" />
            </linearGradient>
          </defs>

          <!-- Ocean background with subtle wave lines -->
          <rect x="0" y="0" width="1280" height="620" fill="url(#seaGrad)" />
          <g stroke="rgba(186,230,253,0.16)" stroke-width="2.5" fill="none" stroke-linecap="round">
            <path d="M 45 95 q 22 -10 44 0 q 22 10 44 0" />
            <path d="M 1090 105 q 24 -10 48 0 q 24 10 48 0" />
            <path d="M 120 560 q 24 -10 48 0 q 24 10 48 0" />
            <path d="M 960 565 q 26 -10 52 0 q 26 10 52 0" />
            <path d="M 520 565 q 22 -10 44 0 q 22 10 44 0" />
            <path d="M 740 80 q 22 -10 44 0 q 22 10 44 0" />
          </g>

          <!-- Painted Continent Shape (Castle Crashers style chunky shoreline) -->
          <path
            d="M 55 415
               Q 35 280 135 210
               Q 235 125 390 120
               Q 520 75 680 125
               Q 830 85 985 110
               Q 1150 105 1215 245
               Q 1250 385 1175 495
               Q 1075 565 920 535
               Q 760 580 615 510
               Q 460 560 315 505
               Q 155 570 70 495 Z"
            fill="#0b1320"
            transform="translate(8,14)"
            opacity="0.45"
          />
          <path
            d="M 55 415
               Q 35 280 135 210
               Q 235 125 390 120
               Q 520 75 680 125
               Q 830 85 985 110
               Q 1150 105 1215 245
               Q 1250 385 1175 495
               Q 1075 565 920 535
               Q 760 580 615 510
               Q 460 560 315 505
               Q 155 570 70 495 Z"
            fill="url(#landBase)"
            stroke="#f5d08a"
            stroke-width="6"
          />

          <!-- Distinct Realm Region Overlays (12 UNIQUE BIOMES) -->
          <!-- 1. Říše Popela -->
          <ellipse cx="120" cy="425" rx="95" ry="95" fill="url(#ashGlow)" />
          <!-- 3. Ledová říše -->
          <ellipse cx="355" cy="185" rx="85" ry="70" fill="url(#iceGlow)" />
          <!-- 5. Sopečná říše -->
          <ellipse cx="560" cy="445" rx="85" ry="78" fill="url(#volcanoGlow)" />
          <!-- 6. Jedová říše -->
          <ellipse cx="685" cy="465" rx="82" ry="62" fill="url(#swampGlow)" />
          <!-- 7. Zelená říše river -->
          <path
            d="M 715 130 Q 755 245 725 320 Q 695 395 755 510"
            stroke="url(#riverGrad)"
            stroke-width="20"
            fill="none"
            stroke-linecap="round"
            opacity="0.82"
          />
          <path
            d="M 715 130 Q 755 245 725 320 Q 695 395 755 510"
            stroke="#e0f2fe"
            stroke-width="3"
            stroke-dasharray="9 12"
            fill="none"
            opacity="0.58"
          />
          <!-- 11. Hvězdná říše -->
          <ellipse cx="1080" cy="240" rx="82" ry="76" fill="url(#crystalGlow)" />
          <!-- 12. Zlatá říše sunrise aura -->
          <ellipse cx="1165" cy="365" rx="95" ry="110" fill="url(#goldGlow)" />

          <!-- All 12 Unique Realm Ribbons (zero repetition) -->
          <g font-family="system-ui, sans-serif" font-weight="900" font-size="10.5" text-anchor="middle" letter-spacing="1.1">
            <text x="115" y="512" fill="#e9d5ff" stroke="#1e1029" stroke-width="3.5" paint-order="stroke fill">ŘÍŠE POPELA</text>
            <text x="235" y="370" fill="#e2e8f0" stroke="#0f172a" stroke-width="3.5" paint-order="stroke fill">ŘÍŠE ŽELEZA</text>
            <text x="355" y="136" fill="#bae6fd" stroke="#0c4a6e" stroke-width="3.5" paint-order="stroke fill">LEDOVÁ ŘÍŠE</text>
            <text x="470" y="366" fill="#fecaca" stroke="#450a0a" stroke-width="3.5" paint-order="stroke fill">ŘÍŠE KRVE</text>
            <text x="555" y="520" fill="#fed7aa" stroke="#431407" stroke-width="3.5" paint-order="stroke fill">SOPEČNÁ ŘÍŠE</text>
            <text x="688" y="534" fill="#d9f99d" stroke="#1a2e05" stroke-width="3.5" paint-order="stroke fill">JEDOVÁ ŘÍŠE</text>
            <text x="742" y="401" fill="#a7f3d0" stroke="#022c22" stroke-width="3.5" paint-order="stroke fill">ZELENÁ ŘÍŠE</text>
            <text x="780" y="140" fill="#fef08a" stroke="#422006" stroke-width="3.5" paint-order="stroke fill">POUŠTNÍ ŘÍŠE</text>
            <text x="910" y="144" fill="#bfdbfe" stroke="#172554" stroke-width="3.5" paint-order="stroke fill">BLESKOVÁ ŘÍŠE</text>
            <text x="960" y="422" fill="#f0abfc" stroke="#2e1065" stroke-width="3.5" paint-order="stroke fill">FIALOVÁ ŘÍŠE</text>
            <text x="1080" y="196" fill="#f5d0fe" stroke="#4a044e" stroke-width="3.5" paint-order="stroke fill">HVĚZDNÁ ŘÍŠE</text>
            <text x="1160" y="468" fill="#fef08a" stroke="#713f12" stroke-width="3.5" paint-order="stroke fill">ZLATÁ ŘÍŠE</text>
          </g>

          <!-- Unique Landmarks for Every Realm -->
          <!-- 1) Trůn kosti + 2 START T-REXES -->
          <g transform="translate(115, 420)">
            <rect x="-32" y="-20" width="64" height="32" rx="4" fill="#291d33" stroke="#0b070f" stroke-width="2.2" />
            <polygon points="-20,-20 -12,-50 -4,-20" fill="#e7e2d5" stroke="#0b070f" stroke-width="1.8" />
            <polygon points="4,-20 12,-50 20,-20" fill="#e7e2d5" stroke="#0b070f" stroke-width="1.8" />
            <circle cx="0" cy="-32" r="8.5" fill="#d8b4fe" stroke="#3b0764" stroke-width="1.8" />
            <g transform="translate(-44, 6) scale(0.46)">
              <ellipse cx="0" cy="-12" rx="26" ry="14" fill="#450a0a" stroke="#0a050c" stroke-width="2.5" />
              <path d="M -22 -12 L -56 -4" stroke="#ef4444" stroke-width="7" stroke-linecap="round" />
              <rect x="14" y="-34" width="28" height="17" rx="4" fill="#7f1d1d" stroke="#0a050c" stroke-width="2" />
              <circle cx="28" cy="-26" r="3.5" fill="#fde047" />
              <line x1="-10" y1="-24" x2="-10" y2="-2" stroke="#fca5a5" stroke-width="4" />
              <line x1="0" y1="-24" x2="0" y2="-2" stroke="#fca5a5" stroke-width="4" />
              <line x1="10" y1="-24" x2="10" y2="-2" stroke="#fca5a5" stroke-width="4" />
            </g>
            <g transform="translate(44, 6) scale(-0.46, 0.46)">
              <ellipse cx="0" cy="-12" rx="26" ry="14" fill="#3b0764" stroke="#0a050c" stroke-width="2.5" />
              <path d="M -22 -12 L -56 -4" stroke="#c084fc" stroke-width="7" stroke-linecap="round" />
              <rect x="14" y="-34" width="28" height="17" rx="4" fill="#581c87" stroke="#0a050c" stroke-width="2" />
              <circle cx="28" cy="-26" r="3.5" fill="#f0abfc" />
              <line x1="-10" y1="-24" x2="-10" y2="-2" stroke="#d8b4fe" stroke-width="4" />
              <line x1="0" y1="-24" x2="0" y2="-2" stroke="#d8b4fe" stroke-width="4" />
              <line x1="10" y1="-24" x2="10" y2="-2" stroke="#d8b4fe" stroke-width="4" />
            </g>
          </g>

          <!-- 2) Říše Železa — Steel Gate -->
          <g transform="translate(235, 252)">
            <rect x="-26" y="-8" width="52" height="28" fill="#334155" stroke="#0f172a" stroke-width="2" />
            <rect x="-32" y="-24" width="14" height="44" fill="#475569" stroke="#0f172a" stroke-width="2" />
            <rect x="18" y="-24" width="14" height="44" fill="#475569" stroke="#0f172a" stroke-width="2" />
            <polygon points="-34,-24 -25,-38 -16,-24" fill="#64748b" stroke="#0f172a" stroke-width="1.5" />
            <polygon points="16,-24 25,-38 34,-24" fill="#64748b" stroke="#0f172a" stroke-width="1.5" />
          </g>

          <!-- 3) Ledová říše — Ice Peaks & Crystals -->
          <g transform="translate(355, 162)" stroke="#0c4a6e" stroke-width="1.8">
            <polygon points="-34,12 -14,-22 6,12" fill="#e0f2fe" />
            <polygon points="-8,12 12,-32 32,12" fill="#7dd3fc" />
            <polygon points="-2,12 12,-32 18,-10 8,12" fill="#f0f9ff" />
          </g>

          <!-- 4) Říše Krve — Crimson Obsidian Spire -->
          <g transform="translate(470, 245)" stroke="#1a0505" stroke-width="1.8">
            <polygon points="-26,18 -14,-18 -2,18" fill="#7f1d1d" />
            <polygon points="2,18 14,-26 26,18" fill="#991b1b" />
            <circle cx="0" cy="14" r="10" fill="#ef4444" opacity="0.65" />
          </g>

          <!-- 5) Sopečná říše — Erupting Volcano -->
          <g transform="translate(560, 412)">
            <polygon points="-40,26 -10,-24 10,-24 40,26" fill="#44403c" stroke="#1c1917" stroke-width="2" />
            <path d="M -10 -24 L 0 -10 L 10 -24 Z" fill="#f97316" />
            <path d="M -4 -26 Q -10 -40 2 -48 Q 10 -40 4 -26" fill="#fb923c" opacity="0.85" />
          </g>

          <!-- 6) Jedová říše — Acid Swamp Pools -->
          <g transform="translate(685, 444)">
            <ellipse cx="-14" cy="4" rx="22" ry="9" fill="#84cc16" stroke="#365314" stroke-width="2" opacity="0.85" />
            <ellipse cx="16" cy="-4" rx="16" ry="7" fill="#a3e635" stroke="#365314" stroke-width="1.5" opacity="0.85" />
            <circle cx="-18" cy="2" r="3" fill="#ecfccb" />
            <circle cx="14" cy="-5" r="2.5" fill="#ecfccb" />
          </g>

          <!-- 7) Zelená říše — Pine Forest -->
          <g fill="#15803d" stroke="#052e16" stroke-width="1.5">
            <polygon points="712,302 724,268 736,302" />
            <polygon points="752,305 764,272 776,305" />
            <polygon points="702,326 714,292 726,326" />
          </g>

          <!-- 8) Pouštní říše — Desert Pyramids -->
          <g transform="translate(780, 168)" stroke="#78350f" stroke-width="1.8">
            <polygon points="-32,12 -8,-24 16,12" fill="#eab308" />
            <polygon points="0,12 20,-18 40,12" fill="#ca8a04" />
            <circle cx="28" cy="-26" r="7" fill="#fef08a" stroke="none" />
          </g>

          <!-- 9) Blesková říše — Storm Clouds & Lightning -->
          <g transform="translate(910, 166)">
            <ellipse cx="-14" cy="-6" rx="18" ry="10" fill="#334155" />
            <ellipse cx="10" cy="-10" rx="20" ry="12" fill="#475569" />
            <polygon points="-2,-4 6,-4 0,8 8,8 -6,26 -2,11 -8,11" fill="#fde047" stroke="#1e3a8a" stroke-width="1.2" />
          </g>

          <!-- 10) Fialová říše — Giant Bone Arches -->
          <g fill="none" stroke="#f5f0e1" stroke-width="6" stroke-linecap="round">
            <path d="M 928 338 Q 946 286 972 296" />
            <path d="M 964 342 Q 986 288 1004 322" />
          </g>

          <!-- 11) Hvězdná říše — Crystal Spires & Stars -->
          <g transform="translate(1080, 218)">
            <polygon points="-22,16 -12,-24 -2,16" fill="#e879f9" stroke="#4a044e" stroke-width="1.8" />
            <polygon points="-4,18 8,-34 20,18" fill="#f0abfc" stroke="#4a044e" stroke-width="1.8" />
            <polygon points="14,16 24,-18 32,16" fill="#38bdf8" stroke="#0c4a6e" stroke-width="1.5" />
            <circle cx="-18" cy="-30" r="2.8" fill="#fef9c3" />
            <circle cx="24" cy="-32" r="2.5" fill="#fef9c3" />
          </g>

          <!-- 12) Zlatá citadela + 2 END T-REXES -->
          <g transform="translate(1165, 342)">
            <rect x="-38" y="-12" width="76" height="36" rx="4" fill="#92400e" stroke="#451a03" stroke-width="2.2" />
            <rect x="-15" y="-54" width="30" height="78" fill="#f59e0b" stroke="#78350f" stroke-width="2.2" />
            <polygon points="-24,-54 0,-86 24,-54" fill="#fde047" stroke="#78350f" stroke-width="2.2" />
            <rect x="-6" y="-34" width="12" height="18" rx="3" fill="#fef9c3" />
            <g transform="translate(-48, 22) scale(0.48)">
              <ellipse cx="0" cy="-12" rx="26" ry="14" fill="#064e3b" stroke="#022c22" stroke-width="2.5" />
              <path d="M -22 -12 L -56 -4" stroke="#34d399" stroke-width="7" stroke-linecap="round" />
              <rect x="14" y="-34" width="28" height="17" rx="4" fill="#047857" stroke="#022c22" stroke-width="2" />
              <circle cx="28" cy="-26" r="3.5" fill="#fef08a" />
              <line x1="-10" y1="-24" x2="-10" y2="-2" stroke="#6ee7b7" stroke-width="4" />
              <line x1="0" y1="-24" x2="0" y2="-2" stroke="#6ee7b7" stroke-width="4" />
              <line x1="10" y1="-24" x2="10" y2="-2" stroke="#6ee7b7" stroke-width="4" />
            </g>
            <g transform="translate(46, 22) scale(-0.48, 0.48)">
              <ellipse cx="0" cy="-12" rx="26" ry="14" fill="#78350f" stroke="#451a03" stroke-width="2.5" />
              <path d="M -22 -12 L -56 -4" stroke="#fbbf24" stroke-width="7" stroke-linecap="round" />
              <rect x="14" y="-34" width="28" height="17" rx="4" fill="#b45309" stroke="#451a03" stroke-width="2" />
              <circle cx="28" cy="-26" r="3.5" fill="#fef9c3" />
              <line x1="-10" y1="-24" x2="-10" y2="-2" stroke="#fde047" stroke-width="4" />
              <line x1="0" y1="-24" x2="0" y2="-2" stroke="#fde047" stroke-width="4" />
              <line x1="10" y1="-24" x2="10" y2="-2" stroke="#fde047" stroke-width="4" />
            </g>
          </g>

          <!-- Castle Crashers Winding Dotted Travel Road connecting all 8 nodes -->
          <path
            [attr.d]="roadPath"
            fill="none"
            stroke="#1c1917"
            stroke-width="14"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.7"
          />
          <path
            [attr.d]="roadPath"
            fill="none"
            stroke="#fde68a"
            stroke-width="5"
            stroke-dasharray="14 12"
            stroke-linecap="round"
            stroke-linejoin="round"
          />

          <!-- Compass Rose -->
          <g transform="translate(1195, 86)" opacity="0.82">
            <circle cx="0" cy="0" r="32" fill="#0f172a" stroke="#f59e0b" stroke-width="2.5" />
            <polygon points="0,-24 6,0 0,24 -6,0" fill="#fbbf24" />
            <polygon points="-24,0 0,-6 24,0 0,6" fill="#e2e8f0" />
            <text x="0" y="-36" text-anchor="middle" fill="#fde68a" font-size="11" font-weight="900">S</text>
          </g>

          <!-- Playable Map Nodes (12 unique realms) -->
          @for (node of nodes; track node.id; let i = $index) {
            <g
              [attr.transform]="'translate(' + node.x + ',' + (node.y - 32) + ')'"
              class="cursor-pointer"
              (click)="selectIndex(i)"
              [attr.data-map-node]="node.id"
              role="button"
              tabindex="0"
              [attr.aria-label]="node.label + ' - ' + node.realmName"
              (keydown.enter)="launchNode(node)"
            >
              @if (selectedIndex() === i) {
                <circle r="27" fill="none" stroke="#fef08a" stroke-width="3.5" opacity="0.95" />
                <circle r="33" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="5 5" opacity="0.85" />
              }
              <circle
                r="17.5"
                [attr.fill]="selectedIndex() === i ? node.color : '#1e1b2e'"
                [attr.stroke]="selectedIndex() === i ? '#fef08a' : node.color"
                stroke-width="3.5"
              />
              <text
                y="4.5"
                text-anchor="middle"
                font-family="monospace"
                font-weight="900"
                font-size="12.5"
                [attr.fill]="selectedIndex() === i ? '#09060d' : '#f8fafc'"
              >
                {{ i + 1 }}
              </text>

              <!-- Node label pill -->
              <rect
                x="-56"
                y="22"
                width="112"
                height="18.5"
                rx="5"
                fill="rgba(9,6,13,0.92)"
                [attr.stroke]="selectedIndex() === i ? '#fbbf24' : '#52525b'"
                stroke-width="1.4"
              />
              <text
                y="34.5"
                text-anchor="middle"
                font-family="system-ui, sans-serif"
                font-weight="800"
                font-size="9.5"
                [attr.fill]="selectedIndex() === i ? '#fef08a' : '#e5e7eb'"
              >
                {{ node.label }}
              </text>

              @if (node.hasTrexMarker) {
                <text
                  y="-24"
                  text-anchor="middle"
                  font-family="system-ui, sans-serif"
                  font-weight="900"
                  font-size="8.5"
                  fill="#fef08a"
                  stroke="#09060d"
                  stroke-width="2.5"
                  paint-order="stroke fill"
                >
                  ★ T-REX
                </text>
              }
            </g>
          }

          <!-- Moving Knight + T-Rex Party Token hovering above selected node -->
          <g
            [attr.transform]="'translate(' + selectedNode().x + ',' + (selectedNode().y - 78) + ')'"
            class="transition-transform duration-300 ease-out pointer-events-none"
          >
            <polygon points="-8,9 8,9 0,19" fill="#fbbf24" stroke="#09060d" stroke-width="2" />
            <circle cx="0" cy="-2" r="12.5" fill="#ef4444" stroke="#fef08a" stroke-width="2.2" />
            <text y="3" text-anchor="middle" font-size="11" font-weight="900" fill="#fef08a">⚔</text>
          </g>
        </svg>
      </div>

      <!-- Bottom Selected-Node Parchment Strip -->
      <div class="relative z-10 px-4 sm:px-6 py-3 bg-neutral-950/95 border-t border-amber-600/50 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-start gap-3 min-w-0 max-w-2xl">
          <div
            class="w-11 h-11 rounded-xl border-2 border-amber-400/80 flex items-center justify-center font-mono font-black text-base text-neutral-950 shrink-0"
            [style.background-color]="selectedNode().color"
          >
            {{ selectedIndex() + 1 }}
          </div>
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-sm sm:text-base font-black text-amber-100 tracking-wide">
                {{ selectedNode().label }}
              </span>
              <span class="px-2 py-0.5 rounded-md bg-neutral-900 border border-amber-500/40 text-[10px] font-mono font-bold text-amber-300 uppercase">
                {{ selectedNode().realmName }}
              </span>
            </div>
            <p class="text-xs text-neutral-300 leading-snug mt-0.5">
              {{ selectedNode().description }}
            </p>
            <p class="text-[11px] font-mono text-rose-300 mt-0.5">
              Nepřátelé: {{ selectedNode().enemiesPreview }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            (click)="step(-1)"
            class="w-10 h-10 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 flex items-center justify-center cursor-pointer"
            aria-label="Předchozí bod"
          >
            <mat-icon>chevron_left</mat-icon>
          </button>
          <button
            type="button"
            (click)="step(1)"
            class="w-10 h-10 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 flex items-center justify-center cursor-pointer"
            aria-label="Další bod"
          >
            <mat-icon>chevron_right</mat-icon>
          </button>
          <button
            type="button"
            data-map-go="true"
            (click)="launchNode(selectedNode())"
            class="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-black tracking-wider text-sm flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <mat-icon>play_arrow</mat-icon>
            <span>VYRAZIT</span>
          </button>
        </div>
      </div>
    </div>
  `,
})
export class WorldMap {
  public playerCount = input<number>(4);
  public activeNodeId = input<string>('throne');
  public selectNode = output<RealmMapNode>();
  public closeMap = output<void>();

  public readonly nodes = REALM_MAP_NODES;
  public readonly roadPath = this.nodes
    .map((n, i) => `${i === 0 ? 'M' : 'L'} ${n.x} ${n.y - 32}`)
    .join(' ');

  public selectedIndex = linkedSignal<string, number>({
    source: this.activeNodeId,
    computation: (id) => {
      const idx = this.nodes.findIndex((n) => n.id === id);
      return idx >= 0 ? idx : 0;
    },
  });

  public selectedNode = computed(() => {
    return this.nodes[this.selectedIndex()] ?? this.nodes[0];
  });

  public selectIndex(index: number) {
    this.selectedIndex.set(Math.max(0, Math.min(this.nodes.length - 1, index)));
  }

  public step(delta: number) {
    this.selectedIndex.set(findNextRealmNodeIndex(this.selectedIndex(), delta));
  }

  public launchNode(node: RealmMapNode) {
    this.selectNode.emit(node);
  }

  public onKeyDown(e: KeyboardEvent) {
    if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      this.step(1);
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      this.step(-1);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) return;
      e.preventDefault();
      this.launchNode(this.selectedNode());
    } else if (e.code === 'Escape' || e.code === 'KeyN') {
      e.preventDefault();
      this.closeMap.emit();
    }
  }
}
