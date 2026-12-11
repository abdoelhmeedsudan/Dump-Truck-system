import * as Yup from 'yup'

// =====================================================================
// Shared Yup rules with Arabic messages.
// Limits mirror the database columns (EF configurations) so the user gets
// a clear message in the form instead of a server error.
// =====================================================================

// decimal(10,2) → 8 integer digits + 2 decimals
export const MONEY_MAX = 99999999.99

export const messages = {
  required: 'هذا الحقل مطلوب',
  select: 'يرجى الاختيار من القائمة',
  number: 'أدخل رقماً صحيحاً',
  integer: 'أدخل رقماً صحيحاً بدون كسور',
  min0: 'لا يمكن أن تكون القيمة سالبة',
  positive: 'يجب أن تكون القيمة أكبر من صفر',
  max: (n) => `الحد الأقصى ${Number(n).toLocaleString('en-US')}`,
  maxLength: (n) => `يجب ألا يتجاوز ${n} حرفاً`,
  decimals: (n) => `يُسمح بـ ${n} أرقام عشرية كحد أقصى`,
  futureDate: 'لا يمكن أن يكون التاريخ في المستقبل',
  invalidDate: 'تاريخ غير صحيح',
  email: 'بريد إلكتروني غير صالح',
  phone: 'رقم جوال غير صالح (أرقام فقط، ويمكن أن يبدأ بـ +)',
}

// yyyy-MM-dd for today in local time
export const today = () => new Date().toLocaleDateString('en-CA')

// '' / null / undefined → undefined so Yup treats an empty number input as "missing", not NaN
const emptyToUndefined = (value, original) =>
  original === '' || original === null || original === undefined ? undefined : value

const countDecimals = (v) => {
  if (v === undefined || v === null || Number.isNaN(v)) return 0
  const s = String(v)
  return s.includes('.') ? s.split('.')[1].length : 0
}

// ---------- Text ----------

export const requiredText = (max) =>
  Yup.string().trim().required(messages.required).max(max, messages.maxLength(max))

export const optionalText = (max) => {
  const rule = Yup.string().trim().nullable()
  return max ? rule.max(max, messages.maxLength(max)) : rule
}

export const requiredSelect = (message = messages.select) =>
  Yup.string().required(message)

// ---------- Numbers ----------

/**
 * Money / decimal amount.
 * @param {object} o
 * @param {boolean} o.required
 * @param {boolean} o.positive  > 0 instead of >= 0
 * @param {number}  o.max
 * @param {number}  o.decimals
 */
export const amount = ({ required = false, positive = false, max = MONEY_MAX, decimals = 2 } = {}) => {
  let rule = Yup.number()
    .transform(emptyToUndefined)
    .typeError(messages.number)
    .max(max, messages.max(max))
    .test('decimals', messages.decimals(decimals), (v) => countDecimals(v) <= decimals)
  rule = positive ? rule.moreThan(0, messages.positive) : rule.min(0, messages.min0)
  return required ? rule.required(messages.required) : rule.nullable()
}

/** Whole number (counts, intervals). */
export const wholeNumber = ({ required = false, positive = false, max = 1000000 } = {}) => {
  let rule = Yup.number()
    .transform(emptyToUndefined)
    .typeError(messages.number)
    .integer(messages.integer)
    .max(max, messages.max(max))
  rule = positive ? rule.moreThan(0, messages.positive) : rule.min(0, messages.min0)
  return required ? rule.required(messages.required) : rule.nullable()
}

// ---------- Dates (yyyy-MM-dd strings from <input type="date">) ----------

export const dateField = ({ required = true, notFuture = false } = {}) => {
  let rule = Yup.string()
    .nullable()
    .test('valid', messages.invalidDate, (v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v))
  if (notFuture) rule = rule.test('not-future', messages.futureDate, (v) => !v || v <= today())
  return required ? rule.required(messages.required) : rule
}

// ---------- Contact ----------

export const phone = (max = 20) =>
  Yup.string()
    .trim()
    .required(messages.required)
    .max(max, messages.maxLength(max))
    .matches(/^\+?[0-9\s-]{7,}$/, messages.phone)

// ---------- Submit helpers ----------

/** Number from a form value: '' / null → fallback (0 by default). */
export const toNumber = (value, fallback = 0) => {
  if (value === '' || value === null || value === undefined) return fallback
  const n = Number(value)
  return Number.isNaN(n) ? fallback : n
}

/** Number from a form value, or null when empty. */
export const toNumberOrNull = (value) => toNumber(value, null)

/** Trimmed text; empty → fallback ('' by default, use null for nullable columns). */
export const toText = (value, fallback = '') => {
  const s = typeof value === 'string' ? value.trim() : value
  return s === '' || s === null || s === undefined ? fallback : s
}

// ---------- Accounts (ASP.NET Identity defaults: the API does not override them) ----------

// Identity's default AllowedUserNameCharacters
export const username = () =>
  Yup.string()
    .trim()
    .required(messages.required)
    .min(3, 'الحد الأدنى 3 أحرف')
    .max(256, messages.maxLength(256))
    .matches(/^[A-Za-z0-9\-._@+]+$/, 'أحرف إنجليزية وأرقام فقط، ويُسمح بـ - . _ @ +')

// Identity's default password rules
export const password = () =>
  Yup.string()
    .required(messages.required)
    .min(6, 'الحد الأدنى 6 أحرف')
    .matches(/[a-z]/, 'يجب أن تحتوي على حرف إنجليزي صغير (a-z)')
    .matches(/[A-Z]/, 'يجب أن تحتوي على حرف إنجليزي كبير (A-Z)')
    .matches(/[0-9]/, 'يجب أن تحتوي على رقم')
    .matches(/[^A-Za-z0-9]/, 'يجب أن تحتوي على رمز مثل ! @ # $')
