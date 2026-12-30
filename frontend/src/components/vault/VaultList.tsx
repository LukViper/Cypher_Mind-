import type { VaultEntry } from '../../types';
import VaultEntryCard from './VaultEntryCard';

interface VaultListProps {
  entries: VaultEntry[];
  selectedId?: string;
  onSelect: (entry: VaultEntry) => void;
}

export default function VaultList({ entries, selectedId, onSelect }: VaultListProps) {
  if (entries.length === 0) {
    return (
      <section className="rounded-3xl border border-dashed border-white/15 p-8 text-center text-sm text-mist-200">
        No entries match this view. Add a credential to get started.
      </section>
    );
  }

  return (
    <section className="space-y-3">
      {entries.map((entry) => (
        <VaultEntryCard key={entry.id} entry={entry} selected={entry.id === selectedId} onSelect={onSelect} />
      ))}
    </section>
  );
}
