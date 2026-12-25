// Head and shoulders in a circle. Always still: lists show dozens of these.
import { memo, useId } from 'react';
import type { ReactNode } from 'react';
import { useSession } from '@/core/sdk';
import { bibPath } from './bib';
import { ART, furColors } from './palette';
import { useOtterToDraw } from './profile';
import { Fur, Head } from './rig/Head';
import type { Detail } from './rig/Head';
import { FACES } from './rig/faces';
import { BELLY, BIB_BOX, BODY } from './rig/geometry';
import { resolvePose } from './rig/poses';
import './rig/otter.css';
import type { OtterAvatarProps, OtterFace, OtterLook, OtterStage } from './types';
import { visibleWear } from './wearables';

/** Fewer parts at small sizes: 24 and 32 px are ears, muzzle, nose, eyes and a hat; 40 adds whiskers, mouth, cheeks and neck; 56 and up everything. */
export const avatarDetail = (size: number): Detail => (size >= 56 ? 2 : size >= 40 ? 1 : 0);

const Portrait = memo(function Portrait({ look, stage, baby, face, size, color, ring }: {
  look: OtterLook; stage: OtterStage; baby: boolean; face: OtterFace; size: number; color: string; ring: boolean;
}) {
  const clip = `ok${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const detail = avatarDetail(size);
  const fur = furColors(look, stage, baby);
  const sw = detail === 0 ? 180 / size : 125 / size;
  const wear = visibleWear(look.worn, []);
  const shaggy = baby || stage === 'fluff';
  const faceDef = FACES[resolvePose('float', face, stage).face];
  // The crop is x 70..170, y 26..126 of the rig, pulled in a touch so the ears sit inside the circle.
  const crop = 'translate(50 52) scale(0.9) translate(-120 -76)';
  return (
    <svg className="ok-svg" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs><clipPath id={clip}><circle cx={50} cy={50} r={50} /></clipPath></defs>
      <circle cx={50} cy={50} r={50} fill={color} fillOpacity={0.18} />
      <g clipPath={`url(#${clip})`}>
        <g transform={crop}>
          <g className="ok-rim" fill={ART.rim} stroke={ART.rim} strokeWidth={sw * 1.6 + 3}>
            <ellipse {...BODY} /><circle cx={90} cy={44} r={8} /><circle cx={150} cy={44} r={8} /><ellipse cx={120} cy={66} rx={36} ry={31} />
          </g>
          <Fur fill={fur.base} outline={fur.outline} sw={sw}><ellipse {...BODY} /></Fur>
          <ellipse {...BELLY} fill={fur.belly} />
          {detail > 0 && <path data-bib="" transform={`translate(${BIB_BOX.x} ${BIB_BOX.y})`} d={bibPath(look.bibSeed)} fill={fur.muzzle} stroke={fur.shade} strokeOpacity={0.55} strokeWidth={0.9} />}
          {detail > 0 && wear.neck && <g transform="translate(120 100)">{wear.neck.render({ pose: 'float', stage })}</g>}
        </g>
      </g>
      <g transform={crop}>
        <Head look={look} stage="raftmate" shaggy={shaggy} fur={fur} face={faceDef} pose="float" sw={sw} detail={detail}
          minEye={detail === 0 ? 165 / size : 0} faceItem={detail === 2 ? wear.face : undefined} headItem={wear.head} />
      </g>
      {ring && <circle cx={50} cy={50} r={50 - 100 / size} fill="none" stroke={color} strokeWidth={200 / size} />}
    </svg>
  );
});

/** A member's otter as a small round portrait. */
export function OtterAvatar({ memberId, size = 40, ring = false, badge, face = 'content' }: OtterAvatarProps): ReactNode {
  const { space } = useSession();
  const { profile } = useOtterToDraw(memberId);
  const member = space?.members.find((m) => m.id === memberId);
  if (!profile) return null;
  return (
    <span className="ok-avatar" role="img" aria-label={member ? `${profile.name}, ${member.name}'s otter` : profile.name} style={{ width: size, height: size }}>
      <Portrait look={profile.look} stage={profile.stage} baby={profile.keepBabyCoat === true} face={face} size={size} color={member?.color ?? ART.water} ring={ring} />
      {badge !== undefined && badge !== null && <span className="ok-avatar__badge" style={{ width: size * 0.4, height: size * 0.4, fontSize: size * 0.3 }}>{badge}</span>}
    </span>
  );
}
