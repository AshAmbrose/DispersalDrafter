import { Position } from '@/lib/types';

/**
 * Tailwind needs full class names at build time, so every variant is spelled out
 * literally here instead of being interpolated from COLOR.
 */
const PILL: Record<Position | 'default', string> = {
  QB: 'text-sky-700 bg-sky-50 border-sky-200',
  RB: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  WR: 'text-amber-800 bg-amber-50 border-amber-200',
  TE: 'text-violet-700 bg-violet-50 border-violet-200',
  DEF: 'text-rose-700 bg-rose-50 border-rose-200',
  PICK: 'text-orange-800 bg-orange-50 border-orange-200',
  default: 'text-slate-700 bg-slate-50 border-slate-200',
};

const TILE: Record<Position | 'default', string> = {
  QB: 'bg-sky-100/60 hover:bg-sky-100/85 border-sky-200/80 text-sky-950',
  RB: 'bg-emerald-100/60 hover:bg-emerald-100/85 border-emerald-200/80 text-emerald-950',
  WR: 'bg-amber-100/60 hover:bg-amber-100/85 border-amber-200/80 text-amber-950',
  TE: 'bg-violet-100/60 hover:bg-violet-100/85 border-violet-200/80 text-violet-950',
  DEF: 'bg-rose-100/60 hover:bg-rose-100/85 border-rose-200/80 text-rose-950',
  PICK: 'bg-orange-100/60 hover:bg-orange-100/85 border-orange-200/80 text-orange-950',
  default: 'bg-slate-100/60 hover:bg-slate-100/85 border-slate-200/80 text-slate-950',
};

const BADGE: Record<Position | 'default', string> = {
  QB: 'text-sky-800 bg-white/80 border-sky-300 shadow-2xs',
  RB: 'text-emerald-800 bg-white/80 border-emerald-300 shadow-2xs',
  WR: 'text-amber-900 bg-white/80 border-amber-300 shadow-2xs',
  TE: 'text-violet-800 bg-white/80 border-violet-300 shadow-2xs',
  DEF: 'text-rose-800 bg-white/80 border-rose-300 shadow-2xs',
  PICK: 'text-orange-900 bg-white/80 border-orange-300 shadow-2xs',
  default: 'text-slate-700 bg-white/80 border-slate-300 shadow-2xs',
};

const pick = (table: Record<Position | 'default', string>, pos: Position) =>
  table[pos in table ? pos : 'default'];

/** Compact pill style (tables, roster views). */
export const getPositionStyle = (pos: Position) => pick(PILL, pos);
/** Draft-board cell background style. */
export const getPositionTileStyle = (pos: Position) => pick(TILE, pos);
/** Draft-board position badge style. */
export const getPositionBadgeStyle = (pos: Position) => pick(BADGE, pos);
