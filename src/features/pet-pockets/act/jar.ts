// The comfort jar's writes (spec 4.8). A draw touches nothing shared, so the writer's phone cannot tell.
import { rng } from '@/core/gamekit';
import { day } from '@/core/services';
import { db, newId, now } from '@/core/sdk';
import { OTTER_IDS, OTTER_LINES } from '../content/jar';
import { C, json } from '../data';
import { JAR_LINE_MAX } from '../limits';
import { EMPTY_JAR, canAddLine, drawFromJar, drawsLeft, spendDraw } from '../logic/jar';
import { cleanText } from '../logic/text';
import type { JarLineDoc, KeptDoc, MeDoc } from '../types';

export interface DrawnLine { keptId: string; text: string; source: 'partner' | 'otter' }

/** null when today's three are drawn. */
export async function draw(meId: string, partnerId: string | null): Promise<DrawnLine | null> {
  await Promise.all([db.load(C.me), db.load(C.jar)]);
  const state = db.get<MeDoc>(C.me, meId)?.data?.jar ?? EMPTY_JAR;
  const today = day.today();
  if (drawsLeft(state, today) === 0) return null;
  const lines = partnerId ? db.list<JarLineDoc>(C.jar).filter((d) => d.data?.by === partnerId) : [];
  const random = rng(`${meId}|jar|${state.n}`);
  const got = drawFromJar({ partnerIds: lines.map((l) => l.id).sort(), otterIds: OTTER_IDS, state, rand: () => random.next() });
  const text = (got.source === 'partner' ? lines.find((l) => l.id === got.id)?.data.text : OTTER_LINES.find((l) => l.id === got.id)?.text) ?? '';
  const keptId = newId();
  const kept: KeptDoc = { kind: 'word', text, from: got.source === 'partner' && partnerId ? partnerId : 'otter', at: now(), lineId: got.id };
  await db.batch([
    { op: 'set', coll: C.kept, id: keptId, data: json(kept), opts: { private: true } },
    { op: 'merge', coll: C.me, id: meId, patch: json({ jar: spendDraw(got.next, today) }), opts: { private: true } },
  ]);
  return { keptId, text, source: got.source };
}

export function addLine(meId: string, raw: string): boolean {
  const cleaned = cleanText(raw, JAR_LINE_MAX);
  if (!cleaned.ok || !canAddLine(db.list<JarLineDoc>(C.jar).filter((d) => d.data?.by === meId).length)) return false;
  void db.set<JarLineDoc>(C.jar, newId(), { by: meId, text: cleaned.text, at: now() });
  return true;
}
export function editLine(id: string, raw: string): boolean {
  const cleaned = cleanText(raw, JAR_LINE_MAX);
  if (!cleaned.ok) return false;
  void db.merge<JarLineDoc>(C.jar, id, { text: cleaned.text, editedAt: now() });
  return true;
}
/** Returns the way back, which stays shut while the jar is brim-full. */
export function removeLine(id: string): () => void {
  const line = db.get<JarLineDoc>(C.jar, id)?.data;
  void db.del(C.jar, id);
  return () => {
    if (line && canAddLine(db.list<JarLineDoc>(C.jar).filter((d) => d.data?.by === line.by).length)) void db.set<JarLineDoc>(C.jar, id, line);
  };
}
