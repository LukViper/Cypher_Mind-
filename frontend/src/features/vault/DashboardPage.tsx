import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PasswordGenerator from '../../components/vault/PasswordGenerator';
import VaultEntryForm from '../../components/vault/VaultEntryForm';
import { VaultEntryDetail } from '../../components/vault/VaultEntryCard';
import VaultList from '../../components/vault/VaultList';
import Button from '../../components/ui/Button';
import { SelectInput, TextInput } from '../../components/ui/Field';
import { useAuth } from '../../providers/AuthProvider';
import { useVault } from '../../providers/VaultProvider';
import type { VaultEntry } from '../../types';
import { VAULT_CATEGORIES } from '../../types';

export default function DashboardPage() {
  const { user } = useAuth();
  const { entries, deletedEntries, createEntry, updateEntry, deleteEntry, restoreEntry, toggleFavourite, lock } =
    useVault();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [selected, setSelected] = useState<VaultEntry | null>(null);
  const [editing, setEditing] = useState<VaultEntry | null | undefined>(undefined);

  const visible = useMemo(() => {
    const source = showDeleted ? deletedEntries : entries;
    return source.filter((entry) => {
      const haystack =
        `${entry.title} ${entry.username} ${entry.url ?? ''} ${entry.notes ?? ''} ${(entry.tags ?? []).join(' ')} ${(entry.customFields ?? [])
          .map((field) => `${field.label} ${field.value}`)
          .join(' ')}`.toLowerCase();
      const matchesQuery = haystack.includes(query.trim().toLowerCase());
      const matchesCategory = category === 'all' || entry.category === category;
      const matchesFavourite = !favouritesOnly || entry.favourite;
      return matchesQuery && matchesCategory && matchesFavourite;
    });
  }, [category, deletedEntries, entries, favouritesOnly, query, showDeleted]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-accent-blue">Vault unlocked</p>
          <h1 className="font-display text-3xl text-white">Hello, {user?.username}</h1>
          <p className="text-sm text-mist-200">{entries.length} saved credentials</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              lock();
              navigate('/unlock');
            }}
          >
            Lock vault
          </Button>
          <Link to="/mnemonic">
            <Button variant="secondary">Mnemonic password</Button>
          </Link>
          <Button onClick={() => setEditing(null)}>Add credential</Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_160px_auto_auto]">
        <TextInput
          placeholder="Search names, usernames, tags, notes"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <SelectInput value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="all">All categories</option>
          {VAULT_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </SelectInput>
        <label className="flex items-center gap-2 text-sm text-mist-200">
          <input type="checkbox" checked={favouritesOnly} onChange={(event) => setFavouritesOnly(event.target.checked)} />
          Favourites
        </label>
        <label className="flex items-center gap-2 text-sm text-mist-200">
          <input type="checkbox" checked={showDeleted} onChange={(event) => setShowDeleted(event.target.checked)} />
          Deleted
        </label>
      </div>

      {editing !== undefined ? (
        <VaultEntryForm
          initial={editing}
          onCancel={() => setEditing(undefined)}
          onSubmit={async (secret, meta) => {
            if (editing) {
              await updateEntry(editing, secret, meta);
              setSelected({
                ...editing,
                ...secret,
                category: meta.category,
                favourite: meta.favourite ?? editing.favourite,
                updated_at: new Date().toISOString(),
                version: editing.version + 1,
              });
            } else {
              await createEntry(secret, meta);
            }
            setEditing(undefined);
          }}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <VaultList entries={visible} selectedId={selected?.id} onSelect={setSelected} />
        <div className="space-y-6">
          {selected ? (
            showDeleted ? (
              <div className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
                <h2 className="font-display text-2xl text-white">{selected.title}</h2>
                <p className="mt-2 text-sm text-mist-200">This entry is in the trash.</p>
                <Button
                  className="mt-4"
                  onClick={async () => {
                    await restoreEntry(selected);
                    setSelected(null);
                  }}
                >
                  Restore
                </Button>
              </div>
            ) : (
              <VaultEntryDetail
                entry={selected}
                onEdit={() => setEditing(selected)}
                onDelete={async () => {
                  await deleteEntry(selected);
                  setSelected(null);
                }}
                onToggleFavourite={async () => {
                  await toggleFavourite(selected);
                  setSelected({ ...selected, favourite: !selected.favourite, version: selected.version + 1 });
                }}
              />
            )
          ) : (
            <PasswordGenerator />
          )}
        </div>
      </div>
    </div>
  );
}
