// Settings: me, the Raft, how this phone looks and sounds, sharing, data, and the way out.
import { lazy, Suspense, useState, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react';
import { Download, Info, LogOut, Pencil, Smartphone, Trash2, UserPlus } from 'lucide-react';
import { Avatar, Button, ListRow, Screen, SegmentedControl, Sheet, Skeleton, Switch, TextField, confirmDialog, promptDialog, toast } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { session, useConnection, useMe, usePartner, useSpace } from '@/core/sdk';
import { PREF, usePref } from '@/core/prefs';
import { ShellBlocks, type Feature } from '@/core/registry';
import { go } from '@/core/nav';
import type { ThemePref } from '../boot/theme';
import { useVisibleFeatures } from '../hooks';
import { ErrorBoundary } from '../host/ErrorBoundary';
import { classifyCodeError } from '../logic/codes';
import { confirmsDelete, exportFileName } from '../logic/home';
import { cleanName } from '../onboarding/draft';
import { saveFile } from '../parts/share';
import { useInstallHint } from '../pwa/install';
import { InstallSteps } from '../home/HomeCards';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 font-display text-[1.18rem] font-semibold text-ink">{title}</h2>
      <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">{children}</div>
    </section>
  );
}

const settingsCache = new Map<string, LazyExoticComponent<ComponentType<any>>>();
function FeatureSettings({ feature }: { feature: Feature }) {
  let Block = settingsCache.get(feature.id);
  if (!Block) {
    Block = lazy(() => feature.settings!().catch((error: unknown) => (settingsCache.delete(feature.id), Promise.reject(error)))); // fetched again next time
    settingsCache.set(feature.id, Block);
  }
  return (
    <ErrorBoundary fallback={() => null}>
      <Suspense fallback={<Skeleton height={64} />}>
        <Group title={feature.title}>
          <div className="px-4 py-3">
            <Block />
          </div>
        </Group>
      </Suspense>
    </ErrorBoundary>
  );
}

function DeleteRaft({ open, onClose }: { open: boolean; onClose: () => void }) {
  const space = useSpace();
  const partner = usePartner();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const remove = () => {
    if (!confirmsDelete(typed, space.name)) return;
    setBusy(true);
    session.deleteSpace().then(
      () => undefined, // Root notices, tidies this device and shows the welcome page
      (error: unknown) => {
        setBusy(false);
        toast(classifyCodeError(error) === 'offline' ? 'Deleting needs a connection. Nothing was changed.' : 'That did not go through. Nothing was changed.', { tone: 'warn' });
      },
    );
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Delete ${space.name}?`}
      footer={
        <div className="flex flex-col gap-2.5">
          <Button variant="danger" block disabled={!confirmsDelete(typed, space.name)} loading={busy} onClick={remove}>Delete for good</Button>
          <Button variant="ghost" block onClick={onClose}>Keep our Raft</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <p className="text-ink-2">
          This erases every message, photo, game and otter, {partner ? `for you and for ${partner.name}, on all devices` : 'on all your devices'}. It cannot be undone. You may want to download your data first.
        </p>
        <TextField label={`Type "${space.name}" to confirm`} value={typed} onChange={setTyped} autoCapitalize="off" autoCorrect="off" autoComplete="off" />
      </div>
    </Sheet>
  );
}

export function SettingsScreen() {
  const me = useMe();
  const partner = usePartner();
  const space = useSpace();
  const conn = useConnection();
  const { features } = useVisibleFeatures();
  const install = useInstallHint();
  const [theme, setTheme] = usePref<ThemePref>(PREF.theme, 'system');
  const [sound, setSound] = usePref(PREF.sound, true);
  const [music, setMusic] = usePref(PREF.music, true);
  const [buzz, setBuzz] = usePref(PREF.haptics, true);
  const [calm, setCalm] = usePref(PREF.reducedMotion, false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [howTo, setHowTo] = useState(false);
  const withSettings = features.filter((f) => typeof f.settings === 'function' && f.status !== 'hidden');
  const offer = install.offer.kind;

  const rename = async () => {
    const next = await promptDialog({ title: 'Rename your Raft', label: 'Raft name', initialValue: space.name, maxLength: 32, confirmLabel: 'Rename' });
    const name = cleanName(next ?? '', 32);
    if (!name || name === space.name) return;
    try {
      await session.updateSpace({ name });
      toast(`Welcome aboard ${name}`, { icon: '⛵' });
    } catch (error) {
      toast(classifyCodeError(error) === 'offline' ? 'Renaming needs a connection.' : 'That did not save. Try again in a moment.', { tone: 'warn' });
    }
  };

  const download = async () => {
    setExporting(true);
    try {
      const bundle = await session.exportAll();
      const outcome = await saveFile(exportFileName(space.name, new Date()), JSON.stringify(bundle, null, 2));
      if (outcome === 'shared') toast('Your copy is ready', { icon: '📦' });
    } catch (error) {
      toast(classifyCodeError(error) === 'offline' ? 'Downloading needs a connection.' : 'The copy could not be made. Try again in a moment.', { tone: 'warn' });
    } finally {
      setExporting(false);
    }
  };

  const signOut = async () => {
    const waiting = conn.pendingWrites;
    const ok = await confirmDialog({
      title: 'Sign out of this device?',
      body: `${waiting > 0 ? `${waiting} ${waiting === 1 ? 'change has' : 'changes have'} not been sent yet and may be lost. ` : ''}Your Raft stays safe. To come back on this device you need a code from another device you are signed in on, so make sure you have one.`,
      confirmLabel: 'Sign out',
      cancelLabel: 'Stay',
      danger: true,
    });
    if (!ok) return;
    await session.signOut(); // Root notices, tidies this device and shows the welcome page
  };

  return (
    <Screen title="Settings">
      <div className="mx-auto flex max-w-[34rem] flex-col gap-6">
        <Group title="You">
          <ListRow leading={<Avatar member={me} size={48} />} title={me.name} subtitle="Name, colour and otter" onClick={() => go('/settings/profile')} />
        </Group>

        <Group title="Your Raft">
          <ListRow leading={<Pencil size={20} aria-hidden="true" className="mx-2 text-primary" />} title={space.name} subtitle="Tap to rename" onClick={() => void rename()} />
          {partner ? (
            <ListRow leading={<Avatar member={partner} size={36} />} title={partner.name} subtitle="Aboard with you" />
          ) : (
            <ListRow leading={<UserPlus size={20} aria-hidden="true" className="mx-2 text-accent" />} title="Invite your partner" subtitle="One spot left" onClick={() => go('/invite')} />
          )}
          <ListRow leading={<Smartphone size={20} aria-hidden="true" className="mx-2 text-primary" />} title="Link another device" subtitle="Your tablet, or a new phone" onClick={() => go('/settings/link-device')} />
        </Group>

        <Group title="This device">
          <div className="flex flex-col gap-1 px-4 py-3">
            <p className="mb-1.5 font-bold text-ink">Theme</p>
            <SegmentedControl
              label="Theme"
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'system', label: 'Auto' },
                { value: 'light', label: 'Day' },
                { value: 'dark', label: 'Night' },
              ]}
            />
            <div className="mt-2 flex flex-col">
              <Switch label="Sound effects" value={sound} onChange={(on) => { setSound(on); if (on) sfx.play('pop'); }} />
              <Switch label="Music" value={music} onChange={setMusic} />
              <Switch label="Vibration" value={buzz} onChange={(on) => { setBuzz(on); if (on) haptics.medium(); }} />
              <Switch label="Less motion" description="Calmer animations. Your phone's own setting is always respected." value={calm} onChange={setCalm} />
            </div>
          </div>
          {offer !== 'none' && (
            <ListRow
              leading={<img src="/favicon.svg" alt="" width={36} height={36} className="rounded-[0.7rem]" />}
              title="Add to your home screen"
              subtitle="Full screen, with its own icon"
              onClick={() => (offer === 'prompt' ? void install.install() : setHowTo(true))}
            />
          )}
        </Group>

        <ShellBlocks slot="settings.sections" />
        {withSettings.map((f) => (
          <FeatureSettings key={f.id} feature={f} />
        ))}

        <Group title="Your data">
          <ListRow leading={<Download size={20} aria-hidden="true" className="mx-2 text-primary" />} title={exporting ? 'Packing your copy…' : 'Download everything'} subtitle="One file with all you can see here" disabled={exporting} onClick={() => void download()} />
          <ListRow leading={<Info size={20} aria-hidden="true" className="mx-2 text-primary" />} title="About and privacy" onClick={() => go('/settings/about')} />
        </Group>

        <Group title="Leaving">
          <ListRow leading={<LogOut size={20} aria-hidden="true" className="mx-2 text-ink-2" />} title="Sign out of this device" onClick={() => void signOut()} />
          <ListRow leading={<Trash2 size={20} aria-hidden="true" className="mx-2 text-bad" />} title={<span className="text-bad">Delete the Raft</span>} subtitle="For both of you, for good" onClick={() => setDeleting(true)} />
        </Group>
      </div>
      <DeleteRaft open={deleting} onClose={() => setDeleting(false)} />
      {(offer === 'ios-steps' || offer === 'ios-open-safari') && (
        <Sheet open={howTo} onClose={() => setHowTo(false)} title="Add to your home screen">
          <InstallSteps kind={offer} />
        </Sheet>
      )}
    </Screen>
  );
}
