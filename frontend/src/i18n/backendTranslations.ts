import type { Language } from './translations';

const BACKEND_ADVICE_AR: Readonly<Record<string, string>> = {
  'Do not click links, open attachments or reply. Report the email.':
    'لا تنقر على الروابط، ولا تفتح المرفقات، ولا ترد على الرسالة. أبلغ عن البريد.',
  'Do not click links. Verify through the official website.':
    'لا تنقر على الروابط. تحقّق عبر الموقع الرسمي مباشرة.',
  'No signs were found, but this does not prove the email is safe.':
    'لم تُكتشف علامات تصيد، لكن هذا لا يثبت أن البريد آمن.',
};

const BACKEND_REASON_AR: Readonly<Record<string, string>> = {
  'A link points to an IP address instead of a domain name':
    'يشير أحد الروابط إلى عنوان IP بدلاً من اسم نطاق.',
  "A link uses '@', which can hide its real destination":
    "يستخدم أحد الروابط الرمز '@'، مما قد يُخفي وجهته الحقيقية.",
  'Mock analyzer: no real AI analysis was performed':
    'المحلل الوهمي: لم يتم إجراء تحليل فعلي بالذكاء الاصطناعي.',
};

const BACKEND_ERROR_AR: Readonly<Record<string, string>> = {
  'Too many requests. Try again in a minute.':
    'تم إرسال طلبات كثيرة جداً. حاول مرة أخرى بعد دقيقة.',
  'Content-Type must be application/json.':
    'يجب أن يكون نوع المحتوى application/json.',
  'The request is too large.': 'حجم الطلب كبير جداً.',
  'Invalid JSON request.': 'طلب JSON غير صالح.',
  'The email text is empty.': 'نص البريد الإلكتروني فارغ.',
  'The email text is too large.': 'حجم نص البريد الإلكتروني كبير جداً.',
  'The server is busy. Do not treat the email as safe.':
    'الخادم مشغول حالياً. لا تتعامل مع البريد على أنه آمن.',
  'Analysis failed. Do not treat the email as safe.':
    'فشل التحليل. لا تتعامل مع البريد على أنه آمن.',
};

export function translateBackendAdvice(advice: string, language: Language): string {
  if (language !== 'ar') {
    return advice;
  }
  return BACKEND_ADVICE_AR[advice] ?? advice;
}

export function translateBackendReason(reason: string, language: Language): string {
  if (language !== 'ar') {
    return reason;
  }
  return BACKEND_REASON_AR[reason] ?? reason;
}

export function translateBackendError(message: string, language: Language): string {
  if (language !== 'ar') {
    return message;
  }
  return BACKEND_ERROR_AR[message] ?? message;
}
