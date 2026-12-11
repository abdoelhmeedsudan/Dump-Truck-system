import React, { useEffect, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { reportApi, extractObjectFromResponse } from '../services/apiService'
import { useDumpTrucks, useMaintenanceTypes } from '../hooks/useLookups'

// ------------------------------------------------------------------
// تبويب "الصيانة" في التقارير: حسب القلاب / النوع / الورشة
// ------------------------------------------------------------------

const fmt = (v) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 }))

const truckColumns = [
  { key: 'name', label: 'القلاب' },
  { key: 'count', label: 'عدد الصيانات' },
  { key: 'partsCost', label: 'قطع الغيار', money: true },
  { key: 'laborCost', label: 'العمالة', money: true },
  { key: 'totalCost', label: 'إجمالي التكلفة', money: true },
  { key: 'trips', label: 'النقلات' },
  { key: 'costPerTrip', label: 'تكلفة الصيانة / نقلة', money: true, noTotal: true },
  { key: 'downtimeDays', label: 'أيام التوقف' },
  { key: 'openCount', label: 'مفتوحة حالياً' }
]

const typeColumns = [
  { key: 'name', label: 'نوع الصيانة' },
  { key: 'count', label: 'العدد' },
  { key: 'partsCost', label: 'قطع الغيار', money: true },
  { key: 'laborCost', label: 'العمالة', money: true },
  { key: 'totalCost', label: 'إجمالي التكلفة', money: true },
  { key: 'averageCost', label: 'متوسط التكلفة', money: true, noTotal: true }
]

const workshopColumns = [
  { key: 'name', label: 'الورشة / منفذ العمل' },
  { key: 'count', label: 'العدد' },
  { key: 'totalCost', label: 'إجمالي التكلفة', money: true },
  { key: 'averageCost', label: 'متوسط التكلفة', money: true, noTotal: true }
]

function totalsOf(rows, columns) {
  return Object.fromEntries(
    columns.filter(c => c.key !== 'name' && !c.noTotal)
      .map(c => [c.key, rows.reduce((sum, r) => sum + Number(r[c.key] || 0), 0)])
  )
}

function ReportTable({ title, columns, rows }) {
  const totals = totalsOf(rows, columns)
  return (
    <div className="table-section" style={{ marginTop: '1rem' }}>
      <div className="table-section-title"><span>{title}</span></div>
      <div className="table-container">
        <table className="table">
          <thead><tr>{columns.map(c => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>
                  لا توجد بيانات في هذه الفترة
                </td>
              </tr>
            ) : rows.map((r, i) => (
              <tr key={r.id || r.name || i}>
                {columns.map(c => <td key={c.key}>{c.money ? fmt(r[c.key]) : r[c.key]}</td>)}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                {columns.map(c => (
                  <td key={c.key}>
                    <strong>
                      {c.key === 'name' ? 'الإجمالي' : c.noTotal ? '' : (c.money ? fmt(totals[c.key]) : totals[c.key])}
                    </strong>
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}

export default function MaintenanceReport({ from, to }) {
  const { dumpTrucks } = useDumpTrucks()
  const { maintenanceTypes } = useMaintenanceTypes()
  const [dumpTruckId, setDumpTruckId] = useState('')
  const [maintenanceTypeId, setMaintenanceTypeId] = useState('')
  const [hideEmpty, setHideEmpty] = useState(true)
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function load() {
      try {
        setLoading(true)
        setError(null)
        setReport(extractObjectFromResponse(await reportApi.getMaintenance({ from, to, dumpTruckId, maintenanceTypeId })))
      } catch (err) {
        setError(err.message)
        setReport(null)
      } finally {
        setLoading(false)
      }
    }
    if (from && to) load()
  }, [from, to, dumpTruckId, maintenanceTypeId])

  const byTruck = (report?.byTruck || [])
    .filter(r => !hideEmpty || r.count > 0 || r.downtimeDays > 0 || r.openCount > 0)
  const byType = report?.byType || []
  const byWorkshop = report?.byWorkshop || []

  function exportCsv() {
    const escape = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`
    const section = (title, columns, rows) => {
      const totals = totalsOf(rows, columns)
      return [
        escape(title),
        columns.map(c => escape(c.label)).join(','),
        ...rows.map(r => columns.map(c => escape(r[c.key])).join(',')),
        columns.map(c => escape(c.key === 'name' ? 'الإجمالي' : c.noTotal ? '' : totals[c.key])).join(','),
        ''
      ]
    }
    const lines = [
      escape(`تقرير الصيانة من ${from} إلى ${to}`),
      '',
      ...section('حسب القلاب', truckColumns, byTruck),
      ...section('حسب نوع الصيانة', typeColumns, byType),
      ...section('حسب الورشة', workshopColumns, byWorkshop)
    ]
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `تقرير-الصيانة-${from}_${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <div className="table-section">
        <div className="filter-bar">
          <label className="filter-field">
            <span>القلاب</span>
            <select value={dumpTruckId} onChange={e => setDumpTruckId(e.target.value)}>
              <option value="">الكل</option>
              {dumpTrucks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label className="filter-field">
            <span>نوع الصيانة</span>
            <select value={maintenanceTypeId} onChange={e => setMaintenanceTypeId(e.target.value)}>
              <option value="">الكل</option>
              {maintenanceTypes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <label className="filter-field no-print" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.4rem' }}>
            <input type="checkbox" checked={hideEmpty} onChange={e => setHideEmpty(e.target.checked)} style={{ minWidth: 0 }} />
            <span>إخفاء القلابات بدون صيانة</span>
          </label>
          <div className="no-print" style={{ display: 'flex', gap: '0.5rem', marginInlineStart: 'auto' }}>
            <button className="secondary" onClick={exportCsv} disabled={loading || !report}>
              <Download size={16} /> تصدير Excel
            </button>
            <button className="secondary" onClick={() => globalThis.print()} disabled={loading}>
              <Printer size={16} /> طباعة
            </button>
          </div>
        </div>
        <div className="print-only report-print-title">تقرير الصيانة — من {from} إلى {to}</div>
      </div>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginTop: '1rem', padding: '1rem' }}>{error}</div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
          <div className="loading"></div> جاري التحميل...
        </div>
      ) : report && (
        <>
          <ReportTable title="حسب القلاب" columns={truckColumns} rows={byTruck} />
          <ReportTable title="حسب نوع الصيانة" columns={typeColumns} rows={byType} />
          <ReportTable title="حسب الورشة" columns={workshopColumns} rows={byWorkshop} />
        </>
      )}

      <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginTop: '0.75rem' }}>
        التكاليف: الصيانات التي بدأت داخل الفترة. أيام التوقف: الأيام الواقعة داخل الفترة فقط (تشمل يومي البداية والنهاية،
        والتوقفات المتداخلة لا تُحسب مرتين، والمفتوحة حتى اليوم). السجلات القديمة بدون تاريخ انتهاء لا تدخل في أيام التوقف.
      </p>
    </>
  )
}
