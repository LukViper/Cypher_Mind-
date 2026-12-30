import {
  createMnemonicPassword,
  createMnemonicSession,
  regenerateQuestions,
  regenerateThemes,
  serializeMnemonicRecipe,
  type MnemonicPasswordResult,
  type ThemeDefinition,
} from '@cypher-mind/shared';
import { FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { useVault } from '../../providers/VaultProvider';
import { copyWithAutoClear } from '../../utils/clipboard';

function clearSensitive(
  setAnswers: (value: string[]) => void,
  setCreated: (value: MnemonicPasswordResult | null) => void,
) {
  setAnswers(['', '', '']);
  setCreated(null);
}

export default function MnemonicPage() {
  const { createEntry } = useVault();
  const navigate = useNavigate();
  const initial = useMemo(() => createMnemonicSession(), []);
  const [themes, setThemes] = useState<ThemeDefinition[]>(initial.themes);
  const [questions, setQuestions] = useState<string[]>(initial.questions);
  const [answers, setAnswers] = useState<string[]>(['', '', '']);
  const [enhanceLocally, setEnhanceLocally] = useState(false);
  const [created, setCreated] = useState<MnemonicPasswordResult | null>(null);
  const [name, setName] = useState('');
  const [storeRecipe, setStoreRecipe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const createFromMnemonic = () => {
    setError(null);
    try {
      setCreated(createMnemonicPassword({ themes, questions, answers }, { enhanceLocally }));
    } catch (err) {
      setCreated(null);
      setError(err instanceof Error ? err.message : 'Unable to create the password');
    }
  };

  const resetThemes = () => {
    const next = regenerateThemes();
    setThemes(next.themes);
    setQuestions(next.questions);
    setAnswers(['', '', '']);
    setCreated(null);
    setError(null);
  };

  const onSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!created) {
      setError('Create the mnemonic password before saving.');
      return;
    }
    if (!name.trim()) {
      setError('Give this credential a custom name.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await createEntry(
        {
          title: name.trim(),
          username: '',
          password: created.password.value,
          notes: storeRecipe
            ? [
                'CM-MNEMONIC-v1 reconstruction recipe. Personal answers are not stored.',
                serializeMnemonicRecipe(created.recipe),
                created.mapping.map((item) => `${item.theme}: ${item.segment}`).join('\n'),
              ].join('\n')
            : '',
        },
        { category: 'login' },
      );
      clearSensitive(setAnswers, setCreated);
      setName('');
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save credential');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.2em] text-accent-blue">Mnemonic password</p>
        <h1 className="font-display text-3xl text-white">Create a password from a mnemonic</h1>
        <p className="mt-2 max-w-2xl text-sm text-mist-200">
          Your answers become a story. The password is built from that story and a fresh random recipe. The mnemonic
          helps you remember the password. The answers themselves are not secret entropy.
        </p>
      </div>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl text-white">1. Selected themes</h2>
          <Button variant="secondary" onClick={resetThemes}>
            Regenerate themes
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {themes.map((theme) => (
            <span key={theme.id} className="rounded-full bg-accent-violet/20 px-3 py-1 text-sm text-white">
              {theme.label}
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl text-white">2. Personal associations</h2>
          <Button
            variant="secondary"
            onClick={() => {
              setQuestions(regenerateQuestions(themes));
              setCreated(null);
            }}
          >
            New questions
          </Button>
        </div>
        <div className="mt-4 space-y-4">
          {questions.map((question, index) => (
            <Field key={`${themes[index].id}-${question}`} label={question}>
              <TextInput
                value={answers[index]}
                onChange={(event) => {
                  const next = [...answers];
                  next[index] = event.target.value;
                  setAnswers(next);
                  setCreated(null);
                }}
                placeholder="Answer with a personal association."
                required
              />
            </Field>
          ))}
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm text-mist-200">
          <input
            type="checkbox"
            checked={enhanceLocally}
            onChange={(event) => setEnhanceLocally(event.target.checked)}
          />
          Keep phrasing on this device. Answers are never sent to an external AI.
        </label>
      </section>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl text-white">3. Mnemonic story and password</h2>
          <Button onClick={createFromMnemonic}>{created ? 'Regenerate mnemonic and password' : 'Create password'}</Button>
        </div>
        {created ? (
          <div className="mt-4 space-y-4">
            <div>
              <p className="text-xs uppercase tracking-wide text-accent-blue">Connected mnemonic story</p>
              <p className="mt-2 text-lg text-white">{created.suggestion.phrase}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-accent-blue">How the mnemonic maps to the password</p>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {created.mapping.map((item) => (
                  <div key={item.theme} className="rounded-2xl border border-white/10 bg-charcoal-800 p-3">
                    <p className="text-xs uppercase tracking-wide text-accent-blue">{item.theme}</p>
                    <p className="mt-1 text-white">{item.answer}</p>
                    <p className="mt-2 font-mono text-sm text-mist-200">{item.segment}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-sm text-mist-200">
                Seal: {created.recipe.number}
                {created.recipe.symbol}
              </p>
            </div>
            <pre className="whitespace-pre-wrap rounded-xl bg-charcoal-800 p-3 text-sm text-mist-200">
              {created.suggestion.recallPattern}
            </pre>
            <pre className="whitespace-pre-wrap rounded-xl bg-charcoal-800 p-3 text-sm text-mist-200">
              {created.construction}
            </pre>
            <div>
              <p className="text-xs uppercase tracking-wide text-accent-blue">Actual generated password</p>
              <p className="mt-2 break-all rounded-xl bg-charcoal-800 px-3 py-2 font-mono text-sm">
                {created.password.value}
              </p>
              <p className="mt-2 text-sm text-mist-200">
                Entropy: {created.password.entropyBits.toFixed(1)} bits · Strength: {created.password.strength}
              </p>
              <p className="mt-2 text-sm text-accent-blue">{created.entropyDisclaimer}</p>
            </div>
            <Button
              variant="ghost"
              onClick={async () => {
                await copyWithAutoClear(created.password.value);
                setCopied(true);
              }}
            >
              {copied ? 'Copied' : 'Copy password'}
            </Button>
          </div>
        ) : (
          <p className="mt-3 text-sm text-mist-200">
            Answer all three questions, then create the mnemonic and password together.
          </p>
        )}
        {error && !created ? <p className="mt-3 text-sm text-red-400">{error}</p> : null}
      </section>

      <form className="space-y-4 rounded-3xl border border-white/10 bg-charcoal-900 p-5" onSubmit={onSave}>
        <h2 className="font-display text-xl text-white">4. Save credential</h2>
        <Field label="Custom name">
          <TextInput value={name} onChange={(event) => setName(event.target.value)} placeholder="Blue Planet" required />
        </Field>
        <label className="flex items-center gap-2 text-sm text-mist-200">
          <input type="checkbox" checked={storeRecipe} onChange={(event) => setStoreRecipe(event.target.checked)} />
          Store the encrypted reconstruction recipe in notes. Personal answers are never saved.
        </label>
        {error && created ? <p className="text-sm text-red-400">{error}</p> : null}
        <Button type="submit" disabled={busy || !created}>
          {busy ? 'Saving…' : 'Save encrypted credential'}
        </Button>
      </form>
    </div>
  );
}
