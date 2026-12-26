// The kit's step cards draw a plain otter that is nobody's (docs/requests/pet-calm--step-otter-member.md). This one goes
// into the slot they offer; calm.css puts it where the plain one stood and hides that. When the cards take a member, use
// that and drop this file.
import { useMe } from '@/core/sdk';
import { Otter } from '@/kits/pet-otter-kit';
import type { OtterPose } from '@/kits/pet-otter-kit';

export function OwnOtter({ pose = 'sit' }: { pose?: OtterPose }) {
  const me = useMe();
  return (
    <div aria-hidden="true" className="pcl-own">
      <div className="pcl-fade"><Otter memberId={me.id} pose={pose} face="calm" size={148} label="" /></div>
    </div>
  );
}
