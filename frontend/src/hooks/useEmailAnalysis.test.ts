import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PreferencesProvider } from '../contexts/PreferencesContext';
import { useEmailAnalysis } from './useEmailAnalysis';

const wrapper = ({ children }: { children: ReactNode }) =>
  createElement(PreferencesProvider, null, children);

describe('useEmailAnalysis hook', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('aborts the previous in-flight request when analyze is called again', async () => {
    const signals: AbortSignal[] = [];
    let resolveSecond!: (res: Response) => void;

    vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce((_, init) => {
        signals.push(init!.signal!);
        return new Promise<Response>(() => {});
      })
      .mockImplementationOnce((_, init) => {
        signals.push(init!.signal!);
        return new Promise<Response>((resolve) => {
          resolveSecond = resolve;
        });
      });

    const { result } = renderHook(() => useEmailAnalysis(), { wrapper });

    act(() => {
      void result.current.analyze('first email');
    });
    expect(result.current.isLoading).toBe(true);
    expect(signals[0].aborted).toBe(false);

    act(() => {
      void result.current.analyze('second email');
    });
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);

    await act(async () => {
      resolveSecond(
        new Response(
          JSON.stringify({
            verdict: 'no_signs_found',
            reasons: [],
            advice: 'No signs were found, but this does not prove the email is safe.',
            partial: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    });

    await waitFor(() => {
      expect(result.current.status).toBe('success');
    });
    expect(result.current.result?.verdict).toBe('no_signs_found');
  });

  it('aborts in-flight request on unmount', () => {
    let capturedSignal: AbortSignal | null | undefined;
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce((_, init) => {
      capturedSignal = init?.signal;
      return new Promise<Response>(() => {});
    });

    const { result, unmount } = renderHook(() => useEmailAnalysis(), { wrapper });
    act(() => {
      void result.current.analyze('hello');
    });

    expect(capturedSignal?.aborted).toBe(false);
    unmount();
    expect(capturedSignal?.aborted).toBe(true);
  });

  it('handles network failure and clears error on clearError', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Network down'));

    const { result } = renderHook(() => useEmailAnalysis(), { wrapper });

    await act(async () => {
      await result.current.analyze('hello');
    });

    expect(result.current.status).toBe('error');
    expect(result.current.error?.message).toMatch(/unable to reach the analysis server/i);

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.status).toBe('idle');
  });
});
