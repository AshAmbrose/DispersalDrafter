'use client';

import { useState, useEffect } from 'react';
import { Input } from "@/components/ui/input";
import { Edit2 } from "lucide-react";
import { useDraft } from '@/components/DraftProvider';
import { Team } from '@/lib/types';

export function EditableTeamName({ team }: { team: Team }) {
  const { updateTeamName } = useDraft();
  const [isEditing, setIsEditing] = useState(false);
  const [value, setValue] = useState(team.name);

  useEffect(() => {
    setValue(team.name);
  }, [team.name]);

  const handleBlur = () => {
    setIsEditing(false);
    if (value !== team.name && value.trim() !== '') {
      updateTeamName(team.id, value);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleBlur();
    }
  };

  if (isEditing) {
    return (
      <Input
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className="h-8 font-semibold liquid-glass-input text-slate-900 text-xs max-w-[220px]"
      />
    );
  }

  return (
    <div 
      className="flex items-center gap-2 group cursor-pointer hover:bg-slate-100/80 px-2 py-1 rounded-lg transition-colors inline-flex"
      onClick={() => setIsEditing(true)}
      title="Click to rename team"
    >
      <span className="font-semibold text-slate-900 text-xs">{team.name}</span>
      <Edit2 className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
    </div>
  );
}
