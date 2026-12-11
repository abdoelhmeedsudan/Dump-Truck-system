import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { optionalText, requiredSelect, dateField, toText } from '../utils/validation'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import FilterBar from '../components/FilterBar'
import Pagination from '../components/Pagination'
import { shiftApi, extractPaginatedData, extractObjectFromResponse } from '../services/apiService'
import { useSites, lookupName, renderLookupOptions } from '../hooks/useLookups'
import '../pages/styles.css'

// Shift.Notes is nvarchar(50) NOT NULL in the database
const validationSchema = Yup.object({
  shiftDate: dateField(),
  siteId: requiredSelect('اختر الموقع'),
  notes: optionalText(50)
})

export default function Shifts() {
  const [items, setItems] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { sites } = useSites()
  const [filters, setFilters] = useState({ siteId: '', fromDate: '', toDate: '' })

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [pageSize] = useState(10)

  const initialValues = {
    shiftDate: '',
    siteId: '',
    notes: ''
  }

  useEffect(() => {
    loadData()
  }, [currentPage, filters])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await shiftApi.getAll({
        ...filters,
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
      console.error('Error loading shifts:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      // Notes is a NOT NULL column: send '' rather than null
      const data = { ...values, notes: toText(values.notes) }
      if (editingItem) {
        await shiftApi.update({ ...data, id: editingItem.id })
      } else {
        await shiftApi.create(data)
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
      const response = await shiftApi.getById(item.id)
      const fullItem = extractObjectFromResponse(response)

      // Ensure we have the required fields with proper defaults
      const itemToEdit = {
        id: fullItem?.id || item.id,
        shiftDate: fullItem?.shiftDate || item.shiftDate || '',
        siteId: fullItem?.siteId || item.siteId || '',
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
        await shiftApi.delete(id)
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

  const getSiteName = (id) => lookupName(sites, id)

  return (
    <div className="page">
      <h2>الورديات — Shifts</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة الورديات</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة وردية جديدة
          </button>
        </div>
        <FilterBar
          fields={[{ name: 'siteId', label: 'الموقع', type: 'select', options: sites }, { name: 'fromDate', label: 'من تاريخ', type: 'date' }, { name: 'toDate', label: 'إلى تاريخ', type: 'date' }]}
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
                  <th>التاريخ</th>
                  <th>الموقع</th>
                  <th>ملاحظات</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
                      لا توجد بيانات
                    </td>
                  </tr>
                ) : (
                  items.map((it) => (
                    <tr key={it.id}>
                      <td>{it.shiftDate}</td>
                      <td>{getSiteName(it.siteId)}</td>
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
        title={editingItem ? 'تعديل وردية' : 'إضافة وردية جديدة'}
        size="sm"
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
              <FormSection>
                <FormField name="shiftDate" type="date" label="تاريخ الوردية" required autoFocus />
                <FormField name="siteId" type="select" label="الموقع" required hint="وردية واحدة لكل موقع في اليوم">
                  <option value="">اختر الموقع</option>
                  {renderLookupOptions(sites, values.siteId)}
                </FormField>
                <FormField name="notes" label="ملاحظات" maxLength={50} full placeholder="ملاحظة قصيرة (اختياري)" />
              </FormSection>
              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة الوردية'} />
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  )
}

