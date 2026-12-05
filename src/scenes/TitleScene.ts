import { playSong } from '../audio';
import { fillLine, GUILT_LINES, wrapLine, type GuiltKind } from '../content/vig';
import { RANKS, rankIndex } from '../content/xp';
import { drawBubble, drawVig, lineLength, typedChars } from '../game/vig';
import { BRASS, SHADE, WOOD } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { currentStreak, daysMissed, getSave, type SaveData } from '../meta';
import {
  DIM,
  drawButton,
  drawLogo,
  formatScore,
  GAME_VERSION,
  GOLD,
  MenuScene,
  sfx,
  TEXT,
  type MenuItem,
} from '../ui';
import { flow, today } from './flow';

const LABELS: Readonly<Record<string, string>> = {
  play: 'PLAY',
  intro: 'HOW IT WORKS',
  book: 'THE BOOK',
  stats: 'STATS',
  settings: 'SETTINGS',
};

/** Which greeting group Vig uses for a player away this many days (null: never played). */
export function greetingKind(days: number | null): GuiltKind {
  if (days === null) return 'fresh';
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return days <= 6 ? 'days' : 'week';
}

/** Vig's greeting. `pick(n)` returns an index 0..n-1. */
export function greeting(days: number | null, pick: (n: number) => number = () => 0): string {
  const lines = GUILT_LINES[greetingKind(days)];
  const i = Math.min(lines.length - 1, Math.max(0, pick(lines.length)));
  return fillLine(lines[i] as string, { n: days ?? 0 });
}

/** "TOURIST 120 XP" for the title's rank line. */
export function rankLine(xp: number): string {
  return `${RANKS[rankIndex(xp)]?.name ?? ''} ${formatScore(xp)} XP`;
}

export interface TitleData {
  /** Draw this save instead of the player's (the gallery). */
  save?: SaveData;
  today?: number;
}

const BUBBLE_H = 46;
const BUBBLE_X = 54;
const BUBBLE_W = 180;
const VIG_X = 28;
/** He starts talking once the logo has landed. */
const SPEAK_AT = 0.6;
const BLINK_EVERY = 3.7;
const BLINK_TIME = 0.12;

export class TitleScene extends MenuScene {
  private logoY = 0;
  /** The counter Vig stands on. */
  private counterY = 0;
  private leaving = false;
  private preview: TitleData = {};
  private kind: GuiltKind | null = null;
  private rows: string[] = [];
  private chars = 0;
  private spokeAt = SPEAK_AT;

  override enter(data?: unknown): void {
    this.preview = (data as TitleData | undefined) ?? {};
    // Before the first gesture this is remembered and starts on unlock.
    playSong('theme');
    this.greet();
  }

  private save(): Readonly<SaveData> {
    return this.preview.save ?? getSave();
  }

  private day(): number {
    return this.preview.today ?? today();
  }

  /** Picks the greeting once per visit, and again only if the save changes under it (a reset). */
  private greet(): void {
    const days = daysMissed(this.save(), this.day());
    const kind = greetingKind(days);
    if (kind === this.kind) return;
    this.kind = kind;
    this.rows = wrapLine(greeting(days, (n) => Math.floor(Math.random() * n)));
    this.chars = lineLength(this.rows);
    this.spokeAt = Math.max(SPEAK_AT, this.t);
  }

  protected override tick(): void {
    this.greet();
  }

  protected layout(w: number, h: number): void {
    // Taller screens open the layout up rather than leaving a band at the bottom.
    const extra = h - 400;
    this.logoY = 30 + Math.round(extra * 0.3);
    this.counterY = this.logoY + 128 + Math.round(extra * 0.15);
    const y0 = this.counterY + 38 + Math.round(extra * 0.15);
    const bw = 132;
    this.menu.setItems(
      Object.keys(LABELS).map((id, i) => this.button(id, (w - bw) / 2, y0 + i * 32, bw, 26)),
    );
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    sfx('ui_confirm');
    if (it.id === 'settings') {
      this.later(() => flow.settings());
      return;
    }
    this.leaving = true;
    if (it.id === 'book') this.later(() => flow.book());
    else if (it.id === 'stats') this.later(() => flow.stats());
    else if (it.id === 'intro') this.later(() => flow.intro({ then: 'title' }));
    // A new player hears how it works before the first hand is graded.
    else if (!this.save().introSeen) this.later(() => flow.intro());
    else this.later(() => flow.course());
  }

  protected draw(r: Renderer): void {
    const w = r.width;
    // The logo drops in over the first half second.
    const drop = Math.max(0, 1 - this.t / 0.5);
    drawLogo(r, w / 2, this.logoY - Math.round(drop * drop * 90));

    // Vig behind his counter, and what he has to say about your absence.
    const cy = this.counterY;
    const blink = this.t % BLINK_EVERY > BLINK_EVERY - BLINK_TIME ? 1 : 0;
    drawVig(r, 'idle', blink, VIG_X, cy);
    r.rect(6, cy - 1, w - 12, 4, WOOD.base);
    r.rect(6, cy - 1, w - 12, 1, WOOD.light);
    r.rect(6, cy + 2, w - 12, 1, WOOD.dark);
    r.rect(6, cy + 3, w - 12, 1, BRASS.base);
    r.rect(6, cy + 4, w - 12, 1, SHADE);
    const typed = typedChars(this.chars, this.t - this.spokeAt);
    if (typed > 0) drawBubble(r, this.rows, BUBBLE_X, cy - 6 - BUBBLE_H, BUBBLE_W, BUBBLE_H, typed);

    const save = this.save();
    const streak = currentStreak(save, this.day());
    const sy = cy + 14;
    // The flame only burns while there is a streak to lose.
    r.sprite('icon_flame', 16, sy + 3, {
      frame: streak > 0 ? Math.floor(this.t * 6) % 2 : 0,
      alpha: streak > 0 ? 1 : 0.35,
    });
    r.text(`${streak} DAY STREAK`, 25, sy, { color: streak > 0 ? TEXT : DIM });
    r.text(rankLine(save.progress.xp), w - 10, sy, { align: 'right', color: GOLD });

    for (const it of this.menu.items) {
      drawButton(r, it, LABELS[it.id] ?? it.id, {
        focused: this.focused(it.id),
        pressed: this.pressed(it.id),
        tone: it.id === 'play' ? 'split' : 'wood',
        t: this.t,
      });
    }
    r.text(`v${GAME_VERSION}`, 4, r.height - 9, { font: 'small', color: DIM });
  }
}
