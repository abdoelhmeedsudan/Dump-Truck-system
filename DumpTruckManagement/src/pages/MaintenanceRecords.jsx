import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { optionalText, requiredSelect, amount, dateField, toText, toNumber, today } from '../utils/validation'
import { Info, AlertTriangle } from 'lucide-react'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import FilterBar from '../components/FilterBar'
import Pagination from '../components/Pagination'
import { maintenanceRecordApi, extractPaginatedData, extractObjectFromResponse, extractArrayFromResponse } from '../services/apiService'
import { useDumpTrucks, useMaintenanceTypes, lookupName, renderLookupOptions } from '../hooks/useLookups'
import '../pages/styles.css'

// MaintenanceStatus enum: 1 = Open, 2 = Completed
const STATUS_OPEN = 1
const STATUS_COMPLETED = 2
const statusOptions = [
  { id: STATUS_OPEN, name: 'مفتوحة' },
  { id: STATUS_COMPLETED, name: 'مكتملة' }
]

// Mirrors the server rules (MaintenanceWorkflow): start/end not in the future, end >= start.
// Costs are decimal(10,2); DoneBy 200 chars; Notes 500 chars.
const endNotBeforeStart = (startField) => function (value) {
  const start = this.parent[startField]
  return !value || !start || value >= start
}

const validationSchema = Yup.object({
  maintenanceDate: dateField({ notFuture: true }),
  dumpTruckId: requiredSelect('اختر القلاب'),
  maintenanceTypeId: requiredSelect('اختر نوع الصيانة'),
  partsCost: amount(),
  laborCost: amount(),
  doneBy: optionalText(200),
  notes: optionalText(500),
  endDate: dateField({ required: false, notFuture: true })
    .test('after-start', 'تاريخ الانتهاء لا يمكن أن يكون قبل تاريخ البداية', endNotBeforeStart('maintenanceDate'))
})

const completeSchema = Yup.object({
  endDate: dateField({ notFuture: true })
    .test('after-start', 'تاريخ الانتهاء لا يمكن أن يكون قبل تاريخ البداية', endNotBeforeStart('maintenanceDate')),
  partsCost: amount(),
  laborCost: amount(),
  doneBy: optionalText(200)
})

const money = (v) => new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v)

export default function MaintenanceRecords() {
  const [items, setItems] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { dumpTrucks } = useDumpTrucks()
  const { maintenanceTypes } = useMaintenanceTypes()
  const [filters, setFilters] = useState({ status: '', dumpTruckId: '', maintenanceTypeId: '', fromDate: '', toDate: '' })
  const [completingItem, setCompletingItem] = useState(null)
  const [preventive, setPreventive] = useState([])
  const [prefill, setPrefill] = useState(null)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [pageSize] = useState(10)

  const initialValues = {
    maintenanceDate: '',
    dumpTruckId: '',
    maintenanceTypeId: '',
    partsCost: '',
    laborCost: '',
    totalCost: '',
    doneBy: '',
    notes: '',
    truckStopped: false,
    status: String(STATUS_COMPLETED),
    endDate: ''
  }

  useEffect(() => {
    loadData()
  }, [currentPage, filters])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await maintenanceRecordApi.getAll({
        ...filters,
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
      loadPreventive()
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
      console.error('Error loading maintenance records:', err)
    } finally {
      setLoading(false)
    }
  }

  async function loadPreventive() {
    try {
      setPreventive(extractArrayFromResponse(await maintenanceRecordApi.getPreventive(true)))
    } catch (err) {
      console.error('Error loading preventive maintenance:', err)
    }
  }

  // Open the "new maintenance" form pre-filled from a preventive alert
  function handleAddFromPreventive(p) {
    setEditingItem(null)
    setPrefill({ ...initialValues, dumpTruckId: p.dumpTruckId, maintenanceTypeId: p.maintenanceTypeId, maintenanceDate: today() })
    setIsModalOpen(true)
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      const { status, truckStopped, endDate, ...rest } = values
      const isCompleted = Number(status) === STATUS_COMPLETED
      const submitData = {
        ...rest,
        partsCost: toNumber(values.partsCost),
        laborCost: toNumber(values.laborCost),
        totalCost: toNumber(values.partsCost) + toNumber(values.laborCost),
        doneBy: toText(values.doneBy, null),
        notes: toText(values.notes, null),
        // End date only applies to completed maintenance (open ones are closed with «إنهاء الصيانة»)
        endDate: isCompleted && endDate ? endDate : null
      }
      if (editingItem) {
        // Status and "truck stopped" cannot be changed by editing
        await maintenanceRecordApi.update({ ...submitData, id: editingItem.id })
      } else {
        await maintenanceRecordApi.create({ ...submitData, truckStopped, status: Number(status) })
      }
      await loadData()
      notify('تم الحفظ بنجاح')
      resetForm()
      setIsModalOpen(false)
      setEditingItem(null)
    } catch (err) {
      setStatus(err.message || 'حدث خطأ أثناء الحفظ')
      setSubmitting(false)
    }
  }

  async function handleEdit(item) {
    try {
      const response = await maintenanceRecordApi.getById(item.id)
      const fullItem = extractObjectFromResponse(response)

      const itemToEdit = {
        id: fullItem?.id || item.id,
        maintenanceDate: fullItem?.maintenanceDate || item.maintenanceDate || '',
        dumpTruckId: fullItem?.dumpTruckId || item.dumpTruckId || '',
        maintenanceTypeId: fullItem?.maintenanceTypeId || item.maintenanceTypeId || '',
        partsCost: fullItem?.partsCost !== undefined ? fullItem.partsCost : (item.partsCost !== undefined ? item.partsCost : ''),
        laborCost: fullItem?.laborCost !== undefined ? fullItem.laborCost : (item.laborCost !== undefined ? item.laborCost : ''),
        totalCost: fullItem?.totalCost !== undefined ? fullItem.totalCost : (item.totalCost !== undefined ? item.totalCost : ''),
        doneBy: fullItem?.doneBy || item.doneBy || '',
        notes: fullItem?.notes || item.notes || '',
        truckStopped: !!(fullItem?.truckStopped ?? item.truckStopped),
        status: String(fullItem?.status ?? item.status ?? STATUS_COMPLETED),
        endDate: fullItem?.endDate || item.endDate || ''
      }

      setEditingItem(itemToEdit)
      setIsModalOpen(true)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
    }
  }

  async function handleDelete(id) {
    if (globalThis.confirm('هل أنت متأكد من حذف هذا العنصر؟')) {
      try {
        setError(null)
        await maintenanceRecordApi.delete(id)
        await loadData()
        notify('تم الحذف بنجاح')
      } catch (err) {
        setError(err.message || 'حدث خطأ أثناء الحذف')
      }
    }
  }

  function handleComplete(item) {
    setError(null)
    setCompletingItem({
      id: item.id,
      maintenanceDate: item.maintenanceDate,
      title: `${getDumpTruckName(item.dumpTruckId)} — ${getMaintenanceTypeName(item.maintenanceTypeId)}`,
      endDate: today(),
      partsCost: item.partsCost ?? '',
      laborCost: item.laborCost ?? '',
      doneBy: item.doneBy || ''
    })
  }

  async function submitComplete(values, { setSubmitting, setStatus }) {
    try {
      setStatus(null)
      const parts = toNumber(values.partsCost)
      const labor = toNumber(values.laborCost)
      await maintenanceRecordApi.complete(completingItem.id, {
        endDate: values.endDate,
        partsCost: parts,
        laborCost: labor,
        totalCost: parts + labor,
        doneBy: toText(values.doneBy, null)
      })
      setCompletingItem(null)
      await loadData()
      notify('تم إنهاء الصيانة')
    } catch (err) {
      setStatus(err.message || 'حدث خطأ أثناء إنهاء الصيانة')
      setSubmitting(false)
    }
  }

  function handleAdd() {
    setEditingItem(null)
    setPrefill(null)
    setIsModalOpen(true)
  }

  function handleClose() {
    setIsModalOpen(false)
    setEditingItem(null)
    setError(null)
  }

  // Handler for page change
  function handlePageChange(newPage) {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage)
    }
  }

  const getDumpTruckName = (id) => lookupName(dumpTrucks, id)
  const getMaintenanceTypeName = (id) => lookupName(maintenanceTypes, id)

  return (
    <div className="page">
      <h2>سجلات الصيانة — Maintenance Records</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      {preventive.length > 0 && (
        <div className="table-section" style={{ marginBottom: '1.5rem' }}>
          <div className="table-section-title">
            <span>الصيانة الدورية المستحقة ({preventive.length})</span>
          </div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>الحالة</th>
                  <th>القلاب</th>
                  <th>نوع الصيانة</th>
                  <th>آخر صيانة</th>
                  <th>الاستحقاق بالأيام</th>
                  <th>الاستحقاق بالنقلات</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {preventive.map(p => (
                  <tr key={`${p.dumpTruckId}-${p.maintenanceTypeId}`}>
                    <td>
                      <span className={`badge ${p.status === 'Overdue' ? 'badge-error' : p.status === 'Due' ? 'badge-warning' : 'badge-info'}`}>
                        {p.statusLabel}
                      </span>
                    </td>
                    <td>{p.truckNumber}</td>
                    <td>{p.maintenanceTypeName}</td>
                    <td title={p.noHistory ? 'لا توجد صيانة سابقة مسجلة: الحساب من تاريخ إضافة القلاب' : ''}>
                      {p.lastDoneDate}{p.noHistory && ' *'}
                    </td>
                    <td>
                      {p.intervalDays
                        ? `${p.dueDate} (${p.daysRemaining >= 0 ? `بعد ${p.daysRemaining} يوم` : `متأخر ${-p.daysRemaining} يوم`})`
                        : '—'}
                    </td>
                    <td>
                      {p.intervalTrips
                        ? `${p.tripsSince} / ${p.intervalTrips} (${p.tripsRemaining >= 0 ? `متبقي ${p.tripsRemaining}` : `تجاوز ${-p.tripsRemaining}`})`
                        : '—'}
                    </td>
                    <td>
                      <button className="secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}
                        onClick={() => handleAddFromPreventive(p)}>
                        تسجيل صيانة
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة سجلات الصيانة</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة سجل صيانة جديد
          </button>
        </div>
        <FilterBar
          fields={[{ name: 'status', label: 'الحالة', type: 'select', options: statusOptions }, { name: 'dumpTruckId', label: 'القلاب', type: 'select', options: dumpTrucks }, { name: 'maintenanceTypeId', label: 'نوع الصيانة', type: 'select', options: maintenanceTypes }, { name: 'fromDate', label: 'من تاريخ', type: 'date' }, { name: 'toDate', label: 'إلى تاريخ', type: 'date' }]}
          values={filters}
          onChange={v => { setCurrentPage(1); setFilters(v) }}
        />

        <div className="table-container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
              <div className="loading"></div> جاري التحميل...
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>البداية</th>
                  <th>الانتهاء</th>
                  <th>الحالة</th>
                  <th>أيام التوقف</th>
                  <th>القلاب</th>
                  <th>النوع</th>
                  <th>قطع الغيار</th>
                  <th>العمال</th>
                  <th>الإجمالي</th>
                  <th>منفذ العمل</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="11" style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
                      لا توجد بيانات
                    </td>
                  </tr>
                ) : (
                  items.map((it) => (
                    <tr key={it.id}>
                      <td>{it.maintenanceDate}</td>
                      <td>{it.endDate || '—'}</td>
                      <td>
                        <span className={`badge ${it.status === STATUS_OPEN ? 'badge-warning' : 'badge-success'}`}>
                          {it.status === STATUS_OPEN ? 'مفتوحة' : 'مكتملة'}
                        </span>
                      </td>
                      <td title={it.truckStopped ? 'القلاب متوقف' : 'القلاب لم يتوقف'}>
                        {it.truckStopped ? (it.downtimeDays ?? '؟') : '—'}
                      </td>
                      <td>{getDumpTruckName(it.dumpTruckId)}</td>
                      <td>{getMaintenanceTypeName(it.maintenanceTypeId)}</td>
                      <td>{it.partsCost}</td>
                      <td>{it.laborCost}</td>
                      <td>{it.totalCost}</td>
                      <td>{it.doneBy}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          {it.status === STATUS_OPEN && (
                            <button onClick={() => handleComplete(it)} className="primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>إنهاء الصيانة</button>
                          )}
                          <button onClick={() => handleEdit(it)} className="secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem' }}>تعديل</button>
                          <button onClick={() => handleDelete(it.id)} className="secondary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', color: 'var(--error)', borderColor: 'var(--error)' }}>حذف</button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {!loading && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
        />
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={handleClose}
        title={editingItem ? 'تعديل سجل صيانة' : 'إضافة سجل صيانة جديد'}
      >
        <Formik
          initialValues={editingItem || prefill || initialValues}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
          enableReinitialize
        >
          {({ values, setFieldValue }) => {
            const isOpen = Number(values.status) === STATUS_OPEN
            const total = toNumber(values.partsCost) + toNumber(values.laborCost)
            return (
            <Form noValidate>
              <FormError />
              <FocusFirstError />

              <FormSection title="بيانات الصيانة">
                <FormField name="dumpTruckId" type="select" label="القلاب" required autoFocus>
                  <option value="">اختر القلاب</option>
                  {/* any non-deleted truck can be maintained, whatever its status */}
                  {dumpTrucks.map(truck => (
                    <option key={truck.id} value={truck.id}>
                      {truck.info ? `${truck.name} (${truck.info})` : truck.name}
                    </option>
                  ))}
                </FormField>
                <FormField name="maintenanceTypeId" type="select" label="نوع الصيانة" required>
                  <option value="">اختر نوع الصيانة</option>
                  {renderLookupOptions(maintenanceTypes, values.maintenanceTypeId)}
                </FormField>
                <FormField name="doneBy" label="منفذ العمل / الورشة" maxLength={200} placeholder="اسم الورشة أو الفني" full />
              </FormSection>

              <FormSection title="الحالة والتواريخ">
                {editingItem ? (
                  <div className="form-field form-field-full">
                    <span className="form-label">الحالة</span>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span className={`badge ${isOpen ? 'badge-warning' : 'badge-success'}`}>
                        {isOpen ? 'مفتوحة' : 'مكتملة'}
                      </span>
                      {values.truckStopped && <span className="badge badge-error">القلاب متوقف</span>}
                      {isOpen && <span className="form-hint">تُغلق من زر «إنهاء الصيانة» في الجدول</span>}
                    </div>
                  </div>
                ) : (
                  <>
                    <FormField
                      name="truckStopped"
                      type="checkbox"
                      label="القلاب متوقف عن العمل بسبب هذه الصيانة"
                      hint="يُحسب له أيام توقف ويتحول إلى «تحت الصيانة» ما دامت الصيانة مفتوحة"
                      full
                      onChange={e => {
                        setFieldValue('truckStopped', e.target.checked)
                        // a stopping maintenance usually starts open; the user can still record a finished one
                        setFieldValue('status', String(e.target.checked ? STATUS_OPEN : STATUS_COMPLETED))
                      }}
                    />
                    <FormField
                      name="status"
                      type="select"
                      label="حالة الصيانة"
                      required
                      onChange={e => {
                        setFieldValue('status', e.target.value)
                        if (Number(e.target.value) === STATUS_OPEN) setFieldValue('endDate', '')
                      }}
                    >
                      <option value={STATUS_OPEN}>مفتوحة (جارية)</option>
                      <option value={STATUS_COMPLETED}>مكتملة</option>
                    </FormField>
                  </>
                )}
                <FormField name="maintenanceDate" type="date" label="تاريخ بداية الصيانة" required max={today()} />
                {!isOpen && (
                  <FormField
                    name="endDate"
                    type="date"
                    label="تاريخ الانتهاء"
                    min={values.maintenanceDate || undefined}
                    max={today()}
                    hint="إذا تُرك فارغاً يُعتبر نفس يوم البداية"
                  />
                )}
                {!editingItem && values.truckStopped && isOpen && (
                  <div className="form-note warning form-field-full">
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>سيتحول القلاب إلى «تحت الصيانة» ولن يمكن تسجيله في الورديات حتى إنهاء الصيانة.</span>
                  </div>
                )}
              </FormSection>

              <FormSection title="التكاليف" description={isOpen ? 'تقديرية — يمكن تعديلها عند إنهاء الصيانة' : undefined}>
                <FormField name="partsCost" type="number" min="0" step="0.01" label="قطع الغيار" inputMode="decimal" placeholder="0.00" />
                <FormField name="laborCost" type="number" min="0" step="0.01" label="أجرة العمل" inputMode="decimal" placeholder="0.00" />
                <div className="computed-value form-field-full" aria-live="polite">
                  <span>التكلفة الإجمالية (تُحسب تلقائياً)</span>
                  <strong>{money(total)}</strong>
                </div>
              </FormSection>

              <FormSection columns={1}>
                <FormField name="notes" type="textarea" label="ملاحظات" rows="3" maxLength={500} />
              </FormSection>

              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة سجل الصيانة'} />
            </Form>
            )
          }}
        </Formik>
      </Modal>

      <Modal
        isOpen={!!completingItem}
        onClose={() => setCompletingItem(null)}
        title="إنهاء الصيانة"
      >
        {completingItem && (
          <Formik initialValues={completingItem} validationSchema={completeSchema} onSubmit={submitComplete}>
            {({ values }) => (
              <Form noValidate>
                <FormError />
                <FocusFirstError />
                <div className="form-note" style={{ marginBottom: '20px' }}>
                  <Info size={16} aria-hidden="true" />
                  <span>
                    <strong>{completingItem.title}</strong> — بدأت في {completingItem.maintenanceDate}.
                    سيعود القلاب إلى «نشط» إذا لم تكن له صيانة مفتوحة أخرى أوقفته.
                  </span>
                </div>
                <FormSection title="الانتهاء">
                  <FormField name="endDate" type="date" label="تاريخ الانتهاء" required autoFocus min={completingItem.maintenanceDate} max={today()} />
                  <FormField name="doneBy" label="منفذ العمل / الورشة" maxLength={200} />
                </FormSection>
                <FormSection title="التكاليف النهائية">
                  <FormField name="partsCost" type="number" min="0" step="0.01" label="قطع الغيار" inputMode="decimal" placeholder="0.00" />
                  <FormField name="laborCost" type="number" min="0" step="0.01" label="أجرة العمل" inputMode="decimal" placeholder="0.00" />
                  <div className="computed-value form-field-full" aria-live="polite">
                    <span>التكلفة الإجمالية</span>
                    <strong>{money(toNumber(values.partsCost) + toNumber(values.laborCost))}</strong>
                  </div>
                </FormSection>
                <FormActions onCancel={() => setCompletingItem(null)} submitLabel="إنهاء الصيانة" submittingLabel="جارٍ الإنهاء..." />
              </Form>
            )}
          </Formik>
        )}
      </Modal>
    </div>
  )
}
