import { useRef } from 'react';
import type { ReactElement } from 'react';
import { go } from '@/core/nav';
import { useSpace } from '@/core/sdk';
import { LIBRARIES, TYPEFACES } from '../content/credits';
import { NOBODY_ELSE } from '../privacy/map-lines';
import { APP_VERSION } from '../platform/version';
import { InfoNote, RowText, SettingsGroup } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from './LockerPage';

export default function About(): ReactElement {
  const space = useSpace();
  const taps = useRef<number[]>([]);
  const tap = () => {
    const at = Date.now();
    taps.current = [...taps.current.filter((t) => at - t < 3_000), at];
    if (taps.current.length >= 7) go('/settings/about/diagnostics');
  };
  return (
    <LockerPage title={str('about.title')}>
      <div className="text-center">
        <img src="/favicon.svg" alt="" width={72} height={72} className="mx-auto rounded-[1.4rem]" />
        <p className="mt-3 font-display text-2xl">Otter Half</p>
        <button type="button" onClick={tap} className="nums min-h-11 px-6 text-ink-2">{str('about.version', { version: APP_VERSION })}</button>
      </div>
      <SettingsGroup title={str('about.what')}>
        {[str('about.what.lead'), ...NOBODY_ELSE].map((line) => <RowText key={line}>{line}</RowText>)}
      </SettingsGroup>
      <InfoNote tone="calm">{str('about.medical')}</InfoNote>
      <SettingsGroup title={str('about.credits')}>
        <RowText>{Object.keys(TYPEFACES).join(' · ')}</RowText>
        <RowText>{Object.keys(LIBRARIES).join(' · ')}</RowText>
      </SettingsGroup>
      {space && <InfoNote>{str('about.id')}: <code className="select-all">{space.id.slice(0, 6)}</code></InfoNote>}
    </LockerPage>
  );
}
