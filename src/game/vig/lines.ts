// Which line Vig says. Pure: the caller brings the rng and the list of lines it used lately.
import { BOOK_ROWS, COL_LABELS, colOfCell, INSURANCE_ITEM, rowOfCell } from '../../content/book';
import {
  ACTION_PAST,
  ACTION_VERB,
  fillLine,
  OPEN_LINES,
  VIG_LINES,
  type OpenKind,
} from '../../content/vig';
import type { Rng } from '../../engine/rng';
import type { Action, LessonSpec, VigMood } from '../../sim/types';

type Answer = Action | 'insure' | 'noInsure';

/** What a line may be about: the `vigSays` payload, plus the lesson for an opener. */
export interface LineContext {
  /** The lesson, for `open`. Without it the opener comes from the whole `open` list. */
  spec?: Pick<LessonSpec, 'kind' | 'mode'> | undefined;
  item?: number | undefined;
  chosen?: Answer | undefined;
  correct?: Answer | undefined;
  n?: number | undefined;
}

/** How many of a mood's latest lines are kept from coming round again. */
export const RECENT_LINES = 3;

type Vars = Record<string, string>;

const PLACEHOLDER = /\{(\w+)\}/g;

/** The opener group for a lesson: the counting units have their own, by mode. */
export function openKind(spec: Pick<LessonSpec, 'kind' | 'mode'>): OpenKind {
  if (spec.kind === 'review' || spec.kind === 'floor') return spec.kind;
  return spec.mode === 'hands' ? spec.kind : spec.mode;
}

/** `+4`, `0`, `-3`. */
export function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n);
}

/** The values this payload can fill. A placeholder with no value here rules its line out. */
export function lineVars(mood: VigMood, ctx: LineContext): Vars {
  const vars: Vars = {};
  if (ctx.n !== undefined) {
    vars.n = mood === 'count' || mood === 'burn' ? signed(ctx.n) : String(ctx.n);
  }
  if (ctx.chosen !== undefined) vars.did = ACTION_PAST[ctx.chosen];
  if (ctx.correct !== undefined) vars.should = ACTION_VERB[ctx.correct];
  // Insurance has no hand and no upcard worth naming ("INSURANCE AGAINST ACE" reads
  // stiffly), so it gets the lines that only say what was done and what the book says.
  const row = ctx.item === undefined ? undefined : BOOK_ROWS[rowOfCell(ctx.item)];
  if (ctx.item !== undefined && ctx.item !== INSURANCE_ITEM && ctx.item >= 0 && row) {
    const col = COL_LABELS[colOfCell(ctx.item)] as string;
    vars.hand = row.name;
    vars.up = col === 'T' ? '10' : col === 'A' ? 'ACE' : col;
  }
  return vars;
}

function fillable(line: string, vars: Vars): boolean {
  for (const m of line.matchAll(PLACEHOLDER)) {
    if (!Object.hasOwn(vars, m[1] as string)) return false;
  }
  return true;
}

/**
 * The unfilled line for a mood. `recent` is that mood's latest lines (as returned here),
 * newest last: none of them comes back, unless the mood has too few lines to go round,
 * in which case the oldest are allowed again first.
 */
export function pickTemplate(
  mood: VigMood,
  ctx: LineContext,
  rng: Rng,
  recent: readonly string[] = [],
): string {
  const group = mood === 'open' && ctx.spec ? OPEN_LINES[openKind(ctx.spec)] : VIG_LINES[mood];
  const vars = lineVars(mood, ctx);
  const usable = group.filter((line) => fillable(line, vars));
  // A mood whose every line needs a value the payload lacks: say it anyway, unfilled
  // (fillLine leaves the placeholder showing), rather than say nothing.
  const pool = usable.length > 0 ? usable : group;
  for (let from = Math.max(0, recent.length - RECENT_LINES); from <= recent.length; from++) {
    const fresh = pool.filter((line) => !recent.includes(line, from));
    if (fresh.length > 0) return rng.pick(fresh);
  }
  return rng.pick(pool);
}

/** A line for `mood`, placeholders filled. `recent` holds finished lines or unfilled ones. */
export function pickLine(
  mood: VigMood,
  ctx: LineContext,
  rng: Rng,
  recent: readonly string[] = [],
): string {
  const vars = lineVars(mood, ctx);
  // Callers that only keep what was said can pass that: match it back to its template.
  const order = recent
    .map((said) => VIG_LINES[mood].find((l) => l === said || fillLine(l, vars) === said))
    .filter((line): line is string => line !== undefined);
  return fillLine(pickTemplate(mood, ctx, rng, order), vars);
}
