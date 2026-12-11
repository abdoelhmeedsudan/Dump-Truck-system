import React, { useState, useEffect, useCallback } from 'react'
import { Formik, Form, useField } from 'formik'
import * as Yup from 'yup'
import { AlertCircle, KeyRound, Pencil, UserCheck, UserX, Wand2, Copy, Search } from 'lucide-react'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import Modal from '../components/Modal'
import Pagination from '../components/Pagination'
import { notify } from '../components/notify'
import { userApi, authApi, extractPaginatedData, extractArrayFromResponse } from '../services/apiService'
import { requiredText, username, password, messages, toText } from '../utils/validation'
import '../pages/styles.css'

// Arabic labels for the roles seeded in the database (unknown roles show their own name)
const ROLE_LABELS = {
  Admin: 'مدير عام',
  SystemManager: 'مدير النظام',
  Employee: 'موظف',
  Driver: 'سائق',
}
const ROLE_HINTS = {
  Admin: 'صلاحيات كاملة',
  SystemManager: 'إدارة التشغيل والأسطول',
  Employee: 'إدخال الورديات والبيانات اليومية',
  Driver: 'سائق قلاب',
}
const roleLabel = (r) => ROLE_LABELS[r] || r
// Keeps "@username" in left-to-right order inside Arabic text
const ltr = (text) => `\u2066${text}\u2069`

const PAGE_SIZE = 10

const profileShape = {
  fullName: requiredText(100),
  userName: username(),
  email: Yup.string().trim().email(messages.email).max(256, messages.maxLength(256)).required(messages.required),
  phoneNumber: Yup.string().trim().max(20, messages.maxLength(20))
    .matches(/^\+?[0-9\s-]{7,}$/, { message: messages.phone, excludeEmptyString: true }),
  roles: Yup.array().of(Yup.string()).min(1, 'اختر دوراً واحداً على الأقل'),
}

const createSchema = Yup.object({
  ...profileShape,
  password: password(),
  confirmPassword: Yup.string().required(messages.required).oneOf([Yup.ref('password')], 'كلمتا المرور غير متطابقتين'),
})
const editSchema = Yup.object(profileShape)

const resetSchema = Yup.object({
  newPassword: password(),
  confirmNewPassword: Yup.string().required(messages.required).oneOf([Yup.ref('newPassword')], 'كلمتا المرور غير متطابقتين'),
})

const emptyUser = { fullName: '', userName: '', email: '', phoneNumber: '', roles: [], password: '', confirmPassword: '' }

/** Strong random password that always satisfies Identity's default rules. */
function generatePassword(length = 12) {
  const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnpqrstuvwxyz', '23456789', '!@#$%&*?']
  const all = sets.join('')
  const rnd = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n
  const chars = sets.map(s => s[rnd(s.length)])
  while (chars.length < length) chars.push(all[rnd(all.length)])
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

const initialsOf = (u) => (u.fullName || u.userName || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('')

/** Role picker: one check-card per available role, bound to the Formik "roles" array. */
function RolesField({ roles }) {
  const [field, meta, helpers] = useField('roles')
  const selected = field.value || []
  const toggle = (role) => {
    helpers.setTouched(true, false)
    helpers.setValue(selected.includes(role) ? selected.filter(r => r !== role) : [...selected, role])
  }
  const hasError = meta.touched && !!meta.error
  return (
    <div className={`form-field form-field-full${hasError ? ' has-error' : ''}`}>
      <div className="role-options" role="group" aria-label="الأدوار">
        {roles.map(role => (
          <label key={role} className={`check-card${selected.includes(role) ? ' checked' : ''}`}>
            <input type="checkbox" name="roles" value={role} checked={selected.includes(role)} onChange={() => toggle(role)} />
            <span className="check-card-text">
              <span className="check-card-label">{roleLabel(role)}</span>
              <span className="form-hint">{ROLE_HINTS[role] || role}</span>
            </span>
          </label>
        ))}
      </div>
      {hasError && (
        <div className="form-error" role="alert">
          <AlertCircle size={13} aria-hidden="true" />
          <span>{meta.error}</span>
        </div>
      )}
    </div>
  )
}

/** Fills both password fields with a generated password and shows it so it can be handed over. */
function GeneratePassword({ fields }) {
  const [, , first] = useField(fields[0])
  const [, , second] = useField(fields[1])
  const [generated, setGenerated] = useState(null)

  function handleGenerate() {
    const pwd = generatePassword()
    first.setValue(pwd)
    second.setValue(pwd)
    setGenerated(pwd)
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(generated)
      notify('تم نسخ كلمة المرور')
    } catch {
      notify('تعذّر النسخ، انسخها يدوياً', 'error')
    }
  }

  return (
    <div className="form-field form-field-full">
      <div className="password-generator">
        <button type="button" className="secondary" onClick={handleGenerate}>
          <Wand2 size={15} aria-hidden="true" /> توليد كلمة مرور قوية
        </button>
        {generated && (
          <>
            <code className="generated-password" dir="ltr">{generated}</code>
            <button type="button" className="icon-btn" onClick={handleCopy} title="نسخ" aria-label="نسخ كلمة المرور">
              <Copy size={15} />
            </button>
          </>
        )}
      </div>
      {generated && <div className="form-hint">سلّم كلمة المرور للمستخدم، ويُفضّل أن يغيّرها بعد أول دخول.</div>}
    </div>
  )
}

export default function Users() {
  const [items, setItems] = useState([])
  const [roles, setRoles] = useState(Object.keys(ROLE_LABELS))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [editingUser, setEditingUser] = useState(null) // null = closed, {} = new, {id...} = edit
  const [resetUser, setResetUser] = useState(null)

  const me = authApi.getCurrentUser()
  const isMe = (u) => (me.userId ? u.id === me.userId : u.userName?.toLowerCase() === me.username?.toLowerCase())

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await userApi.getAll({
        pageNumber: currentPage,
        pageSize: PAGE_SIZE,
        searchTerm: appliedSearch,
        role: roleFilter,
        isActive: statusFilter,
      })
      const page = extractPaginatedData(data)
      setItems(page.items)
      setTotalPages(page.totalPages)
      setTotalCount(page.totalCount)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل المستخدمين')
    } finally {
      setLoading(false)
    }
  }, [currentPage, appliedSearch, roleFilter, statusFilter])

  useEffect(() => { loadData() }, [loadData])

  useEffect(() => {
    userApi.getRoles()
      .then(r => { const list = extractArrayFromResponse(r); if (list.length) setRoles(list) })
      .catch(() => { /* keep the known defaults */ })
  }, [])

  // Search after the user stops typing
  useEffect(() => {
    const t = setTimeout(() => {
      setCurrentPage(1)
      setAppliedSearch(search.trim())
    }, 350)
    return () => clearTimeout(t)
  }, [search])

  function changeFilter(setter) {
    return (e) => { setCurrentPage(1); setter(e.target.value) }
  }

  function resetFilters() {
    setSearch(''); setAppliedSearch(''); setRoleFilter(''); setStatusFilter(''); setCurrentPage(1)
  }

  async function handleSave(values, { setSubmitting, setStatus }) {
    setStatus(null)
    const profile = {
      fullName: toText(values.fullName),
      userName: toText(values.userName),
      email: toText(values.email),
      phoneNumber: toText(values.phoneNumber, null),
      roles: values.roles,
    }
    try {
      if (editingUser.id) {
        await userApi.update({ ...profile, id: editingUser.id })
        notify('تم حفظ بيانات المستخدم')
      } else {
        await userApi.create({ ...profile, password: values.password, confirmPassword: values.confirmPassword })
        notify(`تم إنشاء المستخدم «${profile.userName}»`)
      }
      setEditingUser(null)
      await loadData()
    } catch (err) {
      setStatus(err.message || 'حدث خطأ أثناء الحفظ')
      setSubmitting(false)
    }
  }

  async function handleReset(values, { setSubmitting, setStatus }) {
    setStatus(null)
    try {
      await userApi.resetPassword(resetUser.id, values)
      notify(`تم إعادة تعيين كلمة مرور «${resetUser.userName}»`)
      setResetUser(null)
    } catch (err) {
      setStatus(err.message || 'حدث خطأ أثناء إعادة التعيين')
      setSubmitting(false)
    }
  }

  async function toggleActive(user) {
    const question = user.isActive
      ? `إيقاف حساب «${user.fullName || user.userName}»؟\nلن يتمكن من تسجيل الدخول، وتبقى كل بياناته وسجلاته محفوظة.`
      : `تفعيل حساب «${user.fullName || user.userName}» من جديد؟`
    if (!globalThis.confirm(question)) return
    try {
      setError(null)
      await (user.isActive ? userApi.deactivate(user.id) : userApi.activate(user.id))
      notify(user.isActive ? 'تم إيقاف الحساب' : 'تم تفعيل الحساب')
      await loadData()
    } catch (err) {
      setError(err.message || 'تعذّر تغيير حالة الحساب')
    }
  }

  const hasFilters = search || roleFilter || statusFilter
  const isEdit = !!editingUser?.id

  return (
    <div className="page">
      <h2>إدارة المستخدمين</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', padding: '1rem' }}>{error}</div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>المستخدمون {!loading && <span className="count-chip">{totalCount}</span>}</span>
          <button onClick={() => setEditingUser({})} className="primary">+ إضافة مستخدم</button>
        </div>

        <div className="filter-bar">
          <label className="filter-field" style={{ flex: 2 }}>
            <span>بحث</span>
            <div className="search-input">
              <Search size={15} aria-hidden="true" />
              <input type="search" value={search} onChange={e => setSearch(e.target.value)}
                placeholder="الاسم، اسم المستخدم، البريد أو الجوال" />
            </div>
          </label>
          <label className="filter-field">
            <span>الدور</span>
            <select value={roleFilter} onChange={changeFilter(setRoleFilter)}>
              <option value="">كل الأدوار</option>
              {roles.map(r => <option key={r} value={r}>{roleLabel(r)}</option>)}
            </select>
          </label>
          <label className="filter-field">
            <span>الحالة</span>
            <select value={statusFilter} onChange={changeFilter(setStatusFilter)}>
              <option value="">الكل</option>
              <option value="true">نشط</option>
              <option value="false">موقوف</option>
            </select>
          </label>
          {hasFilters && (
            <button type="button" className="filter-reset secondary" onClick={resetFilters}>مسح الفلاتر</button>
          )}
        </div>

        <div className="table-container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
              <div className="loading"></div> جاري التحميل...
            </div>
          ) : (
            <table className="table users-table">
              <thead>
                <tr>
                  <th>المستخدم</th>
                  <th>البريد الإلكتروني</th>
                  <th>الجوال</th>
                  <th>الأدوار</th>
                  <th>الحالة</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
                      {hasFilters ? 'لا يوجد مستخدمون مطابقون للبحث' : 'لا يوجد مستخدمون'}
                    </td>
                  </tr>
                ) : items.map(u => (
                  <tr key={u.id} className={u.isActive ? '' : 'row-muted'}>
                    <td>
                      <div className="user-cell">
                        <span className="user-avatar">{initialsOf(u)}</span>
                        <span>
                          <span className="user-cell-name">
                            {u.fullName || '—'}
                            {isMe(u) && <span className="badge badge-info you-badge">أنت</span>}
                          </span>
                          <span className="user-cell-username mono" dir="ltr">@{u.userName}</span>
                        </span>
                      </div>
                    </td>
                    <td className="mono" dir="ltr" style={{ textAlign: 'right' }}>{u.email || '—'}</td>
                    <td className="mono" dir="ltr" style={{ textAlign: 'right' }}>{u.phoneNumber || '—'}</td>
                    <td>
                      <div className="role-chips">
                        {u.roles?.length
                          ? u.roles.map(r => <span key={r} className="role-chip">{roleLabel(r)}</span>)
                          : <span className="badge badge-warning">بدون دور</span>}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${u.isActive ? 'badge-success' : 'badge-error'}`}>
                        {u.isActive ? 'نشط' : 'موقوف'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="secondary" onClick={() => setEditingUser({ ...u, phoneNumber: u.phoneNumber || '', roles: u.roles || [] })}>
                          <Pencil size={14} aria-hidden="true" /> تعديل
                        </button>
                        {!isMe(u) && (
                          <>
                            <button type="button" className="secondary" onClick={() => setResetUser(u)}>
                              <KeyRound size={14} aria-hidden="true" /> كلمة المرور
                            </button>
                            <button type="button" className={`secondary ${u.isActive ? 'danger-outline' : 'success-outline'}`} onClick={() => toggleActive(u)}>
                              {u.isActive
                                ? <><UserX size={14} aria-hidden="true" /> إيقاف</>
                                : <><UserCheck size={14} aria-hidden="true" /> تفعيل</>}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {!loading && (
        <Pagination currentPage={currentPage} totalPages={totalPages}
          onPageChange={(p) => p >= 1 && p <= totalPages && setCurrentPage(p)} />
      )}

      {/* Add / edit user */}
      <Modal
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        title={isEdit ? 'تعديل مستخدم' : 'إضافة مستخدم جديد'}
        subtitle={isEdit ? ltr(`@${editingUser.userName}`) : 'سيتمكن من الدخول باسم المستخدم أو البريد الإلكتروني'}
      >
        {editingUser && (
          <Formik
            initialValues={{ ...emptyUser, ...editingUser }}
            validationSchema={isEdit ? editSchema : createSchema}
            onSubmit={handleSave}
          >
            <Form noValidate>
              <FormError />
              <FocusFirstError />
              <FormSection title="بيانات المستخدم">
                <FormField name="fullName" label="الاسم الكامل" required maxLength={100} full />
                <FormField name="userName" label="اسم المستخدم" required dir="ltr" autoComplete="off" hint="للدخول — أحرف إنجليزية وأرقام" />
                <FormField name="email" type="email" label="البريد الإلكتروني" required dir="ltr" autoComplete="off" />
                <FormField name="phoneNumber" type="tel" label="رقم الجوال" maxLength={20} dir="ltr" inputMode="tel" placeholder="اختياري" />
              </FormSection>
              <FormSection title="الأدوار" description="حدد دوراً واحداً على الأقل" columns={1}>
                <RolesField roles={roles} />
              </FormSection>
              {!isEdit && (
                <FormSection title="كلمة المرور" description="6 أحرف على الأقل، وتحتوي على حرف كبير وحرف صغير ورقم ورمز">
                  <FormField name="password" type="password" label="كلمة المرور" required dir="ltr" autoComplete="new-password" />
                  <FormField name="confirmPassword" type="password" label="تأكيد كلمة المرور" required dir="ltr" autoComplete="new-password" />
                  <GeneratePassword fields={['password', 'confirmPassword']} />
                </FormSection>
              )}
              <FormActions onCancel={() => setEditingUser(null)} submitLabel={isEdit ? 'حفظ التعديلات' : 'إضافة المستخدم'} />
            </Form>
          </Formik>
        )}
      </Modal>

      {/* Reset password (by an administrator) */}
      <Modal
        isOpen={!!resetUser}
        onClose={() => setResetUser(null)}
        title="إعادة تعيين كلمة المرور"
        subtitle={resetUser ? `${resetUser.fullName || ''} — ${ltr(`@${resetUser.userName}`)}` : ''}
        size="sm"
      >
        {resetUser && (
          <Formik initialValues={{ newPassword: '', confirmNewPassword: '' }} validationSchema={resetSchema} onSubmit={handleReset}>
            <Form noValidate>
              <FormError />
              <FocusFirstError />
              <div className="form-note" style={{ marginBottom: 16 }}>
                <KeyRound size={16} aria-hidden="true" />
                <span>ستُستبدل كلمة المرور الحالية فوراً، ولن يحتاج المستخدم كلمة مروره القديمة.</span>
              </div>
              <FormSection title="كلمة المرور الجديدة" columns={1}>
                <FormField name="newPassword" type="password" label="كلمة المرور الجديدة" required dir="ltr" autoComplete="new-password" />
                <FormField name="confirmNewPassword" type="password" label="تأكيد كلمة المرور" required dir="ltr" autoComplete="new-password" />
                <GeneratePassword fields={['newPassword', 'confirmNewPassword']} />
              </FormSection>
              <FormActions onCancel={() => setResetUser(null)} submitLabel="إعادة التعيين" submittingLabel="جارٍ الحفظ..." />
            </Form>
          </Formik>
        )}
      </Modal>
    </div>
  )
}
