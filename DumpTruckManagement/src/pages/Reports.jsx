import React, { useEffect, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { reportApi, extractArrayFromResponse } from '../services/apiService'
import MaintenanceReport from './MaintenanceReport'
import '../pages/styles.css'

// ------------------------------------------------------------------
// التقارير: لكل قلاب / سائق / موقع خلال فترة، مع تصدير Excel (CSV) وطباعة
// ------------------------------------------------------------------

const tabs = [
  { type: 'trucks', label: 'القلابات', nameLabel: 'القلاب' },
  { type: 'drivers', label: 'السائقين', nameLabel: 'السائق' },
  { type: 'sites', label: 'المواقع', nameLabel: 'الموقع' },
  { type: 'maintenance', label: 'الصيانة', nameLabel: 'القلاب' }
]

function monthRange() {
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  return { from: first.toLocaleDateString('en-CA'), to: last.toLocaleDateString('en-CA') }
}

const fmt = (v) => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

function columnsFor(type, nameLabel) {
  const cols = [
    { key: 'name', label: nameLabel },
    { key: 'workDays', label: 'أيام العمل' },
    { key: 'trips', label: 'النقلات' },
    { key: 'revenue', label: 'الإيراد', money: true },
    { key: 'shiftExpenses', label: 'مصاريف التشغيل', money: true }
  ]
  if (type === 'trucks') cols.push({ key: 'maintenanceCost', label: 'الصيانة', money: true })
  cols.push(
    { key: 'totalExpenses', label: 'إجمالي المصاريف', money: true },
    { key: 'netProfit', label: 'صافي الربح', money: true }
  )
  return cols
}

export default function Reports() {
  const [type, setType] = useState('trucks')
  const [{ from, to }, setRange] = useState(monthRange())
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [hideEmpty, setHideEmpty] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        setLoading(true)
        setError(null)
        setRows(extractArrayFromResponse(await reportApi.get(type, from, to)))
      } catch (err) {
        setError(err.message)
        setRows([])
      } finally {
        setLoading(false)
      }
    }
    if (from && to && type !== 'maintenance') load()
  }, [type, from, to])

  const tab = tabs.find(t => t.type === type)
  const columns = columnsFor(type, tab.nameLabel)
  const visible = hideEmpty ? rows.filter(r => r.trips > 0 || r.totalExpenses > 0) : rows
  const totals = Object.fromEntries(
    columns.filter(c => c.key !== 'name').map(c => [c.key, visible.reduce((sum, r) => sum + Number(r[c.key] || 0), 0)])
  )

  function exportCsv() {
    const escape = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`
    const lines = [
      columns.map(c => escape(c.label)).join(','),
      ...visible.map(r => columns.map(c => escape(r[c.key])).join(',')),
      columns.map(c => escape(c.key === 'name' ? 'الإجمالي' : totals[c.key])).join(',')
    ]
    // BOM so Excel opens Arabic text correctly
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `تقرير-${tab.label}-${from}_${to}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="page">
      <h2>التقارير</h2>

      <div className="report-tabs no-print">
        {tabs.map(t => (
          <button
            key={t.type}
            className={t.type === type ? 'primary' : 'secondary'}
            onClick={() => setType(t.type)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {type === 'maintenance' ? (
        <>
          <div className="filter-bar" style={{ border: '1px solid var(--border)', borderRadius: '8px', marginBottom: '1rem' }}>
            <label className="filter-field">
              <span>من تاريخ</span>
              <input type="date" value={from} onChange={e => setRange(r => ({ ...r, from: e.target.value }))} />
            </label>
            <label className="filter-field">
              <span>إلى تاريخ</span>
              <input type="date" value={to} onChange={e => setRange(r => ({ ...r, to: e.target.value }))} />
            </label>
          </div>
          <MaintenanceReport from={from} to={to} />
        </>
      ) : (
      <div className="table-section">
        <div className="filter-bar">
          <label className="filter-field">
            <span>من تاريخ</span>
            <input type="date" value={from} onChange={e => setRange(r => ({ ...r, from: e.target.value }))} />
          </label>
          <label className="filter-field">
            <span>إلى تاريخ</span>
            <input type="date" value={to} onChange={e => setRange(r => ({ ...r, to: e.target.value }))} />
          </label>
          <label className="filter-field no-print" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.4rem' }}>
            <input type="checkbox" checked={hideEmpty} onChange={e => setHideEmpty(e.target.checked)} style={{ minWidth: 0 }} />
            <span>إخفاء بدون نشاط</span>
          </label>
          <div className="no-print" style={{ display: 'flex', gap: '0.5rem', marginInlineStart: 'auto' }}>
            <button className="secondary" onClick={exportCsv} disabled={loading || visible.length === 0}>
              <Download size={16} /> تصدير Excel
            </button>
            <button className="secondary" onClick={() => globalThis.print()} disabled={loading}>
              <Printer size={16} /> طباعة
            </button>
          </div>
        </div>

        <div className="print-only report-print-title">
          تقرير {tab.label} — من {from} إلى {to}
        </div>

        {error && (
          <div className="badge badge-error" style={{ display: 'block', margin: '1rem', padding: '1rem' }}>{error}</div>
        )}

        <div className="table-container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
              <div className="loading"></div> جاري التحميل...
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>{columns.map(c => <th key={c.key}>{c.label}</th>)}</tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length} style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
                      لا توجد بيانات في هذه الفترة
                    </td>
                  </tr>
                ) : visible.map(r => (
                  <tr key={r.id}>
                    {columns.map(c => (
                      <td key={c.key} className={c.key === 'netProfit' ? (r.netProfit < 0 ? 'text-loss' : 'text-profit') : ''}>
                        {c.money ? fmt(r[c.key]) : r[c.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {visible.length > 0 && (
                <tfoot>
                  <tr>
                    {columns.map(c => (
                      <td key={c.key}>
                        <strong>{c.key === 'name' ? 'الإجمالي' : (c.money ? fmt(totals[c.key]) : totals[c.key])}</strong>
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          )}
        </div>
      </div>

      )}

      {type === 'sites' && (
        <p style={{ color: 'var(--muted)', fontSize: '0.85rem', marginTop: '0.75rem' }}>
          تقرير المواقع لا يشمل تكاليف الصيانة لأنها مرتبطة بالقلاب وليس بالموقع.
        </p>
      )}
    </div>
  )
}
