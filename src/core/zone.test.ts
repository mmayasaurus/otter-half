import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deviceZone } from './zone';

const fake = (zone: string) =>
  vi.spyOn(Intl, 'DateTimeFormat').mockImplementation((() => ({ resolvedOptions: () => ({ timeZone: zone }) })) as never);

describe('deviceZone', () => {
  beforeEach(() => void vi.useFakeTimers({ now: Date.UTC(2027, 0, 13, 12) }));
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('asks the platform once for many questions, and again after a few seconds', () => {
    const asked = fake('Europe/Berlin');
    for (let i = 0; i < 500; i++) expect(deviceZone()).toBe('Europe/Berlin');
    expect(asked).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_001);
    expect(deviceZone()).toBe('Europe/Berlin');
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it('notices a traveller at once: another offset is another zone', () => {
    fake('Europe/Berlin');
    vi.spyOn(Date.prototype, 'getTimezoneOffset').mockReturnValue(-60);
    expect(deviceZone()).toBe('Europe/Berlin');
    vi.mocked(Intl.DateTimeFormat).mockImplementation((() => ({ resolvedOptions: () => ({ timeZone: 'Asia/Tokyo' }) })) as never);
    vi.mocked(Date.prototype.getTimezoneOffset).mockReturnValue(-540);
    expect(deviceZone()).toBe('Asia/Tokyo');
  });

  it('says UTC when the platform has no answer', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation((() => { throw new Error('no zones'); }) as never);
    expect(deviceZone()).toBe('UTC');
  });
});
