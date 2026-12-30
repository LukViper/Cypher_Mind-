import { generatePassword, type VaultEntrySecret, type VaultStoredEntry } from '@cypher-mind/shared';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { CLIPBOARD_CLEAR_SECONDS, copySecret } from '../native';
import { Button, Card, colors, Copy, Field, Row, styles, Toggle } from '../ui';

export function newPassword(): string {
  return generatePassword({ length: 20, uppercase: true, lowercase: true, numbers: true, symbols: true, excludeAmbiguous: true }).value;
}

export function useCopy() {
  const [status, setStatus] = useState<string | null>(null);
  const copy = async (label: string, value: string) => {
    try {
      await copySecret(value);
      setStatus(`${label} copied. The clipboard clears in ${CLIPBOARD_CLEAR_SECONDS} seconds.`);
    } catch {
      setStatus('Unable to copy to the clipboard.');
    }
  };
  return { status, copy };
}

export function VaultList({
  entries,
  onOpen,
  onAdd,
  onLock,
}: {
  entries: VaultStoredEntry[];
  onOpen: (id: string) => void;
  onAdd: () => void;
  onLock: () => void;
}) {
  const [query, setQuery] = useState('');
  const [trash, setTrash] = useState(false);
  const needle = query.trim().toLowerCase();
  const live = entries.filter((entry) => !entry.deleted_flag);
  const visible = entries
    .filter((entry) => entry.deleted_flag === trash)
    .filter((entry) =>
      [entry.title, entry.username, entry.url, entry.notes, ...(entry.tags ?? [])].join(' ').toLowerCase().includes(needle),
    )
    .sort((a, b) => Number(b.favourite) - Number(a.favourite) || a.title.localeCompare(b.title));

  return (
    <>
      <Copy>
        {live.length} saved {live.length === 1 ? 'credential' : 'credentials'}
      </Copy>
      <Row>
        <Button grow label="Add credential" onPress={onAdd} />
        <Button grow kind="secondary" label="Lock vault" onPress={onLock} />
      </Row>
      <Field label="Search" placeholder="Name, username, tag, or note" value={query} onChangeText={setQuery} />
      <Toggle label="Show deleted" value={trash} onChange={setTrash} />
      <Card>
        {visible.length === 0 ? (
          <Copy>{needle ? 'Nothing matches that search.' : trash ? 'No deleted credentials.' : 'This vault is empty. Add your first credential.'}</Copy>
        ) : (
          visible.map((entry) => (
            <Pressable
              key={entry.id}
              accessibilityRole="button"
              accessibilityLabel={`Open ${entry.title}`}
              onPress={() => onOpen(entry.id)}
              style={({ pressed }) => [styles.entry, pressed && { opacity: 0.6 }]}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{entry.title.slice(0, 1).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.entryTitle} numberOfLines={1}>
                  {entry.favourite ? '★ ' : ''}
                  {entry.title}
                </Text>
                <Text style={[styles.copy, { color: colors.faint }]} numberOfLines={1}>
                  {[entry.username, ...(entry.tags ?? [])].filter(Boolean).join(' · ') || 'No username'}
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </Card>
    </>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Text style={mono ? styles.mono : styles.value}>{value}</Text>
    </View>
  );
}

export function EntryDetail({
  entry,
  busy,
  onBack,
  onEdit,
  onChange,
}: {
  entry: VaultStoredEntry;
  busy: boolean;
  onBack: () => void;
  onEdit: () => void;
  onChange: (patch: Partial<VaultStoredEntry>) => void;
}) {
  const [shown, setShown] = useState(false);
  const { status, copy } = useCopy();

  if (entry.deleted_flag) {
    return (
      <Card title={entry.title}>
        <Copy>This credential is in the deleted list.</Copy>
        <Button label="Restore" busy={busy} onPress={() => onChange({ deleted_flag: false })} />
        <Button kind="ghost" label="Back" onPress={onBack} />
      </Card>
    );
  }

  return (
    <>
      <Card title={entry.title}>
        {entry.username ? (
          <>
            <Detail label="Username" value={entry.username} />
            <Button kind="secondary" label="Copy username" onPress={() => copy('Username', entry.username)} />
          </>
        ) : null}
        <Detail label="Password" mono value={shown ? entry.password : '••••••••••••'} />
        <Row>
          <Button grow kind="secondary" label={shown ? 'Hide' : 'Reveal'} onPress={() => setShown(!shown)} />
          <Button grow label="Copy password" onPress={() => copy('Password', entry.password)} />
        </Row>
        {status ? <Copy tone="ok">{status}</Copy> : null}
        {entry.url ? <Detail label="Website" value={entry.url} /> : null}
        {entry.tags?.length ? <Detail label="Tags" value={entry.tags.join(', ')} /> : null}
        {entry.customFields?.map((field, index) => (
          <Detail key={index} label={field.label} value={field.value} />
        ))}
        {entry.notes ? <Detail label="Notes" value={entry.notes} /> : null}
      </Card>
      <Row>
        <Button grow kind="secondary" label="Edit" onPress={onEdit} />
        <Button
          grow
          kind="secondary"
          disabled={busy}
          label={entry.favourite ? 'Unfavourite' : 'Favourite'}
          onPress={() => onChange({ favourite: !entry.favourite })}
        />
      </Row>
      <Button
        kind="danger"
        label="Delete"
        disabled={busy}
        onPress={() =>
          Alert.alert('Delete credential?', `${entry.title} moves to the deleted list.`, [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => {
                onChange({ deleted_flag: true });
                onBack();
              },
            },
          ])
        }
      />
      <Button kind="ghost" label="Back" onPress={onBack} />
    </>
  );
}

export function EntryForm({
  initial,
  busy,
  onCancel,
  onSave,
}: {
  initial?: VaultStoredEntry;
  busy: boolean;
  onCancel: () => void;
  onSave: (secret: VaultEntrySecret, favourite: boolean) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [username, setUsername] = useState(initial?.username ?? '');
  const [password, setPassword] = useState(initial?.password ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [tags, setTags] = useState((initial?.tags ?? []).join(', '));
  const [custom, setCustom] = useState((initial?.customFields ?? []).map((f) => `${f.label}: ${f.value}`).join('\n'));
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [favourite, setFavourite] = useState(initial?.favourite ?? false);
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!title.trim() || !password) {
      setError('Enter a name and a password.');
      return;
    }
    setError(null);
    onSave(
      {
        title: title.trim(),
        username: username.trim(),
        password,
        url: url.trim(),
        notes,
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
        customFields: custom
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const [label, ...rest] = line.split(':');
            return { label: label.trim(), value: rest.join(':').trim() };
          }),
      },
      favourite,
    );
  };

  return (
    <Card title={initial ? 'Edit credential' : 'New credential'}>
      <Field label="Name" value={title} onChangeText={setTitle} autoCapitalize="words" />
      <Field label="Username" value={username} onChangeText={setUsername} />
      <Field label="Password" secret value={password} onChangeText={setPassword} />
      <Button kind="secondary" label="Generate password" onPress={() => setPassword(newPassword())} />
      <Field label="Website" value={url} onChangeText={setUrl} keyboardType="url" />
      <Field label="Tags" placeholder="work, email" value={tags} onChangeText={setTags} />
      <Field label="Custom fields" placeholder="Label: value" multiline value={custom} onChangeText={setCustom} />
      <Field label="Notes" multiline value={notes} onChangeText={setNotes} autoCapitalize="sentences" />
      <Toggle label="Favourite" value={favourite} onChange={setFavourite} />
      {error ? <Copy tone="error">{error}</Copy> : null}
      <Button label="Save credential" busy={busy} onPress={submit} />
      <Button kind="ghost" label="Cancel" onPress={onCancel} />
    </Card>
  );
}
