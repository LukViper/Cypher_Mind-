import { useState } from 'react';
import type { VaultEntry } from '../../types';
import { copyWithAutoClear } from '../../utils/clipboard';
import { maskSecret } from '../../utils/formatters';
import Button from '../ui/Button';

interface VaultEntryCardProps {
  entry: VaultEntry;
  selected?: boolean;
  onSelect: (entry: VaultEntry) => void;
}

export default function VaultEntryCard({ entry, selected = false, onSelect }: VaultEntryCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      className={`w-full rounded-2xl border p-4 text-left transition ${
        selected ? 'border-accent-violet bg-accent-violet/15' : 'border-white/10 bg-charcoal-900 hover:border-accent-blue/60'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-white">{entry.title}</h3>
          <p className="text-sm text-mist-200">{entry.username || 'No username'}</p>
        </div>
        {entry.favourite ? <span className="text-accent-violet">★</span> : null}
      </div>
      <p className="mt-2 text-xs uppercase tracking-wide text-mist-200/70">
        {entry.category || 'uncategorized'} · {maskSecret(entry.password)}
      </p>
    </button>
  );
}

interface VaultEntryDetailProps {
  entry: VaultEntry;
  onEdit: () => void;
  onDelete: () => void;
  onToggleFavourite: () => void;
}

export function VaultEntryDetail({ entry, onEdit, onDelete, onToggleFavourite }: VaultEntryDetailProps) {
  const [revealed, setRevealed] = useState(false);

  const copy = async (value: string) => {
    if (value) {
      await copyWithAutoClear(value);
    }
  };

  return (
    <article className="rounded-3xl border border-white/10 bg-charcoal-900 p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-white">{entry.title}</h2>
          <p className="text-sm text-mist-200">{entry.category || 'uncategorized'}</p>
        </div>
        <Button variant="ghost" onClick={onToggleFavourite}>
          {entry.favourite ? 'Unfavourite' : 'Favourite'}
        </Button>
      </div>
      <dl className="mt-4 space-y-3 text-sm">
        <div>
          <dt className="text-mist-200/70">Username</dt>
          <dd className="flex items-center justify-between gap-2">
            <span>{entry.username || '—'}</span>
            <Button variant="ghost" onClick={() => copy(entry.username)}>
              Copy
            </Button>
          </dd>
        </div>
        <div>
          <dt className="text-mist-200/70">Password</dt>
          <dd className="flex items-center justify-between gap-2">
            <span className="font-mono">{revealed ? entry.password : maskSecret(entry.password)}</span>
            <div className="flex gap-1">
              <Button variant="ghost" onClick={() => setRevealed((current) => !current)}>
                {revealed ? 'Hide' : 'Reveal'}
              </Button>
              <Button variant="ghost" onClick={() => copy(entry.password)}>
                Copy
              </Button>
            </div>
          </dd>
        </div>
        <div>
          <dt className="text-mist-200/70">URL</dt>
          <dd>{entry.url || '—'}</dd>
        </div>
        <div>
          <dt className="text-mist-200/70">Tags</dt>
          <dd>{entry.tags?.length ? entry.tags.join(', ') : '—'}</dd>
        </div>
        <div>
          <dt className="text-mist-200/70">Custom fields</dt>
          <dd className="whitespace-pre-wrap">
            {entry.customFields?.length
              ? entry.customFields.map((field) => `${field.label}: ${field.value}`).join('\n')
              : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-mist-200/70">Notes</dt>
          <dd className="whitespace-pre-wrap">{entry.notes || '—'}</dd>
        </div>
      </dl>
      <div className="mt-5 flex gap-2">
        <Button onClick={onEdit}>Edit</Button>
        <Button variant="danger" onClick={onDelete}>
          Delete
        </Button>
      </div>
    </article>
  );
}
