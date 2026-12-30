import {
  createMnemonicPassword,
  createMnemonicSession,
  generatePassphrase,
  generatePassword,
  serializeMnemonicRecipe,
  type GeneratedSecret,
  type MnemonicPasswordResult,
  type VaultEntrySecret,
} from '@cypher-mind/shared';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Copy, Field, Row, styles, Toggle } from '../ui';
import { useCopy } from './EntryScreens';

type Mode = 'password' | 'passphrase' | 'mnemonic';

function generate(mode: Mode, length: number, symbols: boolean): GeneratedSecret {
  return mode === 'passphrase'
    ? generatePassphrase({ wordCount: Math.max(4, Math.round(length / 3)), includeNumber: true })
    : generatePassword({ length, uppercase: true, lowercase: true, numbers: true, symbols, excludeAmbiguous: true });
}

export function GeneratorScreen({ busy, onSave }: { busy: boolean; onSave: (secret: VaultEntrySecret) => void }) {
  const [mode, setMode] = useState<Mode>('password');
  const [length, setLength] = useState(20);
  const [symbols, setSymbols] = useState(true);
  const [secret, setSecret] = useState(() => generate('password', 20, true));
  const [session, setSession] = useState(createMnemonicSession);
  const [created, setCreated] = useState<MnemonicPasswordResult | null>(null);
  const [keepRecipe, setKeepRecipe] = useState(true);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { status, copy } = useCopy();

  const update = (nextMode: Mode, nextLength = length, nextSymbols = symbols) => {
    setMode(nextMode);
    setLength(nextLength);
    setSymbols(nextSymbols);
    setError(null);
    if (nextMode !== 'mnemonic') {
      setSecret(generate(nextMode, nextLength, nextSymbols));
    }
  };

  const createMnemonic = () => {
    try {
      setCreated(createMnemonicPassword(session));
      setError(null);
    } catch (err) {
      setCreated(null);
      setError(err instanceof Error ? err.message : 'Unable to create the password');
    }
  };

  const current = mode === 'mnemonic' ? created?.password : secret;

  const save = () => {
    if (!current) return;
    if (!name.trim()) {
      setError('Give this credential a name.');
      return;
    }
    const notes =
      mode === 'mnemonic' && created && keepRecipe
        ? [
            'CM-MNEMONIC-v1 reconstruction recipe. Personal answers are not stored.',
            serializeMnemonicRecipe(created.recipe),
            created.mapping.map((item) => `${item.theme}: ${item.segment}`).join('\n'),
          ].join('\n')
        : '';
    onSave({ title: name.trim(), username: '', password: current.value, notes });
  };

  return (
    <>
      <Row>
        {(['password', 'passphrase', 'mnemonic'] as Mode[]).map((item) => (
          <Button
            key={item}
            grow
            kind={mode === item ? 'primary' : 'secondary'}
            label={item[0].toUpperCase() + item.slice(1)}
            onPress={() => update(item)}
          />
        ))}
      </Row>

      {mode === 'mnemonic' ? (
        <Card title="Build a memory story">
          <Copy>Answer three questions. Your answers become cues for random words and are never saved.</Copy>
          {session.themes.map((theme, index) => (
            <Field
              key={theme.id}
              label={`${theme.label}: ${session.questions[index]}`}
              value={session.answers[index]}
              autoCapitalize="sentences"
              onChangeText={(value) => {
                setSession({ ...session, answers: session.answers.map((a, i) => (i === index ? value : a)) });
                setCreated(null);
              }}
            />
          ))}
          <Button label={created ? 'Regenerate' : 'Create mnemonic password'} onPress={createMnemonic} />
          <Button
            kind="secondary"
            label="New questions"
            onPress={() => {
              setSession(createMnemonicSession());
              setCreated(null);
            }}
          />
        </Card>
      ) : (
        <Card>
          <Row>
            <Button kind="secondary" label="−" onPress={() => update(mode, Math.max(12, length - 2))} />
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.value}>
                {mode === 'passphrase' ? `${Math.max(4, Math.round(length / 3))} words` : `${length} characters`}
              </Text>
            </View>
            <Button kind="secondary" label="+" onPress={() => update(mode, Math.min(40, length + 2))} />
          </Row>
          {mode === 'password' ? <Toggle label="Include symbols" value={symbols} onChange={(v) => update(mode, length, v)} /> : null}
          <Button kind="secondary" label="Regenerate" onPress={() => update(mode)} />
        </Card>
      )}

      {error ? <Copy tone="error">{error}</Copy> : null}

      {mode === 'mnemonic' && created ? (
        <Card title="Your story">
          <Text style={styles.value}>{created.suggestion.phrase}</Text>
          <Copy>{created.suggestion.recallPattern}</Copy>
          <Copy tone="faint">{created.entropyDisclaimer}</Copy>
          <Toggle label="Keep the recipe in encrypted notes" value={keepRecipe} onChange={setKeepRecipe} />
        </Card>
      ) : null}

      {current ? (
        <Card>
          <Text style={styles.mono}>{current.value}</Text>
          <Copy>
            {current.entropyBits.toFixed(0)} bits · {current.strength}
          </Copy>
          <Button label="Copy" onPress={() => copy('Password', current.value)} />
          {status ? <Copy tone="ok">{status}</Copy> : null}
          <Field label="Save as" placeholder="Credential name" value={name} onChangeText={setName} autoCapitalize="words" />
          <Button kind="secondary" label="Save to vault" busy={busy} onPress={save} />
        </Card>
      ) : null}
    </>
  );
}
