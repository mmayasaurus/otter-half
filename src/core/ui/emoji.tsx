// EmojiPicker: a small curated set in the app's own order, with the person's recent picks first.
import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { usePref } from '@/core/prefs';
import { cx } from './internal';
import { rovingIndex, useSafeId } from './controls';

export interface EmojiCategory {
  id: string;
  name: string;
  icon: string;
  emojis: readonly string[];
}

const split = (s: string): string[] => s.trim().split(/\s+/);

export const EMOJI_CATEGORIES: readonly EmojiCategory[] = [
  { id: 'faces', name: 'Faces', icon: '😊', emojis: split('😀 😄 😁 😆 😅 😂 🤣 😊 🙂 🙃 😉 😌 😍 🥰 😘 😋 😜 🤪 😎 🤩 🥳 😏 🤔 🤨 😐 🙄 😬 😴 🥱 😪 😮 😲 🥺 😢 😭 😤 😳 🤯 🥵 🥶 😇 🤗 🤭 🤫 🫠 🫶 🤠 👻 🤖 😺') },
  { id: 'hands', name: 'People and hands', icon: '👋', emojis: split('👋 👍 👎 👌 🤞 ✌️ 🤟 🤙 👏 🙌 🤝 🙏 💪 ✍️ 💅 👀 🫂 💃 🕺 🧘 🚶 🏃 🏊 🚴 🛀 🛌 🧑‍🍳 🧑‍🎨 🧑‍🚀 🧙 🧜 🧚') },
  { id: 'hearts', name: 'Hearts and sparkles', icon: '❤️', emojis: split('❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💖 💗 💓 💞 💕 💘 💝 💌 💋 ✨ 🌟 ⭐ 💫 🎉 🎊 🎈 🎁 🎀 🏆 🥇 👑 💎 🔥 💯 ✅ ❌ ❓ ❗ 💤 💬 🎵') },
  { id: 'sea', name: 'Sea and animals', icon: '🦦', emojis: split('🦦 🐚 🌊 🐠 🐟 🐡 🦈 🐙 🦑 🦀 🦞 🦐 🐳 🐋 🐬 🦭 🐢 🐧 🦆 🦢 🐸 🐶 🐱 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐵 🐔 🦉 🦋 🐝 🐞 🐌 🦔 🦥 🦄') },
  { id: 'nature', name: 'Nature and weather', icon: '🌿', emojis: split('🌿 🌱 🌳 🌲 🌴 🌵 🍀 🍁 🍂 🍄 🌸 🌺 🌻 🌼 🌷 🌹 💐 🪴 ☀️ 🌤️ ⛅ 🌧️ ⛈️ ❄️ ⛄ 🌈 🌙 🌛 🌍 🪨 🏖️ 🏝️ ⛰️ 🌋 🌅 🌃') },
  { id: 'food', name: 'Food and drink', icon: '🍓', emojis: split('🍓 🍎 🍌 🍇 🍉 🍊 🍋 🍑 🍒 🥝 🍍 🥑 🥕 🌽 🍅 🥦 🧄 🍞 🥐 🥨 🧀 🥚 🥞 🧇 🥓 🍔 🍟 🍕 🌭 🌮 🌯 🥗 🍝 🍜 🍣 🍱 🥟 🍛 🍿 🍩 🍪 🎂 🧁 🍫 🍦 ☕ 🍵 🧃 🥤 🧋 🥛 🍽️') },
  { id: 'play', name: 'Play and make', icon: '🎲', emojis: split('🎲 🎮 🕹️ 🧩 ♟️ 🃏 🎯 🎳 ⚽ 🏀 🏈 ⚾ 🎾 🏐 🏓 🏸 ⛳ 🎣 🤿 🎿 🛹 🛼 🎸 🎹 🥁 🎤 🎧 🎬 📷 🎨 🖍️ ✏️ 📚 📖 🧶 🪡') },
  { id: 'home', name: 'Home and plans', icon: '🏡', emojis: split('🏡 🛋️ 🛏️ 🛁 🚿 🧼 🧺 🧹 🗑️ 🍳 🔪 🕯️ 💡 🔑 🔧 🔨 🪛 📦 🛒 🧾 💰 💳 💊 🩹 🐾 📝 📅 ⏰ ⏳ 📌 📎 ✂️ 📱 💻 📺 🔋 ✉️ 📮 🎒 👕 👗 👟') },
  { id: 'travel', name: 'Out and about', icon: '⛺', emojis: split('⛺ 🏕️ 🚗 🚕 🚌 🚲 🛵 🚂 🚆 🚇 ✈️ 🛫 🚀 ⛵ 🛶 ⛴️ ⚓ 🗺️ 🧭 🧳 🎟️ 🎡 🎢 🎪 🏟️ 🏛️ 🏰 🗼 🗽 🌉 🏨 🍻 🥂 🍷 🎭 🛍️') },
];

const RECENT_KEY = 'ui.recentEmoji';
const RECENT_MAX = 16;

export interface EmojiPickerProps {
  /** Names the picker for screen readers. */
  label: string;
  value: string | null | undefined;
  onChange: (emoji: string) => void;
  /** Offer only these (no categories, no recents). */
  options?: readonly string[];
  className?: string;
}

export function EmojiPicker({ label, value, onChange, options, className }: EmojiPickerProps) {
  const id = useSafeId('emoji');
  const [recentRaw, setRecent] = usePref<string[]>(RECENT_KEY, []);
  const recent = useMemo(() => (Array.isArray(recentRaw) ? recentRaw.filter((e) => typeof e === 'string') : []), [recentRaw]);
  // Order recents once per opening so buttons do not move under the finger.
  const [shownRecent] = useState(recent);
  const cats: readonly EmojiCategory[] = shownRecent.length > 0 ? [{ id: 'recent', name: 'Recent', icon: '🕘', emojis: shownRecent }, ...EMOJI_CATEGORIES] : EMOJI_CATEGORIES;
  const [cat, setCat] = useState(() => cats.find((c) => value && c.emojis.includes(value))?.id ?? cats[0].id);
  const current = cats.find((c) => c.id === cat) ?? cats[0];
  const list = options ?? current.emojis;
  const grid = useRef<HTMLDivElement>(null);
  const selected = value ? list.indexOf(value) : -1;
  const [cursor, setCursor] = useState(0);
  const tabStop = selected >= 0 ? selected : Math.min(cursor, list.length - 1);

  const pick = (emoji: string) => {
    if (!options) setRecent([emoji, ...recent.filter((e) => e !== emoji)].slice(0, RECENT_MAX));
    onChange(emoji);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(grid.current?.querySelectorAll<HTMLElement>('button') ?? []);
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    let next: number | null;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const cols = Math.max(1, buttons.filter((b) => b.offsetTop === buttons[0].offsetTop).length);
      next = i + (event.key === 'ArrowDown' ? cols : -cols);
      if (next < 0 || next >= buttons.length) next = i;
    } else next = rovingIndex(event.key, i, buttons.map(() => false));
    if (next === null) return;
    event.preventDefault();
    setCursor(next);
    buttons[next]?.focus();
  };

  return (
    <div className={cx('oh-emoji', className)}>
      {!options && (
        <div className="oh-emoji__cats" role="tablist" aria-label={`${label}: groups`}>
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={c.id === current.id}
              aria-controls={`${id}-grid`}
              aria-label={c.name}
              className="oh-emoji__cat"
              onClick={() => {
                setCat(c.id);
                setCursor(0);
                if (grid.current) grid.current.scrollTop = 0;
              }}
            >
              <span aria-hidden="true">{c.icon}</span>
            </button>
          ))}
        </div>
      )}
      <div ref={grid} id={`${id}-grid`} className="oh-emoji__grid" role="radiogroup" aria-label={options ? label : `${label}: ${current.name}`} onKeyDown={onKeyDown}>
        {list.map((e, i) => (
          <button key={e} type="button" role="radio" aria-checked={e === value} tabIndex={i === tabStop ? 0 : -1} className="oh-emoji__btn" onClick={() => pick(e)}>
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
