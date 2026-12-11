import React from 'react'

/**
 * Simple filter row above a table.
 * fields: [{ name, label, type: 'date' | 'select', options?: [{ id, name }] }]
 * values: { [name]: value }  —  onChange(newValues) is called on every change.
 */
export default function FilterBar({ fields, values, onChange }) {
  const hasValue = Object.values(values).some(v => v !== '' && v != null)

  function set(name, value) {
    onChange({ ...values, [name]: value })
  }

  function reset() {
    onChange(Object.fromEntries(Object.keys(values).map(k => [k, ''])))
  }

  return (
    <div className="filter-bar">
      {fields.map(f => (
        <label key={f.name} className="filter-field">
          <span>{f.label}</span>
          {f.type === 'select' ? (
            <select value={values[f.name]} onChange={e => set(f.name, e.target.value)}>
              <option value="">الكل</option>
              {f.options.map(o => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          ) : (
            <input type="date" value={values[f.name]} onChange={e => set(f.name, e.target.value)} />
          )}
        </label>
      ))}
      {hasValue && (
        <button type="button" className="secondary filter-reset" onClick={reset}>
          مسح الفلاتر
        </button>
      )}
    </div>
  )
}
