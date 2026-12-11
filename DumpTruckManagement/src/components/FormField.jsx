import React from 'react'
import { useField } from 'formik'
import { AlertCircle } from 'lucide-react'

/**
 * Formik-bound field.
 *
 * Extra props (all optional):
 *  - required:  shows a red asterisk (validation itself lives in the Yup schema)
 *  - hint:      helper text under the field
 *  - suffix:    unit shown inside the input (e.g. "ج.س", "يوم")
 *  - full:      span the whole row of the form grid
 *  - maxLength: also shows a character counter for text inputs / textareas
 */
export default function FormField({
  label, name, type = 'text', required, hint, suffix, full, children, ...props
}) {
  const [field, meta] = useField({
    name,
    type: type === 'checkbox' ? 'checkbox' : undefined
  })

  const hasError = meta.touched && !!meta.error
  const errorId = `${name}-error`
  const hintId = `${name}-hint`
  const describedBy = [hasError ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') || undefined
  const fieldClass = `form-field${full ? ' form-field-full' : ''}${hasError ? ' has-error' : ''}`

  const errorNode = hasError && (
    <div className="form-error" id={errorId} role="alert">
      <AlertCircle size={13} aria-hidden="true" />
      <span>{meta.error}</span>
    </div>
  )

  // Checkbox rendered as a clickable option card
  if (type === 'checkbox') {
    return (
      <div className={fieldClass}>
        <label className={`check-card${field.value ? ' checked' : ''}`} htmlFor={name}>
          <input
            {...field}
            {...props}
            type="checkbox"
            id={name}
            checked={!!field.value}
            aria-describedby={describedBy}
          />
          <span className="check-card-text">
            <span className="check-card-label">{label}</span>
            {hint && <span className="form-hint" id={hintId}>{hint}</span>}
          </span>
        </label>
        {errorNode}
      </div>
    )
  }

  const value = field.value ?? ''
  // Counter only once the user starts typing, to keep empty forms calm
  const showCounter = props.maxLength && (type === 'text' || type === 'textarea') && String(value).length > 0
  const common = {
    ...field,
    value,
    ...props,
    id: name,
    'aria-invalid': hasError || undefined,
    'aria-required': required || undefined,
    'aria-describedby': describedBy,
  }

  let control
  if (type === 'textarea') {
    control = <textarea {...common} />
  } else if (type === 'select') {
    control = <select {...common}>{children}</select>
  } else {
    control = <input {...common} type={type} />
  }

  return (
    <div className={fieldClass}>
      <label className="form-label" htmlFor={name}>
        {label}
        {required && <span className="required-mark" aria-hidden="true">*</span>}
      </label>
      <div className={`form-control${suffix ? ' has-suffix' : ''}`}>
        {control}
        {suffix && <span className="input-suffix">{suffix}</span>}
      </div>
      {(hint || showCounter) && !hasError && (
        <div className="form-meta">
          {hint && <span className="form-hint" id={hintId}>{hint}</span>}
          {showCounter && (
            <span className={`char-count${String(value).length > props.maxLength ? ' over' : ''}`}>
              {String(value).length}/{props.maxLength}
            </span>
          )}
        </div>
      )}
      {errorNode}
    </div>
  )
}
