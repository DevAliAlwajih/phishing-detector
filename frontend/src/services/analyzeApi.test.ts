import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnalyzeApiError, analyzeEmail } from './analyzeApi';

describe('analyzeEmail service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('propagates network failure when fetch rejects', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(analyzeEmail('hello')).rejects.toThrow('Failed to fetch');
  });

  it('throws AnalyzeApiError for HTTP 502 with non-JSON response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<html><body>502 Bad Gateway</body></html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    await expect(analyzeEmail('hello')).rejects.toMatchObject({
      name: 'AnalyzeApiError',
      status: 502,
      message: 'Request failed with status 502. Do not treat the email as safe.',
    });
  });

  it('throws AnalyzeApiError for HTTP 200 with invalid response structure', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ verdict: 'safe', reasons: 'not-an-array' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    try {
      await analyzeEmail('hello');
      expect.unreachable('expected AnalyzeApiError');
    } catch (err) {
      expect(err).toBeInstanceOf(AnalyzeApiError);
      expect((err as AnalyzeApiError).message).toMatch(/invalid response/i);
    }
  });

  it('passes AbortSignal to fetch and rejects when aborted', async () => {
    const controller = new AbortController();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementationOnce((_, init) => {
      return new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });

    const promise = analyzeEmail('hello', controller.signal);
    controller.abort();

    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/analyze',
      expect.objectContaining({ signal: controller.signal }),
    );
  });
});
