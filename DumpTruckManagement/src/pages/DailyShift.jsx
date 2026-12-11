import React, { useEffect, useMemo, useState } from 'react'
import { Plus, Copy, Save, Trash2, Truck } from 'lucide-react'
import { dailyShiftApi, extractObjectFromResponse } from '../services/apiService'
import { useSites, useDumpTrucks, useDrivers, useExpenseTypes, renderLookupOptions } from '../hooks/useLookups'
import { notify } from '../components/notify'
import '../pages/styles.css'

// ------------------------------------------------------------------
// إدخال وردية يوم كاملة: تاريخ + موقع → جدول بكل القلابات (سائق، نقلات، مصاريف)
// ------------------------------------------------------------------

const today = () => new Date().toLocaleDateString('en-CA') // yyyy-MM-dd (local)

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`)
  d.setDate(d.getDate() + days)
  return d.toLocaleDateString('en-CA')
}

let rowKey = 0
function newRow(partial = {}) {
  return {
    key: ++rowKey,
    dumpTruckId: '',
    driverId: '',
    tripsCount: '',
    tripUnitPrice: '',
    notes: '',
    expenses: {}, // { [expenseTypeId]: amount }
    ...partial
  }
}

/** API row → form row */
function toFormRow(r) {
  return newRow({
    dumpTruckId: r.dumpTruckId,
    driverId: r.driverId || '',
    tripsCount: r.tripsCount ?? '',
    tripUnitPrice: r.tripUnitPrice ?? '',
    notes: r.notes || '',
    expenses: Object.fromEntries((r.expenses || []).map(e => [e.expenseTypeId, e.amount]))
  })
}

const num = (v) => Number.parseFloat(v) || 0

export default function DailyShift() {
  const { sites } = useSites()
  const { dumpTrucks } = useDumpTrucks()
  const { drivers } = useDrivers()
  const { expenseTypes } = useExpenseTypes()

  const [date, setDate] = useState(today())
  const [siteId, setSiteId] = useState('')
  const [shiftId, setShiftId] = useState(null)
  const [notes, setNotes] = useState('')
  const [rows, setRows] = useState([])
  const [dirty, setDirty] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  // Pick the first site automatically
  useEffect(() => {
    if (!siteId && sites.length > 0) setSiteId(sites[0].id)
  }, [sites, siteId])

  useEffect(() => {
    if (date && siteId) load(date, siteId)
  }, [date, siteId])

  async function load(d, s) {
    try {
      setLoading(true)
      setError(null)
      const shift = extractObjectFromResponse(await dailyShiftApi.get(d, s))
      setShiftId(shift?.shiftId || null)
      setNotes(shift?.notes || '')
      setRows((shift?.rows || []).map(toFormRow))
      setDirty(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function confirmDiscard() {
    return !dirty || globalThis.confirm('توجد تعديلات غير محفوظة، هل تريد تجاهلها؟')
  }

  // Expense columns: active types + any type already used in this shift
  const expenseColumns = useMemo(() => {
    const used = new Set(rows.flatMap(r => Object.keys(r.expenses)))
    return expenseTypes.filter(t => t.isActive || used.has(t.id))
  }, [expenseTypes, rows])

  function update(key, patch) {
    setRows(list => list.map(r => (r.key === key ? { ...r, ...patch } : r)))
    setDirty(true)
  }

  function updateExpense(key, typeId, value) {
    setRows(list => list.map(r => (r.key === key ? { ...r, expenses: { ...r.expenses, [typeId]: value } } : r)))
    setDirty(true)
  }

  function removeRow(key) {
    setRows(list => list.filter(r => r.key !== key))
    setDirty(true)
  }

  function addRow() {
    setRows(list => [...list, newRow()])
    setDirty(true)
  }

  function addAllActiveTrucks() {
    const used = new Set(rows.map(r => r.dumpTruckId))
    const toAdd = dumpTrucks.filter(t => t.isActive && !used.has(t.id))
    if (toAdd.length === 0) {
      notify('كل القلابات النشطة موجودة في الوردية', 'info')
      return
    }
    setRows(list => [...list, ...toAdd.map(t => newRow({ dumpTruckId: t.id }))])
    setDirty(true)
  }

  async function copyYesterday() {
    try {
      const yesterday = addDays(date, -1)
      const prev = extractObjectFromResponse(await dailyShiftApi.get(yesterday, siteId))
      const prevRows = prev?.rows || []
      if (prevRows.length === 0) {
        notify(`لا توجد وردية مسجلة بتاريخ ${yesterday} لهذا الموقع`, 'info')
        return
      }
      const usedTrucks = new Set(rows.map(r => r.dumpTruckId))
      const usedDrivers = new Set(rows.map(r => r.driverId).filter(Boolean))
      const activeTruck = (id) => dumpTrucks.find(t => t.id === id)?.isActive
      const activeDriver = (id) => drivers.find(d => d.id === id)?.isActive

      const copied = prevRows
        .filter(r => !usedTrucks.has(r.dumpTruckId) && activeTruck(r.dumpTruckId))
        .map(r => newRow({
          dumpTruckId: r.dumpTruckId,
          driverId: r.driverId && !usedDrivers.has(r.driverId) && activeDriver(r.driverId) ? r.driverId : '',
          tripUnitPrice: r.tripUnitPrice ?? ''
        }))

      if (copied.length === 0) {
        notify('كل قلابات وردية الأمس موجودة بالفعل أو غير نشطة', 'info')
        return
      }
      setRows(list => [...list, ...copied])
      setDirty(true)
      notify(`تم نسخ ${copied.length} قلاب من وردية ${yesterday}، أدخل عدد النقلات`, 'info')
    } catch (err) {
      setError(err.message)
    }
  }

  async function save() {
    if (rows.some(r => !r.dumpTruckId)) {
      setError('اختر القلاب في كل السطور أو احذف السطر الفارغ')
      return
    }
    try {
      setSaving(true)
      setError(null)
      const body = {
        shiftDate: date,
        siteId,
        notes: notes.trim(), // Shifts.Notes is NOT NULL → send '' when empty
        rows: rows.map(r => ({
          dumpTruckId: r.dumpTruckId,
          driverId: r.driverId || null,
          tripsCount: Number.parseInt(r.tripsCount) || 0,
          tripUnitPrice: r.tripUnitPrice === '' ? null : num(r.tripUnitPrice),
          notes: r.notes || null,
          expenses: Object.entries(r.expenses)
            .filter(([, amount]) => num(amount) > 0)
            .map(([expenseTypeId, amount]) => ({ expenseTypeId, amount: num(amount) }))
        }))
      }
      const saved = extractObjectFromResponse(await dailyShiftApi.save(body))
      setShiftId(saved?.shiftId || null)
      setNotes(saved?.notes || '')
      setRows((saved?.rows || []).map(toFormRow))
      setDirty(false)
      notify('تم حفظ الوردية بنجاح')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // Totals
  const rowExpenses = (r) => Object.values(r.expenses).reduce((sum, v) => sum + num(v), 0)
  const totalTrips = rows.reduce((sum, r) => sum + (Number.parseInt(r.tripsCount) || 0), 0)
  const totalExpenses = rows.reduce((sum, r) => sum + rowExpenses(r), 0)

  return (
    <div className="page">
      <h2>إدخال وردية يومية</h2>

      <div className="table-section" style={{ marginBottom: '1rem' }}>
        <div className="filter-bar">
          <label className="filter-field">
            <span>التاريخ</span>
            <input
              type="date"
              value={date}
              onChange={e => confirmDiscard() && setDate(e.target.value)}
            />
          </label>
          <label className="filter-field">
            <span>الموقع</span>
            <select value={siteId} onChange={e => confirmDiscard() && setSiteId(e.target.value)}>
              <option value="">اختر الموقع</option>
              {renderLookupOptions(sites, siteId)}
            </select>
          </label>
          <label className="filter-field" style={{ flex: 1 }}>
            <span>ملاحظات الوردية</span>
            <input
              type="text"
              value={notes}
              maxLength={50}
              onChange={e => { setNotes(e.target.value); setDirty(true) }}
              style={{ width: '100%' }}
            />
          </label>
          <span className={`badge ${shiftId ? 'badge-success' : 'badge-warning'}`}>
            {shiftId ? 'وردية محفوظة' : 'وردية جديدة — لم تُحفظ بعد'}
            {dirty && ' • تعديلات غير محفوظة'}
          </span>
        </div>
      </div>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>القلابات في الوردية ({rows.length})</span>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button className="secondary" onClick={addRow} disabled={!siteId || loading}>
              <Plus size={16} /> إضافة قلاب
            </button>
            <button className="secondary" onClick={addAllActiveTrucks} disabled={!siteId || loading}>
              <Truck size={16} /> كل القلابات النشطة
            </button>
            <button className="secondary" onClick={copyYesterday} disabled={!siteId || loading}>
              <Copy size={16} /> نسخ وردية الأمس
            </button>
            <button className="primary" onClick={save} disabled={!siteId || loading || saving}>
              <Save size={16} /> {saving ? 'جاري الحفظ...' : 'حفظ الوردية'}
            </button>
          </div>
        </div>

        <div className="table-container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
              <div className="loading"></div> جاري التحميل...
            </div>
          ) : (
            <table className="table daily-table">
              <thead>
                <tr>
                  <th>القلاب</th>
                  <th>السائق</th>
                  <th>النقلات</th>
                  <th>سعر النقلة</th>
                  {expenseColumns.map(t => <th key={t.id}>{t.name}</th>)}
                  <th>إجمالي المصاريف</th>
                  <th>ملاحظات</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7 + expenseColumns.length} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>
                      لا توجد قلابات في هذه الوردية. استخدم الأزرار بالأعلى للإضافة.
                    </td>
                  </tr>
                ) : rows.map(r => {
                  const otherTrucks = new Set(rows.filter(x => x.key !== r.key).map(x => x.dumpTruckId))
                  const otherDrivers = new Set(rows.filter(x => x.key !== r.key).map(x => x.driverId).filter(Boolean))
                  return (
                    <tr key={r.key}>
                      <td>
                        <select value={r.dumpTruckId} onChange={e => update(r.key, { dumpTruckId: e.target.value })}>
                          <option value="">اختر القلاب</option>
                          {renderLookupOptions(dumpTrucks, r.dumpTruckId, t => !otherTrucks.has(t.id))}
                        </select>
                      </td>
                      <td>
                        <select value={r.driverId} onChange={e => update(r.key, { driverId: e.target.value })}>
                          <option value="">بدون سائق</option>
                          {renderLookupOptions(drivers, r.driverId, d => !otherDrivers.has(d.id))}
                        </select>
                      </td>
                      <td>
                        <input type="number" min="0" value={r.tripsCount}
                          onChange={e => update(r.key, { tripsCount: e.target.value })} />
                      </td>
                      <td>
                        <input type="number" min="0" step="0.01" value={r.tripUnitPrice} placeholder="حسب السعر"
                          onChange={e => update(r.key, { tripUnitPrice: e.target.value })} />
                      </td>
                      {expenseColumns.map(t => (
                        <td key={t.id}>
                          <input type="number" min="0" step="0.01" value={r.expenses[t.id] ?? ''}
                            onChange={e => updateExpense(r.key, t.id, e.target.value)} />
                        </td>
                      ))}
                      <td><strong>{rowExpenses(r).toLocaleString('en-US')}</strong></td>
                      <td>
                        <input type="text" value={r.notes} className="daily-notes"
                          onChange={e => update(r.key, { notes: e.target.value })} />
                      </td>
                      <td>
                        <button className="secondary" title="حذف السطر" onClick={() => removeRow(r.key)}
                          style={{ padding: '0.3rem 0.5rem', color: 'var(--error)', borderColor: 'var(--error)' }}>
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              {rows.length > 0 && (
                <tfoot>
                  <tr>
                    <td colSpan={2}><strong>الإجمالي</strong></td>
                    <td><strong>{totalTrips}</strong></td>
                    <td></td>
                    {expenseColumns.map(t => (
                      <td key={t.id}>
                        <strong>{rows.reduce((sum, r) => sum + num(r.expenses[t.id]), 0).toLocaleString('en-US')}</strong>
                      </td>
                    ))}
                    <td><strong>{totalExpenses.toLocaleString('en-US')}</strong></td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              )}
            </table>
          )}
        </div>
      </div>

      <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginTop: '0.75rem' }}>
        سعر النقلة اختياري: إذا تُرك فارغاً يُحسب الإيراد من جدول أسعار النقلات للموقع.
        حذف سطر ثم الحفظ يحذف القلاب ومصاريفه من هذه الوردية.
      </p>
    </div>
  )
}
