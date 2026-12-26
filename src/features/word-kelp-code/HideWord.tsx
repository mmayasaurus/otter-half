// Hide a word (spec 3.2): one screen for starting a duel, asking for a rematch and answering an invite.
import { useEffect, useRef, useState } from 'react';
import { Anchor, Lightbulb } from 'lucide-react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Badge, Button, Card, EmptyState, OtterAvatar, PartnerGate, Screen, SegmentedControl, Switch, confirmDialog, cx, toast } from '@/core/ui';
import { checkWord, useDictionary } from '@/kits/word-kit';
import type { Word } from '@/kits/word-kit';
import { LetterKeyboard, WordRow, useWordToast } from '@/kits/word-play-kit';
import { METER, PROMPTS, fill, owns, t } from './copy';
import { lengthOf } from './practice';
import { DictNote, KelpStrands, OfflineChip } from './parts';
import { LENGTHS, commonness, hasDoubleLetter } from './rules';
import type { Commonness, DuelCfg, Len } from './rules';
import { acceptInvite, passInvite, sendInvite } from './store';
import type { InviteDoc, Shore } from './store';

const WRAP_MS = 1400;

export const LEN_SETTING = 'word-kelp-code.length';
export const HOLD_SETTING = 'word-kelp-code.holdCourse';

function Meter({ tier, partnerName }: { tier: Commonness; partnerName: string }) {
  const { text, note } = METER[tier];
  const good = tier === 'common';
  return (
    <div role="status" className={cx('flex items-center gap-3 rounded-control px-3 py-2', good ? 'bg-good-soft' : 'bg-warn-soft')}>
      <span className="flex flex-none items-end gap-0.5" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cx('w-1.5 rounded-pill', i < (good ? 3 : 1) ? (good ? 'bg-good' : 'bg-warn') : 'bg-ink-3/40')} style={{ height: 8 + i * 5 }} />
        ))}
      </span>
      <span className="min-w-0 flex-1 text-sm leading-snug text-ink">
        <strong className="font-bold">{text}</strong> {note && fill(note, { partner: partnerName })}
      </span>
      <span className="flex-none text-xl" aria-hidden="true">{good ? '✅' : tier === 'deep' ? '🌊' : '🛟'}</span>
    </div>
  );
}

/** Three strands of kelp close around the word; the bundle then goes under a rock. */
function Wrapped({ word, me }: { word: Word; me: Member }) {
  const still = useReducedMotion();
  return (
    <div className="flex flex-col items-center gap-4 py-10" role="status" aria-label="Hidden">
      <div className={cx('relative w-full max-w-72', !still && 'kc-bundle')}>
        <WordRow length={word.length} letters={[...word]} label="Your word, wrapped in kelp" />
        <KelpStrands still={still} />
      </div>
      <div className="relative flex items-end justify-center">
        <OtterAvatar look={me.otter} size={104} mood="happy" animated={!still} />
        <svg viewBox="0 0 200 60" className="absolute -bottom-6 w-48" aria-hidden="true">
          <path d="M8 58C4 34 26 24 52 20 82 6 124 4 150 18 180 24 198 38 192 58Z" className="fill-surface-2 stroke-ink-3" strokeWidth="3" strokeLinejoin="round" />
          <path d="M44 32c14-6 28-7 40-6M128 28c10 2 18 5 24 10" className="stroke-ink-3" fill="none" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

type Phase = 'typing' | 'confirm' | 'busy' | 'wrapped' | 'gone';

export function NewWord({ shore }: { shore: Shore }) {
  const { query } = useNav();
  const partner = usePartner();
  const [usualLength] = useMySetting<Len>(LEN_SETTING, 5);
  const [usualHold] = useMySetting(HOLD_SETTING, false);
  if (!partner) {
    return <Screen title={t('hide')}><PartnerGate title={t('hide')} body={t('emptyBody', { p: 'your partner' })} /></Screen>;
  }
  const hc = query.get('hc');
  const start: DuelCfg = { v: 1, length: lengthOf(query.get('len'), usualLength), style: 'marks', holdCourse: hc === null ? usualHold : hc === '1' };
  return <HideForm partner={partner} start={start} rematchOf={query.get('re') ?? undefined} full={shore.plateFull} />;
}

export function AnswerWord({ invite, shore }: { invite: InviteDoc | undefined; shore: Shore }) {
  const partner = usePartner();
  // The invite is deleted the moment the duel starts; this screen keeps the copy it opened with.
  const [held, setHeld] = useState(invite);
  if (invite && !held) setHeld(invite);
  if (!partner || !held) return <Gone name={partner?.name ?? 'Your partner'} />;
  return <HideForm partner={partner} start={held.data.cfg} invite={invite ?? held} withdrawn={!invite} full={shore.plateFull} />;
}

function Gone({ name }: { name: string }) {
  const nav = useNav();
  return (
    <Screen title="Kelp Code">
      <EmptyState icon="🫧" title={t('goneTitle')} body={t('goneBody', { p: name })} action={<Button onClick={() => nav.go('/', { replace: true })}>{t('back')}</Button>} />
    </Screen>
  );
}

interface HideFormProps { partner: Member; start: DuelCfg; invite?: InviteDoc; withdrawn?: boolean; rematchOf?: string; full: boolean }

function HideForm({ partner, start, invite, withdrawn = false, rematchOf, full }: HideFormProps) {
  const nav = useNav();
  const me = useMe();
  const { online } = useConnection();
  const { dict, status, retry } = useDictionary();
  const say = useWordToast().say;
  const [, saveLength] = useMySetting<Len>(LEN_SETTING, 5);
  // Untouched settings follow `start`: my usual ones can arrive a moment after the screen.
  const [picked, setPicked] = useState<Partial<Pick<DuelCfg, 'length' | 'holdCourse'>>>({});
  const cfg: DuelCfg = invite ? start : { ...start, ...picked };
  const [typed, setTyped] = useState('');
  const [phase, setPhase] = useState<Phase>('typing');
  const [shake, setShake] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [idea, setIdea] = useState<number | null>(null);
  const { length } = cfg;
  const letters = typed.slice(0, length);

  const checked = dict && letters.length === length ? checkWord(dict, letters, { minLength: length, maxLength: length }) : null;
  const word = checked?.ok ? checked.word : null;
  const tier = dict && word ? commonness(dict, word) : null;
  const editing = phase === 'typing' || phase === 'confirm';

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const edit = (next: string) => {
    if (!editing) return;
    setTyped(next);
    setPhase('typing');
    setNote(null);
  };

  const send = async () => {
    if (!word || !tier) return;
    setPhase('busy');
    setNote(null);
    const input = { cfg, word, deep: tier !== 'common' };
    try {
      if (invite) {
        const res = await acceptInvite(invite, input);
        if (res.kind === 'gone') setPhase('gone');
        else if (res.kind === 'offline') {
          setNote(t('needsConnection'));
          setPhase('typing');
        } else if (res.kind === 'later') {
          toast(t('startsLater'));
          nav.go('/', { replace: true });
        } else {
          sfx.play('whoosh');
          nav.go(`/m/${res.matchId}`, { replace: true });
        }
        return;
      }
      if (!rematchOf) void saveLength(length);
      const res = await sendInvite(input, rematchOf);
      if (res.kind === 'duel') {
        toast(t('gotThereFirst', { p: partner.name }));
        nav.go(`/m/${res.matchId}`, { replace: true });
        return;
      }
      setPhase('wrapped');
      sfx.play('whoosh');
      haptics.success();
      timer.current = setTimeout(() => {
        toast(res.kind === 'already' ? t('alreadySent') : res.kind === 'later' ? t('startsLater') : t('hidden', { p: partner.name }));
        nav.go('/', { replace: true });
      }, WRAP_MS);
    } catch (error) {
      console.warn('word-kelp-code: word not sent', error);
      setNote(t('failed'));
      setPhase('typing');
    }
  };

  const submit = () => {
    if (!editing || full || !dict) return;
    if (!word || !tier) {
      const reason = letters.length < length ? 'short' : checked && !checked.ok && checked.reason === 'not-letters' ? 'rule' : 'unknown';
      const text = reason === 'short' ? t('needsLetters', { n: length }) : reason === 'rule' ? t('notLetters') : t('unknownSecret', { p: partner.name });
      // No moduleId here, so the toast never offers to ask my partner about the secret.
      say(reason, text);
      setShake((n) => n + 1);
      return;
    }
    if (tier !== 'common' && phase !== 'confirm') {
      setPhase('confirm');
      haptics.light();
      return;
    }
    void send();
  };

  const pass = async () => {
    if (!invite) return;
    const ok = await confirmDialog({ title: t('passTitle'), body: t('passBody', { ps: owns(partner.name) }), confirmLabel: t('passYes') });
    if (!ok) return;
    await passInvite(invite.id);
    nav.go('/', { replace: true });
  };

  if (phase === 'gone' || (withdrawn && editing)) return <Gone name={partner.name} />;
  const title = invite ? t('answerTitle', { p: partner.name, n: length }) : t('newTitle', { p: partner.name });
  if (phase === 'wrapped' && word) return <Screen title={title} back={false}><Wrapped word={word} me={me} /></Screen>;

  return (
    <Screen
      title={invite ? t('hideBack') : title}
      subtitle={invite ? t('inviteRow', { p: partner.name, n: length }) : undefined}
      actions={<OfflineChip />}
      footer={
        <div className="flex flex-col gap-2">
          <DictNote status={status} retry={retry} />
          <div className="-mx-4">
            <LetterKeyboard
              onKey={(ch) => letters.length < length && edit(letters + ch)} onBackspace={() => edit(letters.slice(0, -1))} onClear={() => edit('')}
              onEnter={submit} disabled={!editing} enterDisabled={!dict || full}
            />
          </div>
          {full ? (
            <p role="status" className="text-center text-sm font-bold text-ink-2">{t('plateFull')}</p>
          ) : phase === 'confirm' ? (
            <div className="flex gap-2">
              <Button variant="secondary" block onClick={() => edit('')}>{t('pickAnother')}</Button>
              <Button block onClick={submit}>{t('yesHide')}</Button>
            </div>
          ) : (
            <div className="flex gap-2">
              {invite && <Button variant="ghost" className="flex-none" onClick={() => void pass()} disabled={phase === 'busy'}>{t('notNow')}</Button>}
              <Button block loading={phase === 'busy'} disabled={!dict} onClick={submit}>{t(invite ? 'sendStart' : 'send')}</Button>
            </div>
          )}
        </div>
      }
    >
      <div className="mx-auto flex max-w-md flex-col gap-3">
        {invite ? (
          cfg.holdCourse && <p className="text-center"><Badge icon={Anchor}>{t('holdCourse')}</Badge></p>
        ) : (
          <>
            <SegmentedControl
              label={t('length')} value={length} options={LENGTHS.map((n) => ({ value: n, label: t('letters', { n }) }))}
              onChange={(n) => {
                setPicked((p) => ({ ...p, length: n }));
                edit(letters.slice(0, n));
              }}
            />
            <Switch label={t('holdCourse')} description={t('holdCourseHint')} value={cfg.holdCourse} onChange={(on) => setPicked((p) => ({ ...p, holdCourse: on }))} />
          </>
        )}
        <div className="mx-auto w-full max-w-80 py-1">
          <WordRow length={length} letters={[...letters]} active={editing} shake={shake} />
        </div>
        {note && <p role="alert" className="rounded-control bg-warn-soft px-3 py-2 text-center text-sm text-ink">{note}</p>}
        {!note && !online && invite && <p role="status" className="text-center text-sm text-ink-2">{t('needsConnection')}</p>}
        {tier && <Meter tier={tier} partnerName={partner.name} />}
        {word && hasDoubleLetter(word) && <p className="text-center"><Badge icon="👯">{t('double')}</Badge></p>}
        {!word && (
          <Card variant="flat" padded="sm" onClick={() => {
            sfx.play('pop');
            setIdea((i) => (i === null ? Math.floor(Math.random() * PROMPTS.length) : (i + 1) % PROMPTS.length));
          }}>
            <span className="flex items-center gap-3 text-left">
              <OtterAvatar look={me.otter} size={44} mood={idea === null ? 'calm' : 'excited'} />
              <span className="min-w-0 flex-1" aria-live="polite">
                {idea !== null && <span className="block font-bold text-ink">{fill(PROMPTS[idea].text, { partner: partner.name })}</span>}
                <span className="flex items-center gap-1.5 text-sm text-ink-2"><Lightbulb className="size-4" aria-hidden="true" />{t(idea === null ? 'idea' : 'anotherIdea')}</span>
              </span>
            </span>
          </Card>
        )}
      </div>
    </Screen>
  );
}
