// About, privacy in plain words, and credits.
import { Screen } from '@/core/ui';

const PRIVACY = [
  ['Only the two of you', 'Everything on your Raft is visible to its two members and nobody else. Things marked private stay with the person who wrote them.'],
  ['No accounts, no ads, no tracking', 'There is no email or password, nothing is sold, and no analytics or outside services are loaded.'],
  ['Where it lives', 'A copy is on each of your devices, and one on the server that keeps you in sync. The server stores it unscrambled so it can deliver it, so treat it like any small private website.'],
  ['Your devices are your keys', 'Whoever holds a signed-in phone can open the Raft. Keep a second device linked, or download a copy now and then, in case a phone is lost.'],
  ['Yours to take or delete', 'Download everything, or delete the whole Raft, from Settings at any time. Deleting is final for both of you.'],
] as const;

export function AboutScreen() {
  return (
    <Screen title="About Otter Half">
      <div className="mx-auto flex max-w-[34rem] flex-col gap-7">
        <div className="flex items-center gap-4">
          <img src="/favicon.svg" alt="" width={84} height={84} className="shrink-0 rounded-[1.6rem] shadow-card" />
          <p className="text-ink-2">A private little world for two. Named after sea otters, who hold hands while they sleep so they do not drift apart.</p>
        </div>
        <section>
          <h2 className="mb-3 font-display text-[1.3rem] font-semibold text-ink">Your privacy</h2>
          <dl className="flex flex-col gap-4">
            {PRIVACY.map(([term, text]) => (
              <div key={term}>
                <dt className="font-extrabold text-ink">{term}</dt>
                <dd className="mt-0.5 text-ink-2">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2 className="mb-2 font-display text-[1.3rem] font-semibold text-ink">A note on self-care</h2>
          <p className="text-ink-2">The calm exercises, check-ins and goals are here to support you. They are not medical advice or a substitute for care. If you are struggling, please reach out to someone you trust or to a professional near you.</p>
        </section>
        <section>
          <h2 className="mb-2 font-display text-[1.3rem] font-semibold text-ink">Credits</h2>
          <p className="text-ink-2">Every otter, game, sound and word was made for this app. The lettering is Fraunces and Nunito, both under the SIL Open Font License. Icons are from Lucide (ISC). Built with React, Motion, Vite and Tailwind CSS (MIT).</p>
        </section>
      </div>
    </Screen>
  );
}
