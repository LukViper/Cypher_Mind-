import { useState } from 'react';
import { Button, Card, Copy, Field, Toggle } from '../ui';

export type Run = (task: () => Promise<string | void>) => Promise<void>;

function PhraseForm({ label, action, busy, run, onSubmit }: { label: string; action: string; busy: boolean; run: Run; onSubmit: (phrase: string) => Promise<string | void> }) {
  const [phrase, setPhrase] = useState('');
  const [confirm, setConfirm] = useState('');
  return (
    <>
      <Field label={label} secret value={phrase} onChangeText={setPhrase} />
      <Field label="Confirm phrase" secret value={confirm} onChangeText={setConfirm} />
      <Button
        kind="secondary"
        label={action}
        disabled={busy}
        onPress={() =>
          run(async () => {
            if (phrase !== confirm) throw new Error('Secret phrases do not match');
            const result = await onSubmit(phrase);
            setPhrase('');
            setConfirm('');
            return result;
          })
        }
      />
    </>
  );
}

export function RestoreForm({ busy, run, onRestore, replacing }: { busy: boolean; run: Run; onRestore: (passphrase: string) => Promise<string | void>; replacing?: boolean }) {
  const [passphrase, setPassphrase] = useState('');
  return (
    <Card title="Restore from backup">
      <Copy>
        Choose an encrypted Cypher-Mind backup from the web or mobile app. You will still need its master password.
        {replacing ? ' Restoring replaces every vault on this device.' : ''}
      </Copy>
      <Field label="Backup passphrase" secret value={passphrase} onChangeText={setPassphrase} />
      <Button kind="secondary" label="Choose backup file" disabled={busy || !passphrase} onPress={() => run(() => onRestore(passphrase))} />
    </Card>
  );
}

export function SettingsScreen(props: {
  busy: boolean;
  run: Run;
  biometricAvailable: boolean;
  biometricGate: boolean;
  onBiometric: (enabled: boolean) => Promise<string | void>;
  onChangePhrase: (phrase: string) => Promise<string | void>;
  onAddVault: (phrase: string) => Promise<string | void>;
  onExport: (passphrase: string) => Promise<string | void>;
  onRestore: (passphrase: string) => Promise<string | void>;
  onSignOut: () => void;
}) {
  const { busy, run } = props;
  const [backup, setBackup] = useState('');
  const [confirm, setConfirm] = useState('');
  return (
    <>
      <Card title="Protection">
        <Copy>Screenshots are blocked. The vault locks when you leave the app or after 5 minutes of inactivity.</Copy>
        {props.biometricAvailable ? (
          <>
            <Toggle label="Require biometrics at sign-in" value={props.biometricGate} onChange={(v) => run(() => props.onBiometric(v))} />
            <Copy tone="faint">Biometrics add a check at sign-in. Your master password and secret phrase are still required.</Copy>
          </>
        ) : null}
      </Card>
      <Card title="Change this vault's phrase">
        <PhraseForm label="New secret phrase" action="Update phrase" busy={busy} run={run} onSubmit={props.onChangePhrase} />
      </Card>
      <Card title="Add another vault">
        <Copy>Each vault has its own phrase and encryption key. The app never shows how many vaults exist.</Copy>
        <PhraseForm label="Phrase for the new vault" action="Create vault" busy={busy} run={run} onSubmit={props.onAddVault} />
      </Card>
      <Card title="Encrypted backup">
        <Copy>Your vaults live only on this device. Uninstalling the app deletes them, so keep a backup.</Copy>
        <Field label="New backup passphrase" secret value={backup} onChangeText={setBackup} />
        <Field label="Confirm backup passphrase" secret value={confirm} onChangeText={setConfirm} />
        <Button
          label="Export backup"
          disabled={busy}
          onPress={() =>
            run(async () => {
              if (backup !== confirm) throw new Error('Backup passphrases do not match');
              const result = await props.onExport(backup);
              if (result) {
                setBackup('');
                setConfirm('');
              }
              return result;
            })
          }
        />
      </Card>
      <RestoreForm busy={busy} run={run} onRestore={props.onRestore} replacing />
      <Card title="Limits">
        <Copy>
          A forgotten master password or secret phrase cannot be reset. Someone who knows your master password can see how many
          vaults exist and their sizes. This app has not had an independent security audit.
        </Copy>
      </Card>
      <Button kind="danger" label="Sign out" onPress={props.onSignOut} />
    </>
  );
}
