import type { Language } from '../i18n/translations';

export type Verdict = 'phishing' | 'suspicious' | 'no_signs_found';

export interface AnalyzeRequest {
  email: string;
  language?: Language;
}

export interface AnalyzeResponse {
  verdict: Verdict;
  reasons: string[];
  advice: string;
  partial: boolean;
}

export interface ApiErrorResponse {
  error: string;
  request_id?: string;
}

export interface AnalysisErrorState {
  message: string;
  requestId?: string;
  retryAfterSeconds?: number;
}
