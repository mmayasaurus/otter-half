import { useLayoutEffect, useRef, useState } from 'react';

/** Whether an element draws anything: a widget or a contributed block may render null, now or later. */
export function useFilled<E extends HTMLElement>(): [React.RefObject<E | null>, boolean] {
  const ref = useRef<E>(null);
  const [filled, setFilled] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = (): void => setFilled(el.childElementCount > 0 || (el.textContent ?? '').trim() !== '');
    read();
    const watch = new MutationObserver(read);
    watch.observe(el, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  return [ref, filled];
}
