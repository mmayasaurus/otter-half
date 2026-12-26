import { useEffect, useState, type JSX } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button } from '@/core/ui';
import { describeLook, HeroFigure, HeroPair, HeroSilhouette } from '@/kits/rpg-art';
import { useEquipped } from '@/kits/rpg-save';
import { RpgScreen } from '@/kits/rpg-ui';
import { say, SHEET, WELCOME } from '../content/copy';
import { gearArt } from '../core';
import { Backdrop } from '../parts/Backdrop';
import { paths } from '../routes';
import { has, hubPath, useWorld } from '../saveReads';

export function Welcome(): JSX.Element | null {
  const nav = useNav();
  const { c, camp, party, partner, myHero, theirHero, me } = useWorld();
  // the level this Tender walked in at, not the one the party reaches while the card is open
  const [joined] = useState(party.level);
  const mine = gearArt(c, useEquipped(me.id));
  const theirs = gearArt(c, useEquipped(partner?.id ?? me.id));
  const pair = myHero !== undefined && theirHero !== undefined;
  useEffect(() => { if (pair) sfx.play('success'); }, [pair]);
  if (!myHero) return null;
  const meLeft = camp?.seats.a !== partner?.id;
  const [a, b] = meLeft || !theirHero ? [myHero, theirHero] : [theirHero, myHero];
  const title = say(pair ? WELCOME.both : WELCOME.one);
  return (
    <RpgScreen
      title={say(SHEET.title)} back={hubPath()} onBack={hubPath() ? undefined : nav.home}
      footer={(
        <div className="flex flex-col gap-1">
          {has('rpg-hub') && <Button block onClick={() => nav.open('rpg-hub')}>{say(WELCOME.map)}</Button>}
          <Button block variant={has('rpg-hub') ? 'ghost' : 'primary'} onClick={() => nav.go(paths.hero(me.id), { replace: true })}>{say(WELCOME.look)}</Button>
        </div>
      )}
    >
      <div className="flex flex-col items-center gap-4 pt-4 text-center" data-testid="welcome">
        <Backdrop className="flex h-60 w-full items-end justify-center rounded-card pb-3 shadow-card">
          {pair && b ? (
            <HeroPair
              a={a.look} b={b.look} scene="high-paw" size={200} ids={[a.memberId, b.memberId]} gearA={meLeft ? mine : theirs} gearB={meLeft ? theirs : mine}
              title={`${a.name} and ${b.name}, paws up, on one line.`}
            />
          ) : (
            <div className="flex items-end justify-center">
              <HeroFigure look={myHero.look} gearArt={mine} pose="cheer" size={176} title={describeLook(myHero.look, { name: myHero.name, gearArt: mine, pose: 'cheer' })} />
              <HeroSilhouette size={140} />
            </div>
          )}
        </Backdrop>
        <h2 className="font-display text-3xl font-semibold">{title}</h2>
        <p className="max-w-xs text-balance">
          {pair && b ? say(WELCOME.bothBody, { a: a.name, b: b.name }) : partner ? say(WELCOME.oneBody, { partner: partner.name }) : say(WELCOME.oneAlone)}
        </p>
        {joined > 1 && <p className="font-bold">{say(WELCOME.joins, { n: joined })}</p>}
      </div>
    </RpgScreen>
  );
}
