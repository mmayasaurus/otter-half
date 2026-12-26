// Step 1: my otter comes up to say hello and gets a name.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { db, useConnection } from '@/core/sdk';
import { Button, ChipGroup, IconButton, Sheet, Stack, TextField, toast } from '@/core/ui';
import { Otter, OtterCreator, OtterWriteError, PRONOUN_PRESETS, cleanName, createOtter, defaultDraft, validateDraft } from '@/kits/pet-otter-kit';
import type { OtterDraft, OtterPose } from '@/kits/pet-otter-kit';
import { suggestName } from '../content';
import { found } from '../paddle';
import { useScene } from '../scene/useScene';
import { Water, useSceneBox } from '../scene/Scene';
import { named, useCove } from '../state';
import { S } from '../strings';
import { COVE_COLL, COVE_ID } from '../types';
import type { CoveDoc } from '../types';
import { helloRoute, welcomeWaiting } from './firstRun';

type Pick = 'they' | 'she' | 'he' | 'custom';
const CHIPS: { value: Pick; label: string }[] = [
  ...(['they', 'she', 'he'] as const).map((id) => ({ value: id, label: PRONOUN_PRESETS.find((p) => p.id === id)?.label ?? id })),
  { value: 'custom', label: S.customPronouns },
];
const CUSTOM = [['subject', S.pronounSubject], ['object', S.pronounObject], ['possessive', S.pronounPossessive]] as const;

function useHello(): OtterPose {
  const reduced = useReducedMotion();
  const [pose, setPose] = useState<OtterPose>(reduced ? 'wave' : 'surface');
  useEffect(() => {
    sfx.play('splash');
    const a = setTimeout(() => setPose('wave'), reduced ? 0 : 900);
    const b = setTimeout(() => setPose('float'), 3400);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [reduced]);
  return pose;
}

export function Meet(): ReactNode {
  const nav = useNav();
  const { me, myOtter, myName, step, call } = useCove();
  const { online } = useConnection();
  const { backdrop } = useScene();
  const box = useSceneBox();
  const pose = useHello();
  const has = named(myOtter);
  const [draft, setDraft] = useState<OtterDraft>(() => ({ ...defaultDraft(me.id), name: suggestName(me.id) }));
  const [turn, setTurn] = useState(0);
  const [pick, setPick] = useState<Pick>('they');
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [look, setLook] = useState(false);
  const [busy, setBusy] = useState(false);

  const shuffle = (): void => {
    haptics.light();
    setTurn(turn + 1);
    setDraft({ ...draft, name: suggestName(me.id, turn + 1) });
    setError(null);
  };
  const choose = (p: Pick): void => {
    setPick(p);
    const preset = PRONOUN_PRESETS.find((x) => x.id === p);
    setDraft({ ...draft, pronouns: preset ? { ...preset.pronouns } : { subject: '', object: '', possessive: '' } });
    setError(null);
  };

  const hello = async (): Promise<void> => {
    if (!has) {
      const check = validateDraft(draft);
      if (!check.ok) {
        setError({ field: check.field, message: check.field === 'name' ? S.nameBad : check.message });
        return;
      }
    }
    setBusy(true);
    try {
      if (!has) await createOtter({ ...draft, name: cleanName(draft.name) ?? draft.name });
      // Both may be saying hello at the same moment, so who founded it is read from the document as it is now.
      if (!db.get<CoveDoc>(COVE_COLL, COVE_ID)?.data) {
        const founding = online ? await found(me.id) : 'pending';
        if (founding === 'pending') step({ type: 'found-pending', value: true });
      }
      const cove = db.get<CoveDoc>(COVE_COLL, COVE_ID)?.data;
      call('chirp');
      haptics.success();
      step({ type: 'resume' });
      const next = step({ type: 'meet' });
      const theirs = cove !== undefined && cove.foundedBy !== me.id;
      nav.go(helloRoute(next, { theirs, parcelWaiting: welcomeWaiting(cove, me.id), arrived: nav.query.get('arrived') === '1' }), { replace: true });
    } catch (e) {
      if (e instanceof OtterWriteError && e.code === 'bad-name') setError({ field: 'name', message: S.nameBad });
      else {
        console.warn('[pet-cove] the introduction did not go through', e);
        toast(S.kitError);
      }
    } finally {
      setBusy(false);
    }
  };

  const shown = has ? myName : cleanName(draft.name) ?? '';
  return (
    <>
      <div ref={box.ref} className="relative w-full overflow-hidden" style={{ height: Math.round(box.height * 0.78) }}>
        <Water backdrop={backdrop} width={box.width} height={Math.round(box.height * 0.78)} />
        <div className="absolute top-[56%] left-1/2 -translate-x-1/2 -translate-y-1/2">
          <Otter memberId={me.id} pose={pose} face="delighted" size={176} label="" {...(has ? {} : { previewLook: draft.look })} />
        </div>
      </div>
      <Stack gap={5} className="relative z-10 -mt-5 rounded-t-[1.75rem] bg-bg px-5 pt-7 pb-10">
        <h2 className="m-0 text-center text-xl leading-snug">{has ? S.already(myName) : S.meetLead}</h2>
        {!has && (
          <>
            <div className="flex items-end gap-2">
              <TextField className="min-w-0 flex-1" label={S.nameLabel} value={draft.name} maxLength={16} autoComplete="off" error={error?.field === 'name' ? error.message : undefined}
                onChange={(name) => { setDraft({ ...draft, name }); setError(null); }} onSubmit={() => void hello()} />
              <IconButton label={S.shuffle} icon="🎲" variant="soft" size="lg" onClick={shuffle} />
            </div>
            <ChipGroup<Pick> label={S.pronouns} options={CHIPS} value={pick} onChange={choose} />
            {pick === 'custom' && (
              <div className="grid grid-cols-3 gap-2">
                {CUSTOM.map(([key, label]) => (
                  <TextField key={key} label={label} value={draft.pronouns[key]} maxLength={12} autoCapitalize="none"
                    onChange={(v) => { setDraft({ ...draft, pronouns: { ...draft.pronouns, [key]: v } }); setError(null); }} />
                ))}
              </div>
            )}
            {error && error.field !== 'name' && <p role="alert" className="m-0 text-sm text-bad">{error.message}</p>}
            <Button variant="ghost" onClick={() => setLook(true)}>{S.changeLook}</Button>
          </>
        )}
        <Button block size="lg" loading={busy} disabled={!shown} onClick={() => void hello()}>{S.hello(shown)}</Button>
      </Stack>
      <Sheet open={look} onClose={() => setLook(false)} title={S.lookTitle} tone="cove" size="full" footer={<Button block onClick={() => setLook(false)}>{S.lookDone}</Button>}>
        <OtterCreator compact value={draft} onChange={setDraft} memberId={me.id} />
      </Sheet>
    </>
  );
}
