import type { Verdict } from '../types/analysis';

export type Language = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark' | 'system';

export interface TranslationMessages {
  appTitle: string;
  appSubtitle: string;
  trustBadge: string;
  footerNotice: string;
  languageGroupLabel: string;
  langEn: string;
  langAr: string;
  themeGroupLabel: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  formTitle: string;
  formHint: string;
  formPlaceholder: string;
  samplePhishingLabel: string;
  sampleSafeLabel: string;
  samplePhishingText: string;
  sampleSafeText: string;
  byteProgressLabel: string;
  maxSizeLabel: (maxBytes: string) => string;
  bytesCounter: (used: string, max: string) => string;
  validationEmpty: string;
  validationTooLarge: (maxBytes: string) => string;
  analyzeButton: string;
  analyzingButton: string;
  clearButton: string;
  emptyTitle: string;
  emptyDesc: string;
  emptyBullets: [string, string, string];
  loadingStatus: string;
  loadingAriaLabel: string;
  errorPrefix: string;
  requestIdLabel: (id: string) => string;
  retryAfterSuffix: (seconds: number) => string;
  networkError: string;
  resultTitle: string;
  partialBadge: string;
  partialNoticeTitle: string;
  partialNoticeBody: string;
  indicatorsHeading: string;
  noIndicators: string;
  verdicts: Record<Verdict, string>;
}

export const translations: Record<Language, TranslationMessages> = {
  en: {
    appTitle: 'Phishing Email Detector',
    appSubtitle: 'Security triage workspace for suspicious email content.',
    trustBadge: 'Zero Storage • Fail-Closed',
    footerNotice:
      'Email text is sent to the backend for analysis and is not stored by the server. Never open suspicious links or attachments.',
    languageGroupLabel: 'Language',
    langEn: 'EN',
    langAr: 'العربية',
    themeGroupLabel: 'Theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeSystem: 'System',
    formTitle: 'Suspicious Email Content',
    formHint: 'Paste the raw email text or headers below. Content is treated as untrusted data.',
    formPlaceholder: 'Paste the suspicious email here...',
    samplePhishingLabel: 'Phishing Sample',
    sampleSafeLabel: 'Safe Sample',
    samplePhishingText:
      'URGENT: Your corporate account will be suspended in 2 hours. Verify your password immediately at http://192.0.2.10/login',
    sampleSafeText:
      'Hi team, just confirming our weekly project sync tomorrow at 10:00 AM in Conference Room B.',
    byteProgressLabel: 'Email size usage',
    maxSizeLabel: (maxBytes) => `Maximum size: ${maxBytes} bytes`,
    bytesCounter: (used, max) => `${used} / ${max} bytes`,
    validationEmpty: 'Please paste the email content before analyzing.',
    validationTooLarge: (maxBytes) => `Email exceeds the ${maxBytes} byte limit.`,
    analyzeButton: 'Analyze Email',
    analyzingButton: 'Analyzing...',
    clearButton: 'Clear',
    emptyTitle: 'Ready for Inspection',
    emptyDesc: 'Paste a suspicious email or select a sample on the left to inspect it.',
    emptyBullets: [
      'Checks for deceptive links, urgency cues, and credential-harvesting patterns.',
      'Displays defanged URLs as plain text so links cannot be clicked by mistake.',
      'Fails closed if analysis cannot be completed safely.',
    ],
    loadingStatus: 'Analyzing email content...',
    loadingAriaLabel: 'Analyzing email',
    errorPrefix: 'Analysis Error:',
    requestIdLabel: (id) => `Request ID: ${id}`,
    retryAfterSuffix: (seconds) => ` (Retry after ${seconds}s)`,
    networkError: 'Unable to reach the analysis server. Do not treat the email as safe.',
    resultTitle: 'Analysis Result',
    partialBadge: 'Partial',
    partialNoticeTitle: 'Partial Result:',
    partialNoticeBody: 'Full analysis could not be completed. Treat this result with caution.',
    indicatorsHeading: 'Indicators & Reasons',
    noIndicators: 'No specific phishing indicators were reported.',
    verdicts: {
      phishing: 'Phishing Detected',
      suspicious: 'Suspicious',
      no_signs_found: 'No Signs Found',
    },
  },
  ar: {
    appTitle: 'كاشف رسائل التصيد',
    appSubtitle: 'مساحة فحص أمني لرسائل البريد الإلكتروني المشبوهة.',
    trustBadge: 'بدون تخزين • إغلاق آمن',
    footerNotice:
      'يُرسل نص البريد إلى الخادم للتحليل ولا يتم تخزينه. لا تفتح أي روابط أو مرفقات مشبوهة أبداً.',
    languageGroupLabel: 'اللغة',
    langEn: 'EN',
    langAr: 'العربية',
    themeGroupLabel: 'المظهر',
    themeLight: 'فاتح',
    themeDark: 'داكن',
    themeSystem: 'النظام',
    formTitle: 'محتوى البريد المشبوه',
    formHint: 'ألصق نص البريد أو الترويسات أدناه. يُعامل المحتوى كبيانات غير موثوقة.',
    formPlaceholder: 'ألصق نص البريد المشبوه هنا...',
    samplePhishingLabel: 'عينة تصيد',
    sampleSafeLabel: 'عينة سليمة',
    samplePhishingText:
      'URGENT: Your corporate account will be suspended in 2 hours. Verify your password immediately at http://192.0.2.10/login',
    sampleSafeText:
      'Hi team, just confirming our weekly project sync tomorrow at 10:00 AM in Conference Room B.',
    byteProgressLabel: 'نسبة حجم البريد المستخدمة',
    maxSizeLabel: (maxBytes) => `الحد الأقصى للحجم: ${maxBytes} بايت`,
    bytesCounter: (used, max) => `${used} / ${max} بايت`,
    validationEmpty: 'يرجى لصق محتوى البريد قبل بدء التحليل.',
    validationTooLarge: (maxBytes) => `يتجاوز البريد الحد الأقصى البالغ ${maxBytes} بايت.`,
    analyzeButton: 'تحليل البريد',
    analyzingButton: 'جارٍ التحليل...',
    clearButton: 'مسح',
    emptyTitle: 'جاهز للفحص',
    emptyDesc: 'ألصق بريداً مشبوهاً أو اختر عينة لبدء الفحص الأمني.',
    emptyBullets: [
      'يفحص الروابط الخادعة، وعبارات الاستعجال، ومحاولات سرقة بيانات الدخول.',
      'يعرض الروابط بعد تعطيلها كنص عادي لمنع النقر عليها عن طريق الخطأ.',
      'يتوقف بأمان (Fail-Closed) إذا تعذر إكمال التحليل.',
    ],
    loadingStatus: 'جارٍ تحليل محتوى البريد...',
    loadingAriaLabel: 'جارٍ تحليل البريد',
    errorPrefix: 'خطأ في التحليل:',
    requestIdLabel: (id) => `معرّف الطلب: ${id}`,
    retryAfterSuffix: (seconds) => ` (أعد المحاولة بعد ${seconds} ثانية)`,
    networkError: 'تعذر الوصول إلى خادم التحليل. لا تتعامل مع البريد على أنه آمن.',
    resultTitle: 'نتيجة التحليل',
    partialBadge: 'جزئي',
    partialNoticeTitle: 'نتيجة جزئية:',
    partialNoticeBody: 'تعذر إكمال التحليل الكامل. تعامل مع هذه النتيجة بحذر.',
    indicatorsHeading: 'المؤشرات والأسباب',
    noIndicators: 'لم يتم الإبلاغ عن مؤشرات تصيد محددة.',
    verdicts: {
      phishing: 'تصيد مؤكد',
      suspicious: 'مشتبه به',
      no_signs_found: 'لا توجد علامات',
    },
  },
};
