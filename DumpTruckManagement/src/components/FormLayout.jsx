import React, { useEffect } from 'react'
import { useFormikContext } from 'formik'
import { AlertTriangle, Loader2 } from 'lucide-react'

/** A titled group of fields laid out on the form grid. */
export function FormSection({ title, description, columns = 2, children }) {
  return (
    <section className="form-section-group" aria-label={title}>
      {title && (
        <div className="form-group-title">
          <span>{title}</span>
          {description && <small>{description}</small>}
        </div>
      )}
      <div className={`form-grid form-grid-${columns}`}>{children}</div>
    </section>
  )
}

/**
 * Server error shown inside the form (Formik `status`).
 * Handlers call setStatus(message) on failure so the user sees why the save was rejected
 * without closing the modal.
 */
export function FormError() {
  const { status } = useFormikContext()
  if (!status) return null
  return (
    <div className="form-alert" role="alert">
      <AlertTriangle size={18} aria-hidden="true" />
      <div>
        <strong>تعذّر الحفظ</strong>
        <span>{status}</span>
      </div>
    </div>
  )
}

/** Cancel + submit buttons, with a loading state while saving. */
export function FormActions({ onCancel, submitLabel = 'حفظ', submittingLabel = 'جارٍ الحفظ...' }) {
  const { isSubmitting } = useFormikContext()
  return (
    <div className="actions">
      <button type="button" onClick={onCancel} className="secondary" disabled={isSubmitting}>
        إلغاء
      </button>
      <button type="submit" disabled={isSubmitting} className="primary">
        {isSubmitting && <Loader2 size={16} className="spin" aria-hidden="true" />}
        {isSubmitting ? submittingLabel : submitLabel}
      </button>
    </div>
  )
}

/** After a failed submit attempt, moves focus to the first invalid field. */
export function FocusFirstError() {
  const { submitCount, isValid, errors } = useFormikContext()

  useEffect(() => {
    if (submitCount === 0 || isValid) return
    const first = Object.keys(errors)[0]
    if (!first) return
    const el = document.getElementById(first)
    if (el) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      el.focus({ preventScroll: true })
    }
    // Only react to new submit attempts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitCount])

  return null
}
