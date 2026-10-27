import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { Position } from "./types"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export const getPositionColor = (pos: Position) => {
  switch (pos) {
    case 'QB': return 'bg-sky-500/10 text-sky-400 border-sky-500/25 shadow-[0_0_12px_rgba(14,165,233,0.12)]';
    case 'RB': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25 shadow-[0_0_12px_rgba(16,185,129,0.12)]';
    case 'WR': return 'bg-amber-500/10 text-amber-400 border-amber-500/25 shadow-[0_0_12px_rgba(245,158,11,0.12)]';
    case 'TE': return 'bg-purple-500/10 text-purple-400 border-purple-500/25 shadow-[0_0_12px_rgba(168,85,247,0.12)]';
    case 'DEF': return 'bg-rose-500/10 text-rose-400 border-rose-500/25 shadow-[0_0_12px_rgba(244,63,94,0.12)]';
    case 'PICK': return 'bg-cyan-500/10 text-cyan-300 border-cyan-500/25 shadow-[0_0_12px_rgba(6,182,212,0.12)]';
    default: return 'bg-white/5 text-slate-300 border-white/10';
  }
};
