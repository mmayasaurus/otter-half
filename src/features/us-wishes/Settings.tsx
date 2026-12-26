// Settings (spec 9): the same words for everyone, so they say nothing about whether the stash is used.
import { useState, type ReactElement } from 'react';
import { go, link } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { useMySetting } from '@/core/services';
import { Card, ListRow, Switch } from '@/core/ui';
import { ProfileSheet } from '@/kits/us-common-kit';
import { KEY } from './constants';

export default function Settings(): ReactElement {
  const [cover, setCover] = useMySetting<boolean>(KEY.cover, true);
  const [profile, setProfile] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Card variant="flat" padded="sm"><Switch label="Cover my stash until I lift the lid" description="Only on your side. It keeps it off your screen when someone's nearby." value={cover} onChange={(on) => { setCover(on).catch(() => undefined); }} /></Card>
      <Card variant="flat" padded={false}>
        <ListRow title="Money symbol" subtitle="Shared by both of you" leading="🪙" onClick={() => setProfile(true)} />
        {getFeature('us-almanac') !== undefined && <ListRow title="Dates we celebrate" subtitle="In Us" leading="📅" onClick={() => go(link('us-almanac', '/dates'))} />}
      </Card>
      <ProfileSheet open={profile} onClose={() => setProfile(false)} />
    </div>
  );
}
