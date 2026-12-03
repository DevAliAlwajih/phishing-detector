import type { Language } from '../i18n/translations';
import type { AnalyzeRequest, AnalyzeResponse, ApiErrorResponse, Verdict } from '../types/analysis';

const VALID_VERDICTS: ReadonlySet<Verdict> = new Set([
  'phishing',
  'suspicious',
  'no_signs_found',
]);

export class AnalyzeApiError extends Error {
  readonly status: number;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    options?: { requestId?: string; retryAfterSeconds?: number },
  ) {
    super(message);
    this.name = 'AnalyzeApiError';
    this.status = status;
    this.requestId = options?.requestId;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

function isAnalyzeResponse(data: unknown): data is AnalyzeResponse {
  if (typeof data !== 'object' || data === null) {
    return false;
  }

  const candidate = data as Record<string, unknown>;
  return (
    typeof candidate.verdict === 'string' &&
    VALID_VERDICTS.has(candidate.verdict as Verdict) &&
    Array.isArray(candidate.reasons) &&
    candidate.reasons.every((item) => typeof item === 'string') &&
    typeof candidate.advice === 'string' &&
    typeof candidate.partial === 'boolean'
  );
}

function parseRetryAfter(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined;
  }
  const parsed = Number.parseInt(headerValue, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export async function analyzeEmail(
  email: string,
  signal?: AbortSignal,
  language: Language = 'en',
): Promise<AnalyzeResponse> {
  const payload: AnalyzeRequest = { email, language };

  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  });

  let parsedBody: unknown = null;
  try {
    parsedBody = await response.json();
  } catch {
    parsedBody = null;
  }

  if (!response.ok) {
    const errBody =
      typeof parsedBody === 'object' && parsedBody !== null
        ? (parsedBody as Partial<ApiErrorResponse>)
        : {};
    const message =
      typeof errBody.error === 'string' && errBody.error.trim().length > 0
        ? errBody.error
        : `Request failed with status ${response.status}. Do not treat the email as safe.`;

    throw new AnalyzeApiError(message, response.status, {
      requestId: typeof errBody.request_id === 'string' ? errBody.request_id : undefined,
      retryAfterSeconds: parseRetryAfter(response.headers.get('Retry-After')),
    });
  }

  if (!isAnalyzeResponse(parsedBody)) {
    throw new AnalyzeApiError(
      'Received an invalid response from the server. Do not treat the email as safe.',
      response.status,
    );
  }

  return parsedBody;
}
