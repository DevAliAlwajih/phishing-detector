export const MAX_EMAIL_BYTES = 20 * 1024;

export type EmailValidationIssue = 'empty' | 'too_large' | null;

const utf8Encoder = new TextEncoder();

export function getUtf8ByteLength(value: string): number {
  return utf8Encoder.encode(value).length;
}

export function getEmailValidationIssue(email: string): EmailValidationIssue {
  if (email.trim().length === 0) {
    return 'empty';
  }
  if (getUtf8ByteLength(email) > MAX_EMAIL_BYTES) {
    return 'too_large';
  }
  return null;
}

export function validateEmailInput(email: string): string | null {
  const issue = getEmailValidationIssue(email);
  if (issue === 'empty') {
    return 'Please paste the email content before analyzing.';
  }
  if (issue === 'too_large') {
    return `Email exceeds the ${MAX_EMAIL_BYTES.toLocaleString()} byte limit.`;
  }
  return null;
}

/**
 * Defangs URLs in untrusted text (scheme + authority/host) so links cannot be clicked
 * while preserving dots inside URL paths and query strings.
 */
export function defangText(value: string): string {
  return value.replace(
    /(https?):\/\/([^/\s?#]+)([^\s]*)/gi,
    (_, scheme: string, authority: string, rest: string) => {
      const defangedScheme = scheme.toLowerCase() === 'https' ? 'hxxps' : 'hxxp';
      const defangedAuthority = authority.replace(/\./g, '[.]');
      return `${defangedScheme}://${defangedAuthority}${rest}`;
    },
  );
}
