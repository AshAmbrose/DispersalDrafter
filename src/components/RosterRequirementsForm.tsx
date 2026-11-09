'use client';

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Shield, Sliders } from "lucide-react";
import { Position, RosterRequirements } from '@/lib/types';

export function RosterRequirementsForm({
  value,
  onChange
}: {
  value: RosterRequirements;
  onChange: (val: RosterRequirements) => void;
}) {
  const totalStarters = Object.values(value.starters || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
  const totalCap = totalStarters + 18;

  const handleStarterChange = (field: keyof RosterRequirements['starters'], num: number) => {
    onChange({
      ...value,
      starters: {
        ...value.starters,
        [field]: Math.max(0, num)
      }
    });
  };

  const handleMaxChange = (field: keyof RosterRequirements['maxPerPosition'], rawVal: string) => {
    const parsed = rawVal === '' ? null : parseInt(rawVal);
    onChange({
      ...value,
      maxPerPosition: {
        ...value.maxPerPosition,
        [field]: isNaN(parsed as any) || parsed === null ? null : Math.max(0, parsed)
      }
    });
  };

  const applyPreset = (preset: 'superflex' | 'standard' | 'deep' | 'nocaps') => {
    if (preset === 'superflex') {
      onChange({
        starters: { qb: 1, rb: 2, wr: 2, te: 1, flex: 2, superflex: 1, def: 1 },
        maxPerPosition: { qb: 4, rb: 8, wr: 10, te: 4, def: 2, pick: null }
      });
    } else if (preset === 'standard') {
      onChange({
        starters: { qb: 1, rb: 2, wr: 3, te: 1, flex: 1, superflex: 0, def: 1 },
        maxPerPosition: { qb: 3, rb: 8, wr: 10, te: 4, def: 2, pick: null }
      });
    } else if (preset === 'deep') {
      onChange({
        starters: { qb: 2, rb: 3, wr: 3, te: 2, flex: 1, superflex: 0, def: 0 },
        maxPerPosition: { qb: 5, rb: 10, wr: 12, te: 5, def: null, pick: null }
      });
    } else if (preset === 'nocaps') {
      onChange({
        ...value,
        maxPerPosition: { qb: null, rb: null, wr: null, te: null, def: null, pick: null }
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Presets Row */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mr-1">Presets:</span>
        <button
          type="button"
          onClick={() => applyPreset('superflex')}
          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 transition-colors"
        >
          Superflex (10 Starters)
        </button>
        <button
          type="button"
          onClick={() => applyPreset('standard')}
          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200 transition-colors"
        >
          Standard 1QB (9 Starters)
        </button>
        <button
          type="button"
          onClick={() => applyPreset('deep')}
          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-800 border border-slate-200 hover:bg-slate-200 transition-colors"
        >
          Deep Dynasty (11 Starters)
        </button>
        <button
          type="button"
          onClick={() => applyPreset('nocaps')}
          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 transition-colors"
        >
          No Caps
        </button>
      </div>

      {/* Starting Lineup Allocation */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
            <Sliders className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span>Starting Roster Slots</span>
          </div>
          <span className="font-mono text-xs font-bold text-sky-700 bg-white px-2 py-0.5 rounded-md border border-slate-200 shadow-2xs">
            {totalStarters} Starters + 18 Bench = {totalCap} Max
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {[
            { key: 'qb', label: 'QB' },
            { key: 'rb', label: 'RB' },
            { key: 'wr', label: 'WR' },
            { key: 'te', label: 'TE' },
            { key: 'flex', label: 'FLEX' },
            { key: 'superflex', label: 'SUPERFLEX' },
            { key: 'def', label: 'DEF' },
          ].map(({ key, label }) => (
            <div key={key} className="space-y-1">
              <Label className="text-[10px] font-bold text-slate-600 uppercase tracking-tight block truncate" title={label}>
                {label}
              </Label>
              <Input
                type="number"
                min={0}
                max={10}
                value={value.starters[key as keyof typeof value.starters] ?? 0}
                onChange={(e) => handleStarterChange(key as keyof typeof value.starters, parseInt(e.target.value) || 0)}
                className="h-8 text-xs font-mono font-bold text-center bg-white border-slate-200 rounded-lg text-slate-900"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Positional Maximum Limits (Draft Blocking Caps) */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
            <Shield className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span>Position Maximum Caps (Enforced on Draft)</span>
          </div>
          <span className="text-[10px] text-slate-500 font-medium">Leave blank for unlimited</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {[
            { key: 'qb', label: 'Max QB' },
            { key: 'rb', label: 'Max RB' },
            { key: 'wr', label: 'Max WR' },
            { key: 'te', label: 'Max TE' },
            { key: 'def', label: 'Max DEF' },
            { key: 'pick', label: 'Max Picks' },
          ].map(({ key, label }) => {
            const rawVal = value.maxPerPosition[key as keyof typeof value.maxPerPosition];
            return (
              <div key={key} className="space-y-1">
                <Label className="text-[10px] font-bold text-slate-600 uppercase tracking-tight block truncate">
                  {label}
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  placeholder="∞ (None)"
                  value={rawVal ?? ''}
                  onChange={(e) => handleMaxChange(key as keyof typeof value.maxPerPosition, e.target.value)}
                  className="h-8 text-xs font-mono font-bold text-center bg-white border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 placeholder:font-normal"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
