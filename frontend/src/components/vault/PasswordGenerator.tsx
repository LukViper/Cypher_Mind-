import { useCallback, useEffect, useMemo, useState } from 'react';
import { CryptoService } from '../../services/cryptoService';
import { copyWithAutoClear } from '../../utils/clipboard';
import Button from '../ui/Button';

interface PasswordGeneratorProps {
  onUse?: (password: string) => void;
}

const DEFAULT_OPTIONS = {
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: true,
};

export default function PasswordGenerator({ onUse }: PasswordGeneratorProps) {
  const [mode, setMode] = useState<'password' | 'passphrase'>('password');
  const [length, setLength] = useState(20);
  const [wordCount, setWordCount] = useState(6);
  const [uppercase, setUppercase] = useState(true);
  const [lowercase, setLowercase] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeAmbiguous, setExcludeAmbiguous] = useState(true);
  const [secret, setSecret] = useState(() => CryptoService.generatePassword(DEFAULT_OPTIONS));

  const options = useMemo(
    () => ({ length, uppercase, lowercase, numbers, symbols, excludeAmbiguous }),
    [excludeAmbiguous, length, lowercase, numbers, symbols, uppercase],
  );

  const regenerate = useCallback(() => {
    setSecret(
      mode === 'password'
        ? CryptoService.generatePassword(options)
        : CryptoService.generatePassphrase({ wordCount, capitalize: true, includeNumber: numbers }),
    );
  }, [mode, numbers, options, wordCount]);

  useEffect(() => {
    regenerate();
  }, [regenerate]);

  return (
    <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl text-white">Password generator</h2>
        <div className="flex gap-2">
          <Button variant={mode === 'password' ? 'primary' : 'secondary'} onClick={() => setMode('password')}>
            Password
          </Button>
          <Button variant={mode === 'passphrase' ? 'primary' : 'secondary'} onClick={() => setMode('passphrase')}>
            Passphrase
          </Button>
        </div>
      </div>
      <p className="mt-3 break-all rounded-xl bg-charcoal-800 px-3 py-2 font-mono text-sm">{secret.value}</p>
      <p className="mt-2 text-sm text-mist-200">
        Entropy: {secret.entropyBits.toFixed(1)} bits · Strength: {secret.strength}
      </p>
      {mode === 'password' ? (
        <>
          <label className="mt-4 block text-sm text-mist-200">
            Length: {length}
            <input
              className="mt-2 w-full"
              type="range"
              min={8}
              max={64}
              value={length}
              onChange={(event) => setLength(Number(event.target.value))}
            />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-mist-200">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={uppercase} onChange={(event) => setUppercase(event.target.checked)} /> Uppercase
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={lowercase} onChange={(event) => setLowercase(event.target.checked)} /> Lowercase
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={numbers} onChange={(event) => setNumbers(event.target.checked)} /> Numbers
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={symbols} onChange={(event) => setSymbols(event.target.checked)} /> Symbols
            </label>
            <label className="flex items-center gap-2 col-span-2">
              <input
                type="checkbox"
                checked={excludeAmbiguous}
                onChange={(event) => setExcludeAmbiguous(event.target.checked)}
              />{' '}
              Exclude ambiguous characters
            </label>
          </div>
        </>
      ) : (
        <label className="mt-4 block text-sm text-mist-200">
          Words: {wordCount}
          <input
            className="mt-2 w-full"
            type="range"
            min={4}
            max={10}
            value={wordCount}
            onChange={(event) => setWordCount(Number(event.target.value))}
          />
        </label>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={regenerate}>
          Generate
        </Button>
        <Button
          variant="ghost"
          onClick={async () => {
            await copyWithAutoClear(secret.value);
          }}
        >
          Copy
        </Button>
        {onUse ? (
          <Button
            onClick={() => {
              onUse(secret.value);
            }}
          >
            Use password
          </Button>
        ) : null}
      </div>
    </section>
  );
}
