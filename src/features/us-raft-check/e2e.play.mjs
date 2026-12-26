// Two phones, one Raft Check in each mode (spec section 10, item 20, and the parts of 2-18 a browser can show).
//   node scripts/play.mjs us-raft-check            (phone B runs at 360 px in the dark theme)
// The Jar (us-jar), the Calendar (us-calendar) and the Almanac (us-almanac) are opened through links.
export const timeout = 900;

const SDK = '/src/core/sdk/index.ts';
const S = 'us-raft-check.sessions';
const H = 'us-raft-check.halves';
const SLOW = { timeout: 30_000 };

export default async function ({ a, b, pair, shot, step, expect, open, goto, reload, allowErrors, log }) {
  const nameA = pair.a.name;
  const nameB = pair.b.name;
  const btn = (p, name, exact = true) => p.getByRole('button', { name, exact });
  const box = (p, name) => p.getByRole('textbox', { name });
  const heading = (p, name) => p.getByRole('heading', { name });
  const dialog = (p) => p.getByRole('dialog').or(p.getByRole('alertdialog'));
  const fits = async (p) => expect(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const docs = (p, coll) => p.evaluate(async ([sdk, c]) => {
    const { db } = await import(sdk);
    await db.load(c);
    return db.list(c).map((d) => ({ id: d.id, data: d.data }));
  }, [SDK, coll]);
  const pearls = async (p) => (await docs(p, 'core.wallet')).find((d) => d.id === 'wallet')?.data.pearls ?? 0;
  const next = (p) => btn(p, 'Next').click();
  const notes = async () => (await docs(a, 'us-common-kit.thanks')).length;
  const pressFor = async (p, name) => {
    const target = btn(p, `Hold for ${name}`);
    await target.scrollIntoViewIfNeeded();
    const at = await target.boundingBox();
    await p.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await p.mouse.down();
    await p.waitForTimeout(1500);
    await p.mouse.up();
  };

  await b.setViewportSize({ width: 360, height: 780 });
  await b.emulateMedia({ colorScheme: 'dark' });
  await b.evaluate(() => localStorage.setItem('oh.pref.theme', JSON.stringify('dark')));
  await reload(b);

  await step('first visit: one obvious thing to do', async () => {
    await expect(heading(a, 'Five minutes?')).toBeVisible(SLOW);
    await expect(heading(b, 'Five minutes?')).toBeVisible(SLOW);
    await expect(a.getByText('A small ritual for two.')).toBeVisible();
    await fits(a);
    await fits(b);
  });
  await shot('01-home');

  await step('A tucks a note away, only for A', async () => {
    await box(a, 'Tuck something away for the next one').fill('The way you fixed the lamp');
    await btn(a, 'Save note').click();
    await expect(a.getByText('note, only you can see it')).toBeVisible();
    await b.waitForTimeout(800);
    expect(await docs(b, 'us-raft-check.prep')).toEqual([]);
  });

  await step('A starts In our own time, Standard', async () => {
    await btn(a, 'Start').click();
    await a.getByText('In our own time').click();
    await a.getByRole('radio', { name: /Standard/ }).click();
    await expect(a.getByText("Yours and theirs don't have to match.")).toBeVisible();
    await a.waitForTimeout(500);
    await shot('02-start', a);
    await btn(a, 'Push off').click();
    await expect(heading(a, 'One thank-you')).toBeVisible(SLOW);
  });

  await step('the thank-you leaves at once, and only once', async () => {
    await box(a, 'Thank you for…').fill('Thank you for ');
    await a.getByRole('group', { name: 'From your notes' }).getByRole('button').first().click();
    await expect(box(a, 'Thank you for…')).toHaveValue(/The way you fixed the lamp/);
    await a.waitForTimeout(900);
    await shot('03-thanks', a);
    await btn(a, 'Drop it in the jar').click();
    await expect(a.getByText(`In the jar. ${nameB} can find it now.`)).toBeVisible(SLOW);
    expect(await notes()).toBe(1);
    await reload(a);
    await expect(a.getByText(`In the jar. ${nameB} can find it now.`)).toBeVisible(SLOW);
    expect(await notes()).toBe(1);
  });

  await step('A writes the rest', async () => {
    await next(a);
    await expect(heading(a, 'What went well for us this week')).toBeVisible();
    await expect(a.getByRole('img', { name: /Step 2 of 6/ })).toBeVisible();
    await box(a, 'What went well for us this week').fill('Laughing about the burnt toast');
    await next(a);
    await box(a, 'The week ahead').fill('Late Tuesday, buy bin bags');
    await a.waitForTimeout(700);
    await shot('04-week', a);
    await next(a);
    await expect(heading(a, 'Anything to talk through?')).toBeVisible();
    await a.getByText('Write it here').click();
    await btn(a, 'tired').click();
    await box(a, 'about…').fill('You always start the dishes at midnight');
    await expect(a.getByText(/tend to start a debate/)).toBeVisible();
    await a.waitForTimeout(400);
    await shot('05-topic-step', a);
    await btn(a, 'Fine as it is').click();
    await expect(a.getByText(/tend to start a debate/)).toHaveCount(0);
    await box(a, 'about…').fill('Late evenings that run on');
    await box(a, 'I would love…').fill('One early night together');
    await next(a);
    const picks = a.getByRole('group', { name: 'What would help, up to two' }).getByRole('button');
    await picks.nth(0).click();
    await picks.nth(2).click();
    await picks.nth(4).click();
    await expect(a.getByText("Two's plenty for one week")).toBeVisible();
    await box(a, 'In your own words').fill('A long hug at the door');
    await shot('06-ask', a);
    await next(a);
    await expect(heading(a, 'Something to look forward to')).toBeVisible();
    await box(a, 'Something to look forward to').fill('Pancakes on Saturday');
  });

  await step('until A tucks it in, B sees nothing of it', async () => {
    await b.waitForTimeout(1000);
    expect(await docs(b, S)).toEqual([]);
    expect(await docs(b, H)).toEqual([]);
    expect(await docs(b, 'us-raft-check.topics')).toEqual([]);
    expect(await docs(b, 'us-raft-check.drafts')).toEqual([]);
    await expect(heading(b, 'Five minutes?')).toBeVisible();
  });

  let id = '';
  await step('A tucks in the half with no connection; it arrives later', async () => {
    allowErrors(/ERR_INTERNET_DISCONNECTED/, /WebSocket/i, /Failed to fetch/i, /Failed to load resource/i, /net::ERR/);
    await a.context().setOffline(true);
    await btn(a, 'Tuck in my half').click();
    await expect(a.getByText('What you tucked in')).toBeVisible(SLOW);
    await expect(a.getByText('Pancakes on Saturday')).toBeVisible();
    await a.waitForTimeout(900);
    await shot('07-mine-only-offline', a);
    await a.context().setOffline(false);
    await expect.poll(async () => (await docs(b, S)).length, { timeout: 60_000 }).toBe(1);
    id = (await docs(b, S))[0].id;
    expect((await docs(a, 'us-raft-check.prep')).every((d) => d.data.usedIn === id)).toBe(true);
    expect(await docs(a, 'us-raft-check.drafts').then((d) => d.every((x) => !x.data?.body))).toBe(true);
  });

  await step('take it back, then tuck in again: the words return, the thank-you is not given twice', async () => {
    await btn(a, 'Unsend').click();
    await expect(heading(a, "You've got a half on the go.")).toBeVisible(SLOW);
    await expect.poll(async () => (await docs(b, 'us-raft-check.topics')).length, SLOW).toBe(0);
    await btn(a, 'Carry on').click();
    await expect(a.getByText(`In the jar. ${nameB} can find it now.`)).toBeVisible();
    for (let i = 0; i < 5; i++) await next(a);
    await expect(box(a, 'Something to look forward to')).toHaveValue('Pancakes on Saturday');
    await btn(a, 'Tuck in my half').click();
    await expect(a.getByText('What you tucked in')).toBeVisible(SLOW);
    expect(await notes()).toBe(1);
    expect((await docs(a, S)).map((d) => d.id)).toEqual([id]);
  });

  await step('A edits the sealed half', async () => {
    await btn(a, 'Edit').click();
    await expect(a.getByText('Already in the jar')).toBeVisible(SLOW);
    await next(a);
    await box(a, 'What went well for us this week').fill('Laughing about the burnt toast, twice');
    for (let i = 0; i < 4; i++) await next(a);
    await btn(a, 'Save changes').click();
    await expect(a.getByText('Laughing about the burnt toast, twice')).toBeVisible(SLOW);
  });

  await step('B hears about it, and sees a closed clam and no content', async () => {
    const news = (await docs(b, 'core.inbox')).map((d) => JSON.stringify(d.data));
    expect(news.filter((n) => n.includes('dropped sea glass in the jar'))).toHaveLength(1);
    expect(news.filter((n) => n.includes('left their half of the Raft Check'))).toHaveLength(1);
    expect(news.join()).not.toMatch(/toast|Pancakes|talk through|early night|evenings/);
    // Gifts wait under wax, so neither bottle says which one it is.
    for (let i = 0; i < 2 && !b.url().includes(`/check/${id}`); i++) {
      await goto(b, '/inbox');
      await b.getByRole('button', { name: /^Open: / }).first().click(SLOW);
      await expect(b).toHaveURL(/us-jar|us-raft-check/, SLOW);
    }
    await expect(heading(b, `${nameA} left their half.`)).toBeVisible(SLOW);
    for (const words of ['toast', 'Pancakes', 'bin bags', 'talk through', 'early night']) await expect(b.getByText(words)).toHaveCount(0);
    await b.waitForTimeout(500);
    await shot('08-theirs-only', b);
    await open(b, '/');
    await expect(heading(b, `${nameA} left their half. Add yours and both open.`)).toBeVisible();
    await fits(b);
    await shot('09-home-answer', b);
  });

  await step('B turns over the thank-you and does a Quick half', async () => {
    await btn(b, 'Add mine').click();
    await expect(b.getByRole('img', { name: /Step 1 of 3/ })).toBeVisible(SLOW);
    await btn(b, `Turn over a piece from ${nameA}`).click();
    await expect(b.getByText(/fixed the lamp/)).toBeVisible();
    await b.waitForTimeout(600);
    await fits(b);
    await shot('10-tray', b);
    await btn(b, 'Skip').click();
    await box(b, 'The week ahead').fill('Quiet one, home by six');
    await next(b);
    await box(b, 'In your own words').fill('Tea in the morning');
    await fits(b);
    await b.waitForTimeout(500);
    await shot('11-quick-ask', b);
    await btn(b, 'Tuck in my half').click();
  });

  await step('both are in: B opens them', async () => {
    await expect(btn(b, 'Open')).toBeVisible(SLOW);
    await b.waitForTimeout(600);
    await shot('12-ready', b);
    await btn(b, 'Open').click();
    await expect(b.getByText('Laughing about the burnt toast, twice')).toBeVisible(SLOW);
    await expect(b.getByText('Tea in the morning')).toBeVisible();
    await expect(b.getByText('Your first notch on the paddle.')).toBeVisible();
    await expect(heading(b, 'To talk through')).toBeVisible();
    await expect(b.getByText('Late evenings that run on')).toHaveCount(0);
    await fits(b);
    await b.waitForTimeout(1400);
    await shot('13-assembled', b);
    await b.getByText(/has something to talk through/).scrollIntoViewIfNeeded();
    await shot('14-assembled-lower', b);
  });

  await step('the topic opens on its own quiet page, and B says back what they heard', async () => {
    await b.getByText(/has something to talk through/).click();
    await expect(b.getByText('Late evenings that run on')).toBeVisible(SLOW);
    await fits(b);
    await b.waitForTimeout(500);
    await shot('15-topic', b);
    await box(b, "What I'm hearing is…").fill('You would like the evening to end sooner');
    await btn(b, 'Send').click();
    await expect(b.getByRole('button', { name: /^Comments on/ })).toHaveAccessibleName(/, 1\b/, SLOW);
    await btn(b, 'Need a breather').click();
    await btn(b, 'Tomorrow').click();
    await expect(b.getByRole('button', { name: /^Comments on/ })).toHaveAccessibleName(/, 2\b/, SLOW);
  });

  await step('A opens too; two Pearls, once', async () => {
    await open(a, `/check/${id}`);
    await btn(a, 'Open').click();
    await expect(a.getByText('Quiet one, home by six')).toBeVisible(SLOW);
    await expect(a.getByText('You wrote something to talk through.')).toBeVisible();
    await expect.poll(() => pearls(a), SLOW).toBe(2);
    await a.waitForTimeout(1500);
    await shot('16-assembled-a', a);
    await reload(a);
    await expect(a.getByText('Quiet one, home by six')).toBeVisible(SLOW);
    await expect(a.getByText('Your first notch on the paddle.')).toHaveCount(0);
  });

  await step('both Homes: one notch and the other one’s wish', async () => {
    await open(a, '/');
    await open(b, '/');
    for (const [p, name, wish] of [[a, nameB, 'Tea in the morning'], [b, nameA, 'A long hug at the door']]) {
      await expect(p.getByText('One notch on the paddle')).toBeVisible(SLOW);
      await expect(heading(p, `${name} would love:`)).toBeVisible();
      await expect(p.getByText(wish)).toBeVisible();
      await expect(heading(p, "This week's is done.")).toBeVisible();
    }
    await expect(a.getByRole('checkbox')).toHaveCount(0);
    await shot('17-home-done');
    await btn(a, 'Something landed? Say thanks').click();
    await expect(a).toHaveURL(/us-jar/, SLOW);
    await a.waitForTimeout(700);
    await shot('18-jar-prefilled', a);
  });

  let room = '';
  await step('A starts a Quick one side by side; B sees where it is', async () => {
    await open(a, '/start?mode=room');
    await a.getByRole('radio', { name: /Quick/ }).click();
    await btn(a, 'Push off').click();
    await expect(a).toHaveURL(/room\//, SLOW);
    room = a.url().split('/room/')[1];
    await expect(heading(a, 'One thank-you')).toBeVisible(SLOW);
    await expect(heading(b, `Side by side on ${nameA}'s phone.`)).toBeVisible(SLOW);
    await a.waitForTimeout(800);
    await fits(a);
    await shot('19-room-thanks');
  });

  const beat = async () => (await docs(a, S)).find((d) => d.id === room)?.data.room.beat;
  await step('the paddle changes hands, and a reload keeps the place', async () => {
    const holder = async () => (await a.getByText(/has the paddle$/).first().innerText()).replace(' has the paddle', '');
    const first = await holder();
    await a.getByRole('button', { name: /^Pass the paddle to/ }).click();
    await expect.poll(holder).not.toBe(first);
    await next(a);
    await expect(a.getByText('You have the paddle together', { exact: true })).toBeVisible();
    await expect(a.getByText('Now one out loud.')).toHaveCount(0);
    await box(a, 'One note for both of you').fill('Bin bags, stamps');
    await a.waitForTimeout(900);
    await fits(a);
    await shot('20-room-week', a);
    await reload(a);
    await expect(heading(a, 'The week ahead')).toBeVisible(SLOW);
    await expect(box(a, 'One note for both of you')).toHaveValue('Bin bags, stamps');
    expect(await beat()).toBe('week');
  });

  await step('a breather has a time, the same on both phones', async () => {
    await btn(a, 'More for this session').click();
    await a.getByRole('menuitem', { name: 'Need a breather' }).click();
    await btn(a, 'Take a breather').click();
    const line = a.getByRole('heading', { name: /^Breather\. Back at/ });
    await expect(line).toBeVisible(SLOW);
    const clock = (await line.innerText()).match(/at (.+)\.$/)[1];
    await open(b, `/room/${room}`);
    await expect(b.getByRole('heading', { name: `Breather. Back at ${clock}.` })).toBeVisible(SLOW);
    await expect(b.getByText(nameA)).toHaveCount(0);
    await fits(b);
    await b.waitForTimeout(500);
    await shot('21-breather');
    await reload(a);
    await expect(line).toBeVisible(SLOW);
    await btn(a, "We're back").click();
    await expect(heading(a, 'The week ahead')).toBeVisible();
  });

  await step('through to the end: both names held', async () => {
    await next(a);
    await a.getByRole('button', { name: /^Pass the paddle to/ }).click();
    await next(a);
    await expect(heading(a, 'Paddle down.')).toBeVisible();
    await a.waitForTimeout(500);
    await shot('22-close', a);
    await pressFor(a, nameA);
    await expect(a.getByText(`And ${nameB}.`)).toBeVisible();
    await pressFor(a, nameB);
    await expect(a.getByText('One more notch.')).toBeVisible(SLOW);
    await a.waitForTimeout(1300);
    await shot('23-closed', a);
    const doc = (await docs(a, S)).find((d) => d.id === room).data;
    expect(doc.room.topics).toBeUndefined();
    expect(doc.room.beat).toBe('close');
    await expect(b).toHaveURL(new RegExp(`/check/${room}$`), SLOW);
  });

  await step('two in the log on both phones, and still two Pearls', async () => {
    for (const p of [a, b]) {
      await open(p, '/log');
      await expect(p.getByText('2 Raft Checks')).toBeVisible(SLOW);
      await expect(p.getByText(/talk through|Late evenings|early night/)).toHaveCount(0);
      await fits(p);
    }
    await shot('24-log');
    await a.waitForTimeout(2500);
    expect(await pearls(a)).toBe(2);
  });

  await step('Standard side by side: the gate, the facing layout and say-back', async () => {
    await open(b, '/start?mode=room');
    await b.getByRole('radio', { name: /Standard/ }).click();
    await btn(b, 'Push off').click();
    await expect(heading(b, 'One thank-you')).toBeVisible(SLOW);
    room = b.url().split('/room/')[1];
    for (let i = 0; i < 3; i++) {
      await btn(b, 'More for this session').click();
      await b.getByRole('menuitem', { name: 'Skip this step' }).click();
    }
    await expect(heading(b, 'Anything to talk through?')).toBeVisible();
    await expect(btn(b, 'Nothing tonight')).toBeVisible();
    await b.getByRole('switch', { name: `${nameA} has one` }).click();
    await fits(b);
    await b.waitForTimeout(500);
    await shot('25-gate', b);
    await btn(b, 'Go on').click();
    await expect(b.getByText(/^Your job: listen/)).toBeVisible();
    await expect(b.getByRole('textbox')).toHaveCount(0);
    await fits(b);
    await b.waitForTimeout(500);
    await shot('26-facing', b);
    await btn(b, "That's it from me").click();
    await expect(b.getByRole('textbox')).toHaveCount(0);
    await b.waitForTimeout(400);
    await shot('27-echo', b);
    await btn(b, 'Not quite, let me try again').click();
    await btn(b, "We're on the same side").click();
    await b.waitForTimeout(400);
    await shot('28-same-side', b);
    await btn(b, "That's it from me").click();
    await btn(b, "Yes, that's it").click();
    await b.waitForTimeout(400);
    await shot('29-after', b);
  });

  await step('Continue here moves it to the other phone', async () => {
    await open(a, `/room/${room}`);
    await btn(a, 'Continue here').click();
    await expect(heading(a, /don't get solved/)).toBeVisible(SLOW);
    await expect(b.getByText(`Side by side on ${nameA}'s phone.`)).toBeVisible(SLOW);
    await btn(a, 'Go on').click();
    await btn(a, 'More for this session').click();
    await a.getByRole('menuitem', { name: 'Stop here for tonight' }).click();
    await expect(a.getByText('Set aside. Nothing owed.')).toBeVisible();
    const doc = (await docs(a, S)).find((d) => d.id === room).data;
    expect(JSON.stringify(doc)).not.toMatch(/topic/);
    await open(a, '/log');
    await expect(a.getByText('2 Raft Checks')).toBeVisible(SLOW);
  });

  await step('notes, settings, thread and odd addresses', async () => {
    await open(a, '/prep');
    await expect(a.getByText('Nothing tucked away.')).toBeVisible(SLOW);
    await box(a, 'Tuck something away').fill('Ask about the boat trip');
    await btn(a, 'Logistics').click();
    await btn(a, 'Save note').click();
    await expect(a.getByRole('list', { name: 'My notes' }).getByText('Ask about the boat trip')).toBeVisible();
    await shot('30-prep', a);
    await open(b, '/settings');
    await expect(b.getByRole('switch', { name: /Tide ring/ })).toBeVisible(SLOW);
    await fits(b);
    await shot('31-settings', b);
    await btn(b, 'Bigger than an app').click();
    await b.waitForTimeout(800);
    await shot('32-bigger', b);
    await open(a, '/check/2020-W01-1');
    await expect(a.getByText('That one has drifted off')).toBeVisible(SLOW);
    await open(a, '/half/nonsense');
    await expect(a).toHaveURL(/half\/thanks/, SLOW);
    log('done');
  });
}
