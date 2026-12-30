import { FormEvent, useState } from 'react';
import type { VaultEntry, VaultEntrySecret } from '../../types';
import { VAULT_CATEGORIES } from '../../types';
import Button from '../ui/Button';
import { Field, SelectInput, TextArea, TextInput } from '../ui/Field';
import PasswordGenerator from './PasswordGenerator';

interface VaultEntryFormProps {
  initial?: VaultEntry | null;
  onCancel: () => void;
  onSubmit: (secret: VaultEntrySecret, meta: { category?: string; favourite?: boolean }) => Promise<void>;
}

export default function VaultEntryForm({ initial, onCancel, onSubmit }: VaultEntryFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [username, setUsername] = useState(initial?.username ?? '');
  const [password, setPassword] = useState(initial?.password ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [tags, setTags] = useState((initial?.tags ?? []).join(', '));
  const [customFields, setCustomFields] = useState(
    (initial?.customFields ?? []).map((field) => `${field.label}: ${field.value}`).join('\n'),
  );
  const [category, setCategory] = useState(initial?.category ?? 'login');
  const [favourite, setFavourite] = useState(initial?.favourite ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(
        {
          title,
          username,
          password,
          url,
          notes,
          tags: tags
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
          customFields: customFields
            .split('\n')
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => {
              const [label, ...rest] = line.split(':');
              return { label: label.trim(), value: rest.join(':').trim() };
            }),
        },
        { category, favourite },
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="space-y-4 rounded-3xl border border-white/10 bg-charcoal-900 p-5" onSubmit={handleSubmit}>
      <h2 className="font-display text-2xl text-white">{initial ? 'Edit credential' : 'New credential'}</h2>
      <Field label="Name">
        <TextInput value={title} onChange={(event) => setTitle(event.target.value)} required placeholder="Blue Planet" />
      </Field>
      <Field label="Username or account identifier">
        <TextInput value={username} onChange={(event) => setUsername(event.target.value)} />
      </Field>
      <Field label="Password">
        <TextInput value={password} onChange={(event) => setPassword(event.target.value)} required />
      </Field>
      <PasswordGenerator onUse={setPassword} />
      <Field label="URL">
        <TextInput value={url} onChange={(event) => setUrl(event.target.value)} />
      </Field>
      <Field label="Category">
        <SelectInput value={category ?? 'login'} onChange={(event) => setCategory(event.target.value)}>
          {VAULT_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </SelectInput>
      </Field>
      <Field label="Tags">
        <TextInput value={tags} onChange={(event) => setTags(event.target.value)} placeholder="work, email" />
      </Field>
      <Field label="Custom fields">
        <TextArea
          value={customFields}
          onChange={(event) => setCustomFields(event.target.value)}
          placeholder={'PIN: 1234\nRecovery email: hidden'}
        />
      </Field>
      <Field label="Notes">
        <TextArea value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
      <label className="flex items-center gap-2 text-sm text-mist-200">
        <input type="checkbox" checked={favourite} onChange={(event) => setFavourite(event.target.checked)} />
        Favourite
      </label>
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
