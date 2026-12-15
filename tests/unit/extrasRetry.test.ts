import { afterEach, describe, expect, it, vi } from 'vitest';

// Review 19: a failed fetch of the photographic look's extras was asked for again every frame.
describe('the look extras after a failed fetch', () => {
  afterEach(() => {
    vi.doUnmock('../../src/render/look/extras');
    vi.resetModules();
    vi.useRealTimers();
  });

  it('are not asked for again until EXTRAS_RETRY_MS has passed', async () => {
    vi.resetModules();
    let calls = 0;
    vi.doMock('../../src/render/look/extras', () => {
      calls++;
      throw new Error('offline');
    });
    const look = await import('../../src/render/look/look');
    const { EXTRAS_RETRY_MS } = await import('../../src/render/look/lookConfig');
    expect(await look.loadLookExtras()).toBe(false);
    expect(look.lookExtrasFailed()).toBe(true);
    const before = calls;
    for (let i = 0; i < 60; i++) expect(await look.loadLookExtras()).toBe(false);
    expect(calls).toBe(before);
    expect(EXTRAS_RETRY_MS).toBeGreaterThanOrEqual(5000);
  });
});
