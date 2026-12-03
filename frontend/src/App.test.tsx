import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { MAX_EMAIL_BYTES, defangText, validateEmailInput } from './utils/validation';

describe('validation utilities', () => {
  it('rejects empty and oversized emails', () => {
    expect(validateEmailInput('   ')).toMatch(/paste the email/i);
    expect(validateEmailInput('a'.repeat(MAX_EMAIL_BYTES + 1))).toMatch(/exceeds/i);
    expect(validateEmailInput('Hello world')).toBeNull();
  });

  it('defangs http and https URLs without altering dots in path or query', () => {
    expect(
      defangText('Check http://evil.example/login.php?next=a.b and https://a.b/path/file.html'),
    ).toBe('Check hxxp://evil[.]example/login.php?next=a.b and hxxps://a[.]b/path/file.html');
  });
});

describe('AnalyzerPage integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    delete document.documentElement.dataset.theme;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders empty state initially and populates sample emails', () => {
    render(<App />);

    expect(screen.getByText(/ready for inspection/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /phishing sample/i }));
    const textarea = screen.getByLabelText(/suspicious email content/i) as HTMLTextAreaElement;
    expect(textarea.value).toMatch(/urgent/i);
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      String(textarea.value.length),
    );
  });

  it('submits email, shows loading skeleton, and renders defanged phishing verdict', async () => {
    let resolveFetch!: (value: Response) => void;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );

    render(<App />);

    const textarea = screen.getByLabelText(/suspicious email content/i);
    fireEvent.change(textarea, { target: { value: 'Verify at http://192.0.2.10/login' } });

    const submitButton = screen.getByRole('button', { name: /analyze email/i });
    fireEvent.click(submitButton);

    expect(screen.getByRole('button', { name: /analyzing/i })).toBeDisabled();
    expect(screen.getByText(/analyzing email content/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/analyze',
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    resolveFetch(
      new Response(
        JSON.stringify({
          verdict: 'phishing',
          reasons: ['Suspicious link http://192.0.2.10/login'],
          advice: 'Do not click links, open attachments or reply. Report the email.',
          partial: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    expect(await screen.findByText('Phishing Detected')).toBeInTheDocument();
    const defangedEl = screen.getByText('hxxp://192[.]0[.]2[.]10/login');
    expect(defangedEl.tagName).toBe('CODE');
    expect(defangedEl).toHaveClass('defanged-url');
    expect(screen.getByText(/Do not click links/i)).toBeInTheDocument();
  });

  it('renders partial warning and rate-limit error with request_id, then clears on edit', async () => {
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            verdict: 'suspicious',
            reasons: ['IP URL detected'],
            advice: 'Do not click links. Verify through the official website.',
            partial: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: 'Too many requests. Try again in a minute.',
            request_id: 'req-429-abc',
          }),
          {
            status: 429,
            headers: {
              'Content-Type': 'application/json',
              'Retry-After': '60',
            },
          },
        ),
      );

    render(<App />);

    const textarea = screen.getByLabelText(/suspicious email content/i);
    fireEvent.change(textarea, { target: { value: 'http://192.0.2.10' } });
    fireEvent.click(screen.getByRole('button', { name: /analyze email/i }));

    expect(await screen.findByText(/partial result:/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /analyze email/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        /Too many requests\. Try again in a minute\. \(Retry after 60s\)/,
      );
    });
    expect(screen.getByText(/Request ID: req-429-abc/)).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: 'edited email content' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('switches language with RTL/LTR, switches theme modes, and persists across reload', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );

    const { unmount } = render(<App />);

    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.dataset.theme).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { name: 'كاشف رسائل التصيد' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'فاتح' }));
    expect(document.documentElement.dataset.theme).toBe('light');

    fireEvent.click(screen.getByRole('button', { name: 'داكن' }));
    expect(document.documentElement.dataset.theme).toBe('dark');

    unmount();

    render(<App />);
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: 'العربية' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'داكن' })).toHaveAttribute('aria-pressed', 'true');

    vi.unstubAllGlobals();
  });

  it('translates known backend advice and reasons in Arabic while preserving unknown reasons and order', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          verdict: 'suspicious',
          reasons: [
            'A link points to an IP address instead of a domain name',
            'Mock analyzer: no real AI analysis was performed',
            'Custom AI indicator mentioning http://evil.example/login',
          ],
          advice: 'Do not click links. Verify through the official website.',
          partial: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<App />);

    fireEvent.change(screen.getByLabelText(/suspicious email content/i), {
      target: { value: 'http://192.0.2.10/login' },
    });
    fireEvent.click(screen.getByRole('button', { name: /analyze email/i }));

    expect(await screen.findByText('Suspicious')).toBeInTheDocument();
    expect(
      screen.getByText('Do not click links. Verify through the official website.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));

    expect(screen.getByText('مشتبه به')).toBeInTheDocument();
    expect(
      screen.getByText('لا تنقر على الروابط. تحقّق عبر الموقع الرسمي مباشرة.'),
    ).toBeInTheDocument();

    const listItems = screen.getAllByRole('listitem');
    expect(listItems).toHaveLength(3);
    expect(listItems[0]).toHaveTextContent('يشير أحد الروابط إلى عنوان IP بدلاً من اسم نطاق.');
    expect(listItems[1]).toHaveTextContent(
      'المحلل الوهمي: لم يتم إجراء تحليل فعلي بالذكاء الاصطناعي.',
    );
    expect(listItems[2]).toHaveTextContent(
      'Custom AI indicator mentioning hxxp://evil[.]example/login',
    );
  });

  it('sends selected language in POST /api/analyze payload', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          verdict: 'phishing',
          reasons: ['رابط مشبوه يشير إلى http://192.0.2.10/login'],
          advice: 'لا تنقر على الروابط.',
          partial: false,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'العربية' }));
    fireEvent.change(screen.getByLabelText('محتوى البريد المشبوه'), {
      target: { value: 'http://192.0.2.10/login' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'تحليل البريد' }));

    expect(await screen.findByText('تصيد مؤكد')).toBeInTheDocument();
    expect(screen.getByText('لا تنقر على الروابط.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/analyze',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'http://192.0.2.10/login', language: 'ar' }),
      }),
    );
  });
});
