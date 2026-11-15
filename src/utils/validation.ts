export interface RegistrationValidationResult {
  emailValid: boolean;
  phoneValid: boolean;
  emailError: string | null;
  phoneError: string | null;
  combinedError: string | null;
}

const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const SL_MOBILE_REGEX = /^(\+?94|0)?7[01245678]\d{7}$/;
const INTL_E164_REGEX = /^\+[1-9]\d{8,14}$/;
const GENERAL_MOBILE_REGEX = /^[1-9]\d{8,14}$/;

const SEQUENTIAL_PATTERNS = [
  '0123456',
  '1234567',
  '2345678',
  '3456789',
  '9876543',
  '8765432',
  '7654321',
  '6543210',
];

export function normalizePhone(phone: string): string {
  return String(phone || '').replace(/[\s\-()]/g, '').toLowerCase();
}

export function isValidEmailStrict(rawEmail: string): boolean {
  const email = rawEmail.trim();
  if (email.length < 6 || email.length > 254) return false;
  if (!STRICT_EMAIL_REGEX.test(email)) return false;

  const [local, domain] = email.split('@');
  if (!local || !domain) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false;

  const domainParts = domain.split('.');
  const tld = domainParts[domainParts.length - 1] ?? '';
  if (tld.length < 2 || !/^[a-zA-Z]{2,}$/.test(tld)) return false;
  if (domainParts.some((p) => p.length === 0 || p.startsWith('-') || p.endsWith('-'))) return false;

  return true;
}

export function isValidPhoneStrict(rawPhone: string): boolean {
  const cleaned = rawPhone.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return false;

  // Reject letters or unexpected symbols
  if (!/^\+?\d+$/.test(cleaned)) return false;

  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) return false;

  // Reject all identical digits (e.g. 0000000000, 777777777)
  if (/^(\d)\1+$/.test(digits)) return false;

  // Reject 6+ repeated identical digits in a row (e.g. 0770000000, 0711111111)
  if (/(\d)\1{5,}/.test(digits)) return false;

  // Reject obvious fake sequential digits
  for (const seq of SEQUENTIAL_PATTERNS) {
    if (digits.includes(seq)) return false;
  }

  return (
    SL_MOBILE_REGEX.test(cleaned) ||
    INTL_E164_REGEX.test(cleaned) ||
    GENERAL_MOBILE_REGEX.test(cleaned)
  );
}

export function validateRegistrationFields(
  emailRaw: string,
  phoneRaw: string
): RegistrationValidationResult {
  const emailTrimmed = emailRaw.trim();
  const phoneTrimmed = phoneRaw.trim();

  const emailValid = isValidEmailStrict(emailTrimmed);
  const phoneValid = isValidPhoneStrict(phoneTrimmed);

  const emailError =
    emailTrimmed.length > 0 && !emailValid
      ? 'Enter a valid email address (e.g., pilot@domain.com).'
      : null;
  const phoneError =
    phoneTrimmed.length > 0 && !phoneValid
      ? 'Enter a real mobile number (e.g., +94 77 123 4567).'
      : null;

  let combinedError: string | null = null;
  if (!emailValid || !phoneValid) {
    combinedError = 'Please enter a valid email and phone number';
  }

  return {
    emailValid,
    phoneValid,
    emailError,
    phoneError,
    combinedError,
  };
}
