import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../providers/AuthProvider';
import { useVault } from '../../providers/VaultProvider';
import release from '../../release.json';

const sizeMb = `${(release.sizeBytes / 1_000_000).toFixed(1)} MB`;
const releasedOn = new Date(`${release.releasedAt}T00:00:00Z`).toLocaleDateString('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const buttonBase =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-blue';
const primary = `${buttonBase} bg-[#6f5ef5] text-white hover:bg-[#5f4ee6]`;
const secondary = `${buttonBase} border border-white/20 bg-charcoal-800 text-white hover:bg-charcoal-700`;
const panel = 'rounded-3xl border border-white/10 bg-charcoal-900 p-6';

const features = [
  {
    title: 'Stays on your phone',
    body: 'Your vault is encrypted and stored on your device. There is no online account, and the app works fully offline.',
  },
  {
    title: 'One phrase per vault',
    body: 'After your master password, a secret phrase opens a single vault. Each vault has its own key, and the app never lists the others.',
  },
  {
    title: 'Passwords you can remember',
    body: 'Answer three questions to turn random words into a short story. Random passwords and passphrases are available too.',
  },
  {
    title: 'Locks itself',
    body: 'The vault locks when you leave the app or after five idle minutes. Screenshots are blocked and copied passwords clear after 30 seconds.',
  },
  {
    title: 'Standard encryption',
    body: 'Argon2id derives keys from your secrets, and AES-256-GCM encrypts every entry. The app checks both each time it starts.',
  },
  {
    title: 'Backups you control',
    body: 'Export an encrypted backup file and restore it on another phone or in the web vault on this site.',
  },
];

const steps = [
  { title: 'Download the APK', body: 'Open this page on your Android phone and tap Download for Android.' },
  { title: 'Open the file', body: 'Tap the finished download, or find it in the Downloads folder of your Files app.' },
  {
    title: 'Allow the install',
    body: 'If Android asks, open Settings and allow your browser or Files app to install unknown apps. Then go back and tap Install.',
  },
  {
    title: 'Create your profile',
    body: 'Open Cypher-Mind and choose a master password and a secret phrase. You can switch the install permission off again afterwards.',
  },
];

const faqs = [
  {
    q: 'What if I forget my master password or secret phrase?',
    a: 'Nobody can reset either one. A forgotten master password locks you out of everything, and a forgotten phrase locks you out of that vault.',
  },
  {
    q: 'Do my phone and browser sync automatically?',
    a: 'No. Each device keeps its own vault. To move your data, export an encrypted backup on one device and restore it on the other.',
  },
  {
    q: 'What happens if I uninstall the app?',
    a: 'Uninstalling the app or clearing its storage deletes the vaults on that phone. Export a backup from Settings first.',
  },
  {
    q: 'Why does Android warn me when I install it?',
    a: 'Android shows a warning for apps installed outside the Play Store, and Play Protect may say it does not recognise a new app. Check that you downloaded the file from this site, and compare the SHA-256 checksum if you want to be sure.',
  },
  {
    q: 'Is there an iPhone version?',
    a: 'Not yet. On iPhone, iPad, and desktop you can use the web vault in your browser.',
  },
  {
    q: 'How do I update the app?',
    a: 'Download the newer APK from this page and install it over the existing app. Your vaults are kept. Do not uninstall first.',
  },
];

function DownloadIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19h14" />
    </svg>
  );
}

function DownloadLink({ className = '' }: { className?: string }) {
  return (
    <a href={release.file} download type="application/vnd.android.package-archive" className={`${primary} ${className}`}>
      <DownloadIcon />
      Download for Android
    </a>
  );
}

function Checksum({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  useEffect(() => {
    if (copied === 'idle') return undefined;
    const timer = window.setTimeout(() => setCopied('idle'), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <dt className="text-sm text-mist-200">{label}</dt>
        <button
          type="button"
          aria-label={`Copy ${label}`}
          className="min-h-9 rounded-lg px-2 text-sm font-semibold text-accent-blue hover:bg-charcoal-800"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied('done');
            } catch {
              setCopied('failed');
            }
          }}
        >
          <span aria-live="polite">{copied === 'done' ? 'Copied' : copied === 'failed' ? 'Select to copy' : 'Copy'}</span>
        </button>
      </div>
      <dd className="mt-1 select-all break-all rounded-xl bg-charcoal-950 p-3 font-mono text-xs leading-5 text-mist-100">{value}</dd>
    </div>
  );
}

const sampleEntries = [
  { title: 'Email', user: 'sam@example.com', star: true },
  { title: 'Bank', user: 'sam.rivera' },
  { title: 'Home Wi-Fi', user: 'home · network' },
  { title: 'Music', user: 'sam.rivera' },
];

function PhonePreview() {
  return (
    <figure className="mx-auto w-full max-w-[300px]">
      <div aria-hidden="true" className="overflow-hidden rounded-[2.5rem] border-[6px] border-charcoal-700 bg-charcoal-950 shadow-2xl shadow-accent-violet/20">
        <div className="space-y-4 px-4 pb-6 pt-8">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#6bb4ff]">Cypher-Mind</p>
            <p className="text-2xl font-bold text-white">Your vault</p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-center text-xs font-semibold text-white">
            <span className="rounded-lg bg-[#6f5ef5] py-2.5">Add credential</span>
            <span className="rounded-lg border border-[#2c2f40] bg-[#1b1d29] py-2.5">Lock vault</span>
          </div>
          <div className="rounded-lg border border-[#2c2f40] bg-[#1b1d29] px-3 py-2.5 text-xs text-[#8a90a6]">Search</div>
          <div className="space-y-4 rounded-2xl border border-[#2c2f40] bg-[#12131b] p-3">
            {sampleEntries.map((entry) => (
              <div key={entry.title} className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1b1d29] font-bold text-[#6bb4ff]">{entry.title[0]}</span>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {entry.star ? '★ ' : ''}
                    {entry.title}
                  </p>
                  <p className="text-xs text-[#8a90a6]">{entry.user}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 border-t border-[#2c2f40] bg-[#12131b] p-2 pb-4 text-center text-xs font-semibold text-[#b4b9cc]">
          <span className="rounded-lg bg-[#6f5ef5] py-2.5 text-white">Vault</span>
          <span className="py-2.5">Generate</span>
          <span className="py-2.5">Settings</span>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-mist-200/70">Illustration of the vault screen with sample data</figcaption>
    </figure>
  );
}

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { isUnlocked } = useVault();
  const { hash } = useLocation();
  const nextPath = isAuthenticated ? (isUnlocked ? '/dashboard' : '/unlock') : '/register';
  const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent);

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="space-y-20 py-4 md:py-10">
      <section className="grid items-center gap-12 lg:grid-cols-[1.3fr_0.7fr]">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-accent-blue">Offline password manager for Android</p>
          <h1 className="mt-4 font-display text-4xl font-bold leading-tight tracking-tight text-white md:text-6xl">
            Your passwords, locked on your own device.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-mist-200">
            Cypher-Mind keeps your logins in encrypted vaults that live on your phone. Create passwords you can remember,
            and open each vault with its own secret phrase.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <DownloadLink />
            <Link to={nextPath} className={secondary}>
              {isAuthenticated ? 'Continue to web vault' : 'Use in your browser'}
            </Link>
          </div>
          <p className="mt-4 text-sm text-mist-200">
            Free APK · Version {release.version} · {sizeMb} · Android {release.minAndroid} or newer ·{' '}
            <a href="#install" className="font-semibold text-accent-blue underline-offset-4 hover:underline">
              How to install
            </a>
          </p>
          {isIos ? (
            <p className="mt-3 text-sm text-amber-200">The APK only runs on Android. On this device, use the web vault in your browser.</p>
          ) : null}
        </div>
        <PhonePreview />
      </section>

      <section id="features" className="scroll-mt-28">
        <h2 className="font-display text-3xl font-bold text-white">What you get</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div key={feature.title} className={panel}>
              <h3 className="font-display text-lg font-bold text-white">{feature.title}</h3>
              <p className="mt-2 leading-relaxed text-mist-200">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="install" className="grid scroll-mt-28 gap-10 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl font-bold text-white">How to install</h2>
          <ol className="mt-8 space-y-6">
            {steps.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6f5ef5] font-bold text-white">{index + 1}</span>
                <div>
                  <h3 className="font-semibold text-white">{step.title}</h3>
                  <p className="mt-1 leading-relaxed text-mist-200">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div id="download" className={`${panel} scroll-mt-28 self-start`}>
          <div className="flex items-center gap-4">
            <img src="/favicon.svg" alt="" className="h-14 w-14 rounded-2xl border border-white/10" />
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Cypher-Mind {release.version}</h2>
              <p className="text-sm text-mist-200">Released {releasedOn}</p>
            </div>
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-mist-200">Size</dt>
              <dd className="font-semibold text-white">{sizeMb}</dd>
            </div>
            <div>
              <dt className="text-mist-200">Requires</dt>
              <dd className="font-semibold text-white">Android {release.minAndroid}+</dd>
            </div>
          </dl>
          <DownloadLink className="mt-6 w-full" />
          <dl className="mt-6 space-y-4">
            <Checksum label="File SHA-256" value={release.sha256} />
            <Checksum label="Signing certificate SHA-256" value={release.certificateSha256} />
          </dl>
        </div>
      </section>

      <section id="limits" className="scroll-mt-28 rounded-3xl border border-amber-300/30 bg-amber-300/5 p-6 md:p-8">
        <h2 className="font-display text-2xl font-bold text-white">Before you rely on it</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-mist-200">
          <li>Cypher-Mind is an early release and has not had an independent security audit.</li>
          <li>Forgotten master passwords and secret phrases cannot be recovered.</li>
          <li>Your data exists only on your device, so keep an encrypted backup somewhere safe.</li>
          <li>
            Separate vaults do not give guaranteed deniability. Someone who knows your master password can work out how
            many vaults exist and how large they are.
          </li>
          <li>The web vault is stored in this browser. Clearing site data deletes it.</li>
        </ul>
      </section>

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-28">
        <h2 className="font-display text-3xl font-bold text-white">Questions</h2>
        <div className="mt-6 divide-y divide-white/10 border-y border-white/10">
          {faqs.map((faq) => (
            <details key={faq.q} className="group py-2">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-white [&::-webkit-details-marker]:hidden">
                {faq.q}
                <span aria-hidden="true" className="text-xl text-accent-blue transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-3 leading-relaxed text-mist-200">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="flex flex-col gap-3 border-t border-white/10 pt-8 text-sm text-mist-200 sm:flex-row sm:justify-between">
        <p>Cypher-Mind · Local-first password vault</p>
        <div className="flex gap-5">
          <a href="#install" className="hover:text-white">Install</a>
          <a href="#faq" className="hover:text-white">FAQ</a>
          <Link to={isAuthenticated ? nextPath : '/login'} className="hover:text-white">
            Web vault
          </Link>
        </div>
      </footer>
    </div>
  );
}
