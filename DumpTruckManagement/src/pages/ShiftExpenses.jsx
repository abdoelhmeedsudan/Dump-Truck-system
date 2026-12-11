import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { optionalText, requiredSelect, amount, toText, toNumber } from '../utils/validation'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import FilterBar from '../components/FilterBar'
import Pagination from '../components/Pagination'
import { shiftExpenseApi, extractPaginatedData, extractObjectFromResponse } from '../services/apiService'
import { useExpenseTypes, useShifts, useShiftTruckEntries, lookupName, renderLookupOptions, useSites, useDumpTrucks } from '../hooks/useLookups'
import '../pages/styles.css'

// Amount decimal(10,2) and must be > 0 (server rule)
const validationSchema = Yup.object({
  shiftTruckEntryId: requiredSelect('اختر القلاب في الوردية'),
  expenseTypeId: requiredSelect('اختر نوع المصروف'),
  amount: amount({ required: true, positive: true }),
  notes: optionalText(500)
})

export default function ShiftExpenses() {
  const [items, setItems] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { expenseTypes } = useExpenseTypes()
  const { shifts } = useShifts()
  const { shiftTruckEntries } = useShiftTruckEntries()
  const { sites } = useSites()
  const { dumpTrucks } = useDumpTrucks()
  const [filters, setFilters] = useState({ siteId: '', dumpTruckId: '', expenseTypeId: '', fromDate: '', toDate: '' })

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [pageSize] = useState(10)

  const initialValues = {
    shiftId: '', // filter only (not sent): narrows the truck-entry list to one shift
    shiftTruckEntryId: '',
    expenseTypeId: '',
    amount: '',
    notes: ''
  }

  useEffect(() => {
    loadData()
  }, [currentPage, filters])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await shiftExpenseApi.getAll({
        ...filters,
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
      console.error('Error loading shift expenses:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      const { shiftId: _shiftFilter, ...rest } = values
      const submitData = {
        ...rest,
        amount: toNumber(values.amount),
        notes: toText(values.notes, null)
      }
      if (editingItem) {
        await shiftExpenseApi.update({ ...submitData, id: editingItem.id })
      } else {
        await shiftExpenseApi.create(submitData)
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
      const response = await shiftExpenseApi.getById(item.id)
      const fullItem = extractObjectFromResponse(response)

      const entryId = fullItem?.shiftTruckEntryId || item.shiftTruckEntryId || ''
      const itemToEdit = {
        id: fullItem?.id || item.id,
        shiftId: shiftTruckEntries.find(e => e.id === entryId)?.parentId || '',
        shiftTruckEntryId: entryId,
        expenseTypeId: fullItem?.expenseTypeId || item.expenseTypeId || '',
        amount: fullItem?.amount !== undefined ? fullItem.amount : (item.amount !== undefined ? item.amount : ''),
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
        await shiftExpenseApi.delete(id)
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

  const getShiftTruckEntryName = (id) => lookupName(shiftTruckEntries, id)
  const getExpenseTypeName = (id) => lookupName(expenseTypes, id)

  return (
    <div className="page">
      <h2>المصاريف اليومية — Shift Expenses</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة المصاريف</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة مصروف جديد
          </button>
        </div>
        <FilterBar
          fields={[{ name: 'siteId', label: 'الموقع', type: 'select', options: sites }, { name: 'dumpTruckId', label: 'القلاب', type: 'select', options: dumpTrucks }, { name: 'expenseTypeId', label: 'نوع المصروف', type: 'select', options: expenseTypes }, { name: 'fromDate', label: 'من تاريخ', type: 'date' }, { name: 'toDate', label: 'إلى تاريخ', type: 'date' }]}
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
                  <th>التشغيل</th>
                  <th>النوع</th>
                  <th>المبلغ</th>
                  <th>ملاحظات</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="5" style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
                      لا توجد بيانات
                    </td>
                  </tr>
                ) : (
                  items.map((it) => (
                    <tr key={it.id}>
                      <td>{getShiftTruckEntryName(it.shiftTruckEntryId)}</td>
                      <td>{getExpenseTypeName(it.expenseTypeId)}</td>
                      <td>{it.amount}</td>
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
        title={editingItem ? 'تعديل مصروف' : 'إضافة مصروف جديد'}
      >
        <Formik
          initialValues={editingItem || initialValues}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
          enableReinitialize
        >
          {({ values, setFieldValue }) => (
            <Form noValidate>
              <FormError />
              <FocusFirstError />
              <FormSection title="القلاب" description="اختر الوردية أولاً لتصفية قائمة القلابات">
                <FormField
                  name="shiftId"
                  type="select"
                  label="الوردية"
                  autoFocus
                  onChange={e => {
                    setFieldValue('shiftId', e.target.value)
                    setFieldValue('shiftTruckEntryId', '')
                  }}
                >
                  <option value="">كل الورديات</option>
                  {renderLookupOptions(shifts, values.shiftId)}
                </FormField>
                <FormField
                  name="shiftTruckEntryId"
                  type="select"
                  label="القلاب في الوردية"
                  required
                  onChange={e => {
                    const entryId = e.target.value
                    setFieldValue('shiftTruckEntryId', entryId)
                    const entry = shiftTruckEntries.find(x => x.id === entryId)
                    if (entry) setFieldValue('shiftId', entry.parentId)
                  }}
                >
                  <option value="">اختر القلاب في الوردية</option>
                  {renderLookupOptions(
                    shiftTruckEntries,
                    values.shiftTruckEntryId,
                    values.shiftId ? x => x.parentId === values.shiftId : undefined
                  )}
                </FormField>
              </FormSection>
              <FormSection title="المصروف">
                <FormField name="expenseTypeId" type="select" label="نوع المصروف" required>
                  <option value="">اختر نوع المصروف</option>
                  {renderLookupOptions(expenseTypes, values.expenseTypeId)}
                </FormField>
                <FormField name="amount" type="number" min="0.01" step="0.01" label="المبلغ" required inputMode="decimal" />
                <FormField name="notes" type="textarea" label="ملاحظات" rows="2" maxLength={500} full />
              </FormSection>
              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة المصروف'} />
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  )
}
