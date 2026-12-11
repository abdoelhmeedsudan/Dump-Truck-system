import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { optionalText, requiredSelect, amount, wholeNumber, toText, toNumber } from '../utils/validation'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import FilterBar from '../components/FilterBar'
import Pagination from '../components/Pagination'
import { shiftTruckEntryApi, extractPaginatedData, extractObjectFromResponse } from '../services/apiService'
import { useShifts, useDumpTrucks, useDrivers, lookupName, renderLookupOptions, useSites } from '../hooks/useLookups'
import '../pages/styles.css'

// ShiftTruckEntry.Notes is nvarchar(50); TripUnitPrice decimal(10,2)
const validationSchema = Yup.object({
  shiftId: requiredSelect('اختر الوردية'),
  dumpTruckId: requiredSelect('اختر القلاب'),
  driverId: Yup.string().nullable(),
  tripsCount: wholeNumber({ required: true, max: 10000 }),
  tripUnitPrice: amount({ required: true }),
  notes: optionalText(50)
})

export default function ShiftTruckEntries() {
  const [items, setItems] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { shifts } = useShifts()
  const { dumpTrucks } = useDumpTrucks()
  const { drivers } = useDrivers()
  const { sites } = useSites()
  const [filters, setFilters] = useState({ siteId: '', dumpTruckId: '', driverId: '', fromDate: '', toDate: '' })

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [pageSize] = useState(10)

  const initialValues = {
    shiftId: '',
    dumpTruckId: '',
    driverId: '',
    tripsCount: 0,
    tripUnitPrice: '',
    notes: ''
  }

  useEffect(() => {
    loadData()
  }, [currentPage, filters])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await shiftTruckEntryApi.getAll({
        ...filters,
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
      console.error('Error loading shift truck entries:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      const submitData = {
        ...values,
        driverId: values.driverId || null,
        tripsCount: toNumber(values.tripsCount),
        tripUnitPrice: toNumber(values.tripUnitPrice),
        notes: toText(values.notes, null)
      }
      if (editingItem) {
        await shiftTruckEntryApi.update({ ...submitData, id: editingItem.id })
      } else {
        await shiftTruckEntryApi.create(submitData)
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
      const response = await shiftTruckEntryApi.getById(item.id)
      const fullItem = extractObjectFromResponse(response)

      const itemToEdit = {
        id: fullItem?.id || item.id,
        shiftId: fullItem?.shiftId || item.shiftId || '',
        dumpTruckId: fullItem?.dumpTruckId || item.dumpTruckId || '',
        driverId: fullItem?.driverId || item.driverId || '',
        tripsCount: fullItem?.tripsCount !== undefined ? fullItem.tripsCount : (item.tripsCount !== undefined ? item.tripsCount : 0),
        tripUnitPrice: fullItem?.tripUnitPrice !== undefined ? fullItem.tripUnitPrice : (item.tripUnitPrice !== undefined ? item.tripUnitPrice : ''),
        notes: fullItem?.notes || item.notes || ''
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
        await shiftTruckEntryApi.delete(id)
        await loadData()
        notify('تم الحذف بنجاح')
      } catch (err) {
        setError(err.message || 'حدث خطأ أثناء الحذف')
      }
    }
  }

  function handleAdd() {
    setEditingItem(null)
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

  const getShiftName = (id) => lookupName(shifts, id)
  const getDumpTruckName = (id) => lookupName(dumpTrucks, id)
  const getDriverName = (id) => lookupName(drivers, id)

  return (
    <div className="page">
      <h2>تشغيل القلابات — Shift Truck Entries</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة التشغيلات</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة تشغيل جديد
          </button>
        </div>
        <FilterBar
          fields={[{ name: 'siteId', label: 'الموقع', type: 'select', options: sites }, { name: 'dumpTruckId', label: 'القلاب', type: 'select', options: dumpTrucks }, { name: 'driverId', label: 'السائق', type: 'select', options: drivers }, { name: 'fromDate', label: 'من تاريخ', type: 'date' }, { name: 'toDate', label: 'إلى تاريخ', type: 'date' }]}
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
                  <th>الوردية</th>
                  <th>القلاب</th>
                  <th>السائق</th>
                  <th>الرحلات</th>
                  <th>سعر الرحلة</th>
                  <th>ملاحظات</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
                      لا توجد بيانات
                    </td>
                  </tr>
                ) : (
                  items.map((it) => (
                    <tr key={it.id}>
                      <td>{getShiftName(it.shiftId)}</td>
                      <td>{getDumpTruckName(it.dumpTruckId)}</td>
                      <td>{getDriverName(it.driverId)}</td>
                      <td>{it.tripsCount}</td>
                      <td>{it.tripUnitPrice}</td>
                      <td>{it.notes}</td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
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
        title={editingItem ? 'تعديل تشغيل' : 'إضافة تشغيل جديد'}
      >
        <Formik
          initialValues={editingItem || initialValues}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
          enableReinitialize
        >
          {({ values }) => (
            <Form noValidate>
              <FormError />
              <FocusFirstError />
              <FormSection title="الوردية والقلاب">
                <FormField name="shiftId" type="select" label="الوردية" required autoFocus full>
                  <option value="">اختر الوردية</option>
                  {renderLookupOptions(shifts, values.shiftId)}
                </FormField>
                <FormField name="dumpTruckId" type="select" label="القلاب" required hint="القلابات غير النشطة أو تحت الصيانة غير متاحة">
                  <option value="">اختر القلاب</option>
                  {renderLookupOptions(dumpTrucks, values.dumpTruckId)}
                </FormField>
                <FormField name="driverId" type="select" label="السائق">
                  <option value="">بدون سائق</option>
                  {renderLookupOptions(drivers, values.driverId)}
                </FormField>
              </FormSection>
              <FormSection title="النقلات">
                <FormField name="tripsCount" type="number" min="0" step="1" label="عدد النقلات" required inputMode="numeric" suffix="نقلة" />
                <FormField name="tripUnitPrice" type="number" min="0" step="0.01" label="سعر النقلة" required inputMode="decimal" />
                <FormField name="notes" label="ملاحظات" maxLength={50} full placeholder="ملاحظة قصيرة (اختياري)" />
              </FormSection>
              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة التشغيل'} />
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  )
}

