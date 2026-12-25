// An invite or device link opened on a phone that is already signed in.
import { Button, EmptyState, Screen } from '@/core/ui';
import { useMe, useSpace } from '@/core/sdk';
import { go } from '@/core/nav';
import type { CodeKind } from '../logic/codes';

export function AlreadyAboard({ kind }: { kind: CodeKind }) {
  const me = useMe();
  const space = useSpace();
  return (
    <Screen title="Already aboard">
      <EmptyState
        icon="🛟"
        title={`You are on ${space.name}`}
        body={
          kind === 'join'
            ? `This phone is signed in as ${me.name}, and a phone can be on one Raft at a time. To use this invite here, sign out of this device in Settings first.`
            : `This phone is already signed in as ${me.name}. Open the link on the device you want to add.`
        }
        action={
          <div className="flex flex-col gap-2.5">
            <Button onClick={() => go('/', { replace: true })}>Go Home</Button>
            {kind === 'join' && <Button variant="ghost" onClick={() => go('/settings')}>Open Settings</Button>}
          </div>
        }
      />
    </Screen>
  );
}
