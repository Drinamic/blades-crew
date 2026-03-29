import { renderHook } from '@testing-library/react';
import { usePolling } from '../usePolling';

describe('usePolling', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calls callback immediately when immediate=true (default)', () => {
    const callback = vi.fn();
    renderHook(() => usePolling(callback, { interval: 1000 }));
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('does not call callback immediately when immediate=false', () => {
    const callback = vi.fn();
    renderHook(() => usePolling(callback, { interval: 1000, immediate: false }));
    expect(callback).not.toHaveBeenCalled();
  });

  it('calls callback again at each interval', () => {
    const callback = vi.fn();
    renderHook(() => usePolling(callback, { interval: 1000 }));
    expect(callback).toHaveBeenCalledTimes(1); // immediate call
    vi.advanceTimersByTime(1000);
    expect(callback).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1000);
    expect(callback).toHaveBeenCalledTimes(3);
  });

  it('does not call callback when enabled=false', () => {
    const callback = vi.fn();
    renderHook(() => usePolling(callback, { enabled: false, interval: 1000 }));
    vi.advanceTimersByTime(5000);
    expect(callback).not.toHaveBeenCalled();
  });

  it('stops polling on unmount', () => {
    const callback = vi.fn();
    const { unmount } = renderHook(() => usePolling(callback, { interval: 1000 }));
    callback.mockClear();
    unmount();
    vi.advanceTimersByTime(5000);
    expect(callback).not.toHaveBeenCalled();
  });
});
