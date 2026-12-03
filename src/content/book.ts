// "The book": basic strategy for the rules in rules.ts (six decks, dealer stands on soft
// 17, double after split, no surrender). docs/design.md → "The book" is the same table.
// Pure: no world, no rng. Everything that grades a decision goes through here.
import type { Action, Card } from '../sim/types';
import { handTotal, rankValue } from './rules';

/** H hit · S stand · D double, else hit · d double, else stand · P split. */
export type BookCode = 'H' | 'S' | 'D' | 'd' | 'P';

export interface BookRow {
  /** Stable short id: H8..H17, S13..S20, P2..P10, PA. */
  id: string;
  group: 'hard' | 'soft' | 'pair';
  /** For the chart's row header, e.g. "12", "A,7", "8,8". */
  label: string;
  /** For Vig and toasts, e.g. "HARD 12", "SOFT 18", "PAIR OF 8S". */
  name: string;
  /** One code per dealer upcard: 2 3 4 5 6 7 8 9 T A. */
  codes: string;
}

export const BOOK_ROWS: readonly BookRow[] = [
  { id: 'H8', group: 'hard', label: '5-8', name: 'HARD 8 OR LESS', codes: 'HHHHHHHHHH' },
  { id: 'H9', group: 'hard', label: '9', name: 'HARD 9', codes: 'HDDDDHHHHH' },
  { id: 'H10', group: 'hard', label: '10', name: 'HARD 10', codes: 'DDDDDDDDHH' },
  { id: 'H11', group: 'hard', label: '11', name: 'HARD 11', codes: 'DDDDDDDDDH' },
  { id: 'H12', group: 'hard', label: '12', name: 'HARD 12', codes: 'HHSSSHHHHH' },
  { id: 'H13', group: 'hard', label: '13', name: 'HARD 13', codes: 'SSSSSHHHHH' },
  { id: 'H14', group: 'hard', label: '14', name: 'HARD 14', codes: 'SSSSSHHHHH' },
  { id: 'H15', group: 'hard', label: '15', name: 'HARD 15', codes: 'SSSSSHHHHH' },
  { id: 'H16', group: 'hard', label: '16', name: 'HARD 16', codes: 'SSSSSHHHHH' },
  { id: 'H17', group: 'hard', label: '17+', name: 'HARD 17 OR MORE', codes: 'SSSSSSSSSS' },
  { id: 'S13', group: 'soft', label: 'A,2', name: 'SOFT 13', codes: 'HHHDDHHHHH' },
  { id: 'S14', group: 'soft', label: 'A,3', name: 'SOFT 14', codes: 'HHHDDHHHHH' },
  { id: 'S15', group: 'soft', label: 'A,4', name: 'SOFT 15', codes: 'HHDDDHHHHH' },
  { id: 'S16', group: 'soft', label: 'A,5', name: 'SOFT 16', codes: 'HHDDDHHHHH' },
  { id: 'S17', group: 'soft', label: 'A,6', name: 'SOFT 17', codes: 'HDDDDHHHHH' },
  { id: 'S18', group: 'soft', label: 'A,7', name: 'SOFT 18', codes: 'SddddSSHHH' },
  { id: 'S19', group: 'soft', label: 'A,8', name: 'SOFT 19', codes: 'SSSSSSSSSS' },
  { id: 'S20', group: 'soft', label: 'A,9', name: 'SOFT 20', codes: 'SSSSSSSSSS' },
  { id: 'P2', group: 'pair', label: '2,2', name: 'PAIR OF 2S', codes: 'PPPPPPHHHH' },
  { id: 'P3', group: 'pair', label: '3,3', name: 'PAIR OF 3S', codes: 'PPPPPPHHHH' },
  { id: 'P4', group: 'pair', label: '4,4', name: 'PAIR OF 4S', codes: 'HHHPPHHHHH' },
  { id: 'P5', group: 'pair', label: '5,5', name: 'PAIR OF 5S', codes: 'DDDDDDDDHH' },
  { id: 'P6', group: 'pair', label: '6,6', name: 'PAIR OF 6S', codes: 'PPPPPHHHHH' },
  { id: 'P7', group: 'pair', label: '7,7', name: 'PAIR OF 7S', codes: 'PPPPPPHHHH' },
  { id: 'P8', group: 'pair', label: '8,8', name: 'PAIR OF 8S', codes: 'PPPPPPPPPP' },
  { id: 'P9', group: 'pair', label: '9,9', name: 'PAIR OF 9S', codes: 'PPPPPSPPSS' },
  { id: 'P10', group: 'pair', label: 'T,T', name: 'PAIR OF TENS', codes: 'SSSSSSSSSS' },
  { id: 'PA', group: 'pair', label: 'A,A', name: 'PAIR OF ACES', codes: 'PPPPPPPPPP' },
];

export const ROW_COUNT = BOOK_ROWS.length;
export const COL_COUNT = 10;
export const CELL_COUNT = ROW_COUNT * COL_COUNT;
/** "Never take insurance": the one item that is not a chart cell. */
export const INSURANCE_ITEM = CELL_COUNT;
export const ITEM_COUNT = CELL_COUNT + 1;
/** The book's answer to the insurance item: the one answer that is not a chart cell. */
export const INSURANCE_ANSWER = 'noInsure' as const;

/** Column headers, left to right. */
export const COL_LABELS: readonly string[] = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'A'];

export const ROW_HARD_FIRST = 0;
export const ROW_SOFT_FIRST = 10;
export const ROW_PAIR_FIRST = 18;

/** Row index for a row id ("H16"); -1 if unknown. */
export function rowIndex(id: string): number {
  return BOOK_ROWS.findIndex((r) => r.id === id);
}

/** Column for a dealer upcard rank (1..13): 2..9 → 0..7, tens → 8, ace → 9. */
export function colOf(upRank: number): number {
  const v = rankValue(upRank);
  return v === 1 ? 9 : v - 2;
}

export function cellId(row: number, col: number): number {
  return row * COL_COUNT + col;
}
export function rowOfCell(cell: number): number {
  return Math.floor(cell / COL_COUNT);
}
export function colOfCell(cell: number): number {
  return cell % COL_COUNT;
}

/** The chart row a hand is graded on. `canSplit`: a split is legal right now. */
export function rowOf(cards: readonly Card[], canSplit: boolean): number {
  if (canSplit && cards.length === 2) {
    const v = rankValue((cards[0] as Card).rank);
    if (v === rankValue((cards[1] as Card).rank)) {
      return v === 1 ? ROW_PAIR_FIRST + 9 : ROW_PAIR_FIRST + v - 2;
    }
  }
  const { total, soft } = handTotal(cards);
  // Soft 12 (two aces that can't be split) and soft 21 never reach a decision; clamp anyway.
  if (soft) return ROW_SOFT_FIRST + Math.min(7, Math.max(0, total - 13));
  return ROW_HARD_FIRST + Math.min(9, Math.max(0, total - 8));
}

/** The cell a decision is graded on. */
export function cellOf(cards: readonly Card[], upRank: number, canSplit: boolean): number {
  return cellId(rowOf(cards, canSplit), colOf(upRank));
}

export function codeOf(cell: number): BookCode {
  return (BOOK_ROWS[rowOfCell(cell)] as BookRow).codes[colOfCell(cell)] as BookCode;
}

/** The book's play for a cell, given what is legal. */
export function bookAction(cell: number, canDouble: boolean): Action {
  const code = codeOf(cell);
  if (code === 'H') return 'hit';
  if (code === 'S') return 'stand';
  if (code === 'P') return 'split';
  if (canDouble) return 'double';
  return code === 'D' ? 'hit' : 'stand';
}

/** "HARD 16 VS 10", "PAIR OF 8S VS A", "INSURANCE". */
export function itemName(item: number): string {
  if (item === INSURANCE_ITEM) return 'INSURANCE';
  const col = COL_LABELS[colOfCell(item)] as string;
  return `${(BOOK_ROWS[rowOfCell(item)] as BookRow).name} VS ${col === 'T' ? '10' : col}`;
}

/** Every cell id of the given rows. */
export function cellsOfRows(rows: readonly number[]): number[] {
  const out: number[] = [];
  for (const row of rows) for (let c = 0; c < COL_COUNT; c++) out.push(cellId(row, c));
  return out;
}
