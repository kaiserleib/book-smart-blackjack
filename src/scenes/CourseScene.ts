import { playSong } from '../audio';
import { LESSONS, REVIEW_ID, UNITS } from '../content/course';
import type { ScenePointer } from '../engine/scene';
import { countDue, lessonPool, reviewSpec } from '../game/srs';
import { BRASS, SHADE } from '../gfx/palette';
import type { Renderer } from '../gfx/renderer';
import { drawCursor } from '../gfx/ui';
import {
  chipsEarned,
  getSave,
  lessonState,
  nextLesson,
  type LessonState,
  type SaveData,
} from '../meta';
import {
  BANDS_BRASS,
  DIM,
  drawBigText,
  drawButton,
  drawPanel,
  GOLD,
  MenuScene,
  sfx,
  TEXT,
  type MenuItem,
} from '../ui';
import { flow, today } from './flow';

export interface CourseButton {
  /** The lesson id: also the menu item's id. */
  id: string;
  label: string;
  state: LessonState;
  /** Relative to the card's top-left. */
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One card of the course list, in list coordinates (y 0 is the top of the list). */
export interface CourseCard {
  /** 1..12; 0 for Daily Review. */
  unit: number;
  title: string;
  y: number;
  h: number;
  chipEarned: boolean;
  /** Daily Review: cells due today. */
  due: number;
  buttons: CourseButton[];
}

export const CARD_X = 6;
export const CARD_W = 228;
export const CARD_H = 52;
const REVIEW_H = 36;
const CARD_GAP = 4;
const BTN_H = 20;
const KIND_LABELS: Readonly<Record<string, string>> = {
  open: 'OPEN',
  peek: 'PEEK',
  test: 'TEST',
  floor: 'PLAY',
};

/** The course as the list shows it for this save: Daily Review once it is open, then the units. */
export function courseCards(save: Readonly<SaveData>, day: number): CourseCard[] {
  const cards: CourseCard[] = [];
  let y = CARD_GAP;
  if (lessonState(save, REVIEW_ID) === 'available') {
    const spec = reviewSpec(save.memory, save.progress.lessons, day);
    cards.push({
      unit: 0,
      title: 'DAILY REVIEW',
      y,
      h: REVIEW_H,
      chipEarned: false,
      due: countDue(save.memory, lessonPool(spec), day),
      buttons: [
        {
          id: REVIEW_ID,
          label: 'DAILY REVIEW',
          state: 'available',
          x: 11,
          y: 8,
          w: CARD_W - 22,
          h: BTN_H,
        },
      ],
    });
    y += REVIEW_H + CARD_GAP;
  }
  const chips = chipsEarned(save);
  for (const u of UNITS) {
    const n = u.lessons.length;
    // One wide button, or three with room for the cursor between them.
    const w = n === 1 ? CARD_W - 22 : 62;
    cards.push({
      unit: u.n,
      title: u.title,
      y,
      h: CARD_H,
      chipEarned: chips.includes(u.id),
      due: 0,
      buttons: u.lessons.map((id, i) => ({
        id,
        label: KIND_LABELS[LESSONS[id]?.kind ?? ''] ?? id,
        state: lessonState(save, id),
        x: 11 + i * (w + 10),
        y: 27,
        w,
        h: BTN_H,
      })),
    });
    y += CARD_H + CARD_GAP;
  }
  return cards;
}

/** Every lesson button of the course, top to bottom, with its state. */
export function courseItems(
  save: Readonly<SaveData>,
  day: number,
): { id: string; state: LessonState }[] {
  return courseCards(save, day).flatMap((c) =>
    c.buttons.map((b) => ({ id: b.id, state: b.state })),
  );
}

/**
 * Where keyboard focus goes from button `col` of card `row` (`row === cards.length` is
 * BACK). Up and down change card and keep the column where they can; left and right stay
 * inside the card. Returns the same place when there is nowhere to go.
 */
export function courseNav(
  cards: readonly CourseCard[],
  row: number,
  col: number,
  dx: number,
  dy: number,
): { row: number; col: number } {
  if (dy !== 0) {
    const next = Math.min(cards.length, Math.max(0, row + Math.sign(dy)));
    const n = cards[next]?.buttons.length ?? 1;
    return { row: next, col: Math.min(col, n - 1) };
  }
  const n = cards[row]?.buttons.length ?? 1;
  return { row, col: Math.min(n - 1, Math.max(0, col + Math.sign(dx))) };
}

/** The scroll that brings a card fully into a `viewH`-tall view, moving as little as possible. */
export function scrollToShow(scroll: number, card: CourseCard, viewH: number): number {
  if (card.y - CARD_GAP < scroll) return card.y - CARD_GAP;
  if (card.y + card.h + CARD_GAP > scroll + viewH) return card.y + card.h + CARD_GAP - viewH;
  return scroll;
}

export interface CourseData {
  /** Draw this save instead of the player's (the gallery). */
  save?: SaveData;
  today?: number;
}

const VIEW_TOP = 34;
const FOOTER_H = 38;
/** A press that travels less than this is a tap; further and it scrolls the list. */
const TAP_SLOP = 6;
const SHAKE_TIME = 0.3;
const OFFSCREEN = -1000;

const TICK: readonly string[] = ['......#', '.....#.', '#...#..', '.#.#...', '..#....'];

interface Slot {
  item: MenuItem;
  card: CourseCard;
  btn: CourseButton;
  row: number;
  col: number;
}

/** The course path: Daily Review, twelve unit cards with their lessons and chips, and BACK. */
export class CourseScene extends MenuScene {
  private preview: CourseData = {};
  private cards: CourseCard[] = [];
  private slots: Slot[] = [];
  private backItem: MenuItem = { id: 'back', x: 0, y: 0, w: 0, h: 0 };
  private viewH = 0;
  private maxScroll = 0;
  private scroll = 0;
  /** Where a keyboard move is scrolling to; null when the list is at rest or under a finger. */
  private scrollTarget: number | null = null;
  private placed = false;
  private leaving = false;
  // The press that may turn into a drag.
  private dragId = -1;
  private dragY0 = 0;
  private dragScroll0 = 0;
  private dragging = false;
  private inList = false;
  /** px / s, carried for a moment after a drag lets go. */
  private vel = 0;
  private shakeUnit = -1;
  private shakeT = 0;
  private readonly box: MenuItem = { id: '', x: 0, y: 0, w: 0, h: 0 };

  override enter(data?: unknown): void {
    this.preview = (data as CourseData | undefined) ?? {};
    playSong('theme');
  }

  private save(): Readonly<SaveData> {
    return this.preview.save ?? getSave();
  }

  protected layout(w: number, h: number): void {
    const save = this.save();
    this.cards = courseCards(save, this.preview.today ?? today());
    this.slots = [];
    this.cards.forEach((card, row) => {
      card.buttons.forEach((btn, col) => {
        const item = this.button(btn.id, 0, 0, btn.w, btn.h);
        this.slots.push({ item, card, btn, row, col });
      });
    });
    const last = this.cards[this.cards.length - 1];
    this.viewH = h - VIEW_TOP - FOOTER_H;
    this.maxScroll = Math.max(0, (last ? last.y + last.h + CARD_GAP : 0) - this.viewH);
    this.backItem = this.button('back', (w - 104) / 2, h - FOOTER_H + 9, 104, 22);
    const first = !this.placed;
    this.menu.setItems(
      [...this.slots.map((s) => s.item), this.backItem],
      first ? nextLesson(save) : undefined,
    );
    if (first) {
      this.placed = true;
      // Open as near the top as still shows the next lesson: Daily Review stays in sight.
      const at = this.slots.find((s) => s.item.id === this.menu.focused?.id)?.card;
      if (at) this.scroll = scrollToShow(0, at, this.viewH);
    }
    this.scroll = Math.min(this.maxScroll, Math.max(0, Math.round(this.scroll)));
    this.place();
  }

  /**
   * Puts each lesson's menu item where its button is on screen. An item is cut to the
   * part of it inside the list's window, so a tap on the header or the footer can't
   * reach a button scrolled under them; one that is wholly outside is moved away.
   */
  private place(): void {
    const top = VIEW_TOP;
    const bottom = VIEW_TOP + this.viewH;
    const s0 = Math.round(this.scroll);
    for (const s of this.slots) {
      const y = top + s.card.y + s.btn.y - s0;
      const y0 = Math.max(top, y);
      const y1 = Math.min(bottom, y + s.btn.h);
      const it = s.item;
      it.w = s.btn.w;
      if (y1 - y0 < 4) {
        it.x = OFFSCREEN;
        it.y = OFFSCREEN;
        it.h = s.btn.h;
      } else {
        it.x = CARD_X + s.btn.x;
        it.y = y0;
        it.h = y1 - y0;
      }
    }
  }

  protected override tick(dt: number): void {
    this.shakeT = Math.max(0, this.shakeT - dt);
    if (this.dragging) return;
    let next = this.scroll;
    if (this.scrollTarget !== null) {
      next += (this.scrollTarget - next) * Math.min(1, dt * 14);
      if (Math.abs(this.scrollTarget - next) < 0.5) {
        next = this.scrollTarget;
        this.scrollTarget = null;
      }
    } else if (Math.abs(this.vel) > 4) {
      next += this.vel * dt;
      this.vel *= Math.exp(-dt * 5);
    } else {
      this.vel = 0;
      return;
    }
    this.setScroll(next);
  }

  private setScroll(v: number): void {
    const c = Math.min(this.maxScroll, Math.max(0, v));
    if (c !== v) this.vel = 0;
    this.scroll = c;
    this.place();
  }

  override onPointer(e: ScenePointer): void {
    if (e.type === 'down') {
      this.dragId = e.id;
      this.dragY0 = e.y;
      this.dragScroll0 = this.scroll;
      this.dragging = false;
      this.inList = e.y >= VIEW_TOP && e.y < VIEW_TOP + this.viewH;
      this.vel = 0;
      this.scrollTarget = null;
    } else if (e.id === this.dragId) {
      if (e.type === 'move') {
        if (this.inList && !this.dragging && Math.abs(e.y - this.dragY0) >= TAP_SLOP) {
          this.dragging = true;
          // The press is a scroll now: whatever button it started on lets go.
          this.menu.pointer({ ...e, type: 'cancel' });
        }
        if (this.dragging) {
          const before = this.scroll;
          this.setScroll(this.dragScroll0 - (e.y - this.dragY0));
          // Per 60 Hz frame, smoothed: enough for a short coast after the finger lifts.
          this.vel = this.vel * 0.5 + (this.scroll - before) * 60 * 0.5;
          return;
        }
      } else {
        this.dragId = -1;
        if (this.dragging) {
          this.dragging = false;
          return;
        }
      }
    }
    super.onPointer(e);
  }

  // Focus moves by card, not by where the (clipped, scrolled) item rects happen to be.
  protected override nav(dx: number, dy: number): void {
    const id = this.menu.focused?.id;
    const cur = this.slots.find((s) => s.item.id === id);
    const to = courseNav(this.cards, cur?.row ?? this.cards.length, cur?.col ?? 0, dx, dy);
    const slot = this.slots.find((s) => s.row === to.row && s.col === to.col);
    this.menu.focusId(slot?.item.id ?? 'back', true);
    if (slot) {
      const target = scrollToShow(this.scrollTarget ?? this.scroll, slot.card, this.viewH);
      this.scrollTarget = Math.min(this.maxScroll, Math.max(0, target));
      this.vel = 0;
    }
  }

  protected activate(it: MenuItem): void {
    if (this.leaving) return;
    if (it.id === 'back') {
      this.back();
      return;
    }
    const slot = this.slots.find((s) => s.item === it);
    if (!slot) return;
    if (slot.btn.state === 'locked') {
      sfx('ui_back');
      this.shakeUnit = slot.card.unit;
      this.shakeT = SHAKE_TIME;
      return;
    }
    sfx('ui_confirm');
    this.leaving = true;
    this.later(() => flow.launch({ lessonId: it.id }));
  }

  protected override back(): void {
    if (this.leaving) return;
    this.leaving = true;
    sfx('ui_back');
    this.later(() => flow.title());
  }

  private drawCard(r: Renderer, card: CourseCard, y: number): void {
    const shaking = this.shakeT > 0 && this.shakeUnit === card.unit;
    const x = CARD_X + (shaking ? Math.round(Math.sin(this.shakeT * 70) * 2) : 0);
    drawPanel(r, x, y, CARD_W, card.h);
    if (card.unit > 0) {
      const open = card.buttons.some((b) => b.state !== 'locked');
      r.sprite(`chip_u${card.unit}`, x + 15, y + 14, { frame: card.chipEarned ? 0 : 1 });
      r.text(`UNIT ${card.unit}`, x + 28, y + 5, { font: 'small', color: open ? GOLD : DIM });
      r.text(card.title, x + 28, y + 13, { color: open ? TEXT : DIM });
    }
    const box = this.box;
    for (const b of card.buttons) {
      box.x = x + b.x;
      box.y = y + b.y;
      box.w = b.w;
      box.h = b.h;
      const o = { focused: this.focused(b.id), pressed: this.pressed(b.id), t: this.t };
      if (card.unit === 0) {
        drawButton(r, box, b.label, { ...o, tone: 'hit', value: `${card.due} DUE` });
      } else if (b.state === 'locked') {
        drawButton(r, box, b.label, { ...o, disabled: true });
        r.sprite('icon_lock', box.x + 8, box.y + b.h / 2);
        // A disabled button draws no cursor of its own, and focus still has to show.
        if (o.focused) drawCursor(r, box.x, box.y + b.h / 2, this.t);
      } else if (b.state === 'done') {
        drawButton(r, box, b.label, o);
        const tx = box.x + b.w - 12;
        const ty = box.y + 7 + (o.pressed ? 1 : 0);
        TICK.forEach((row, j) => {
          for (let i = 0; i < row.length; i++) {
            if (row[i] === '#') r.rect(tx + i, ty + j, 1, 2, j === 0 ? BRASS.hot : BRASS.light);
          }
        });
      } else {
        drawButton(r, box, b.label, { ...o, tone: 'hit' });
      }
    }
  }

  protected draw(r: Renderer): void {
    const w = r.width;
    drawBigText(r, 'THE COURSE', w / 2, 13, 2, BANDS_BRASS);
    const top = VIEW_TOP;
    const s0 = Math.round(this.scroll);
    const ctx = r.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, w, this.viewH);
    ctx.clip();
    for (const card of this.cards) {
      const y = top + card.y - s0;
      if (y + card.h < top || y > top + this.viewH) continue;
      this.drawCard(r, card, y);
    }
    ctx.restore();
    // The list slides under these two edges.
    r.rect(0, top - 1, w, 1, SHADE);
    r.rect(0, top + this.viewH, w, 1, SHADE);
    if (this.maxScroll > 0) {
      const total = this.maxScroll + this.viewH;
      const bh = Math.max(12, Math.round((this.viewH * this.viewH) / total));
      const by = top + Math.round(((this.viewH - bh) * s0) / this.maxScroll);
      r.rect(w - 3, by, 2, bh, BRASS.dark);
    }
    drawButton(r, this.backItem, 'BACK', {
      focused: this.focused('back'),
      pressed: this.pressed('back'),
      t: this.t,
    });
  }
}
