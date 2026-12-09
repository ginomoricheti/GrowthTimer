import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useBusyIndicator } from './useBusyIndicator';

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('useBusyIndicator', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows nothing for work that is quick', () => {
    const { result, rerender } = renderHook(({ active }) => useBusyIndicator(active), { initialProps: { active: true } });

    advance(100);
    rerender({ active: false });
    advance(1000);

    expect(result.current).toBe(false);
  });

  it('appears once the work has taken long enough to notice', () => {
    const { result } = renderHook(() => useBusyIndicator(true));

    expect(result.current).toBe(false);
    advance(160);
    expect(result.current).toBe(true);
  });

  it('stays a little after the work ends, instead of flickering', () => {
    const { result, rerender } = renderHook(({ active }) => useBusyIndicator(active), { initialProps: { active: true } });
    advance(160); // shown
    rerender({ active: false });

    advance(300);
    expect(result.current).toBe(true);
    advance(300);
    expect(result.current).toBe(false);
  });

  it('keeps the indicator when new work starts while it is still shown', () => {
    const { result, rerender } = renderHook(({ active }) => useBusyIndicator(active), { initialProps: { active: true } });
    advance(160);
    rerender({ active: false });
    advance(100);
    rerender({ active: true });
    advance(2000);

    expect(result.current).toBe(true);
  });
});
