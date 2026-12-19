import React, { useState, useRef, useEffect, useImperativeHandle, forwardRef } from 'react';
import { Plus } from 'lucide-react';
import type { Player } from '@/lib/cricket-utils';

interface AutocompleteProps {
  value: string;
  displayValue?: string;
  onChange: (id: string, name?: string) => void;
  placeholder: string;
  players: Player[];
  onAddNewPlayer: (name: string) => Promise<Player> | Player | string;
}

export interface AutocompleteHandle {
  /** Returns the current visible name (typed text). Useful as a fallback when value (id) is empty. */
  getQuery: () => string;
}

const Autocomplete = forwardRef<AutocompleteHandle, AutocompleteProps>(({ value, displayValue, onChange, placeholder, players, onAddNewPlayer }, ref) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const queryRef = useRef('');

  useImperativeHandle(ref, () => ({ getQuery: () => queryRef.current }), []);

  const setQ = (v: string) => { queryRef.current = v; setQuery(v); };

  const handleAdd = async () => {
    const name = query.trim();
    if (!name || isAdding) return;
    setIsAdding(true);
    try {
      const result = await onAddNewPlayer(name);
      const newId = typeof result === 'string' ? result : result.id;
      onChange(newId, typeof result === 'string' ? name : result.name);
      setQ(typeof result === 'string' ? name : result.name);
      setIsOpen(false);
    } finally {
      setIsAdding(false);
    }
  };

  useEffect(() => {
    const player = players.find(p => p.id === value);
    if (player) setQ(player.name);
    else if (displayValue) setQ(displayValue);
    else if (!value) setQ('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, displayValue, players]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        // Auto-bind to existing player if name matches exactly
        const exact = players.find(p => p.name.toLowerCase() === queryRef.current.trim().toLowerCase());
        if (exact && exact.id !== value) onChange(exact.id, exact.name);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, players]);

  const filteredPlayers = query === ''
    ? players
    : players.filter(p => p.name.toLowerCase().includes(query.toLowerCase()));

  const exactMatch = players.find(p => p.name.toLowerCase() === query.trim().toLowerCase());

  return (
    <div ref={wrapperRef} className="relative w-full">
      <input
        type="text"
        className="w-full p-2.5 border border-border rounded-lg focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm bg-card text-foreground transition-all"
        placeholder={placeholder}
        value={query}
        onChange={(e) => {
          const next = e.target.value;
          setQ(next);
          setIsOpen(true);
          const exact = players.find(p => p.name.toLowerCase() === next.trim().toLowerCase());
          if (exact) {
            if (exact.id !== value) onChange(exact.id, exact.name);
          } else if (value) {
            onChange('', next);
          } else {
            onChange('', next);
          }
        }}
        onBlur={() => {
          const exact = players.find(p => p.name.toLowerCase() === queryRef.current.trim().toLowerCase());
          if (exact && exact.id !== value) onChange(exact.id, exact.name);
        }}
        onFocus={() => setIsOpen(true)}
      />
      {isOpen && query && (
        <div className="absolute z-20 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
          {filteredPlayers.map(p => (
            <div key={p.id}
              className="p-2.5 hover:bg-primary/10 cursor-pointer text-sm text-foreground transition-colors"
              onClick={() => { onChange(p.id, p.name); setQ(p.name); setIsOpen(false); }}>
              {p.name}
            </div>
          ))}
          {!exactMatch && query.trim() !== '' && (
            <div
              className="p-2.5 bg-primary/5 text-primary hover:bg-primary/10 cursor-pointer text-sm font-medium flex items-center transition-colors"
              onClick={handleAdd}>
              <Plus size={14} className="mr-1" /> {isAdding ? 'Adding...' : `Add "${query.trim()}"`}
            </div>
          )}
        </div>
      )}
    </div>
  );
});

Autocomplete.displayName = 'Autocomplete';

export default Autocomplete;
