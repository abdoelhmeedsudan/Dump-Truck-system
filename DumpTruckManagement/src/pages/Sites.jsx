import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { requiredText, optionalText, toText } from '../utils/validation'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import Pagination from '../components/Pagination'
import { siteApi, extractPaginatedData, extractObjectFromResponse } from '../services/apiService'
import '../pages/styles.css'

// Limits follow the database: Name 50, Code 10, Notes 100
const validationSchema = Yup.object({
  name: requiredText(50),
  code: requiredText(10),
  notes: optionalText(100)
})

export default function Sites() {
  const [items, setItems] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [pageSize] = useState(10)

  const initialValues = {
    name: '',
    code: '',
    notes: ''
  }

  useEffect(() => {
    loadData()
  }, [currentPage])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await siteApi.getAll({
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
      console.error('Error loading sites:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      // Code/Notes are NOT NULL columns: send '' rather than null
      const data = { name: toText(values.name), code: toText(values.code), notes: toText(values.notes) }
      if (editingItem) {
        await siteApi.update({ ...data, id: editingItem.id })
      } else {
        await siteApi.create(data)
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
      const response = await siteApi.getById(item.id)
      const fullItem = extractObjectFromResponse(response)

      // Ensure we have the required fields with proper defaults
      const itemToEdit = {
        id: fullItem?.id || item.id,
        name: fullItem?.name || item.name || '',
        code: fullItem?.code || item.code || '',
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
        await siteApi.delete(id)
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

  return (
    <div className="page">
      <h2>المواقع — Sites</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة المواقع</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة موقع جديد
          </button>
        </div>

        <div className="table-container">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
              <div className="loading"></div> جاري التحميل...
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>الاسم</th>
                  <th>الكود</th>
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
                      <td>{it.name}</td>
                      <td>{it.code}</td>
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
        title={editingItem ? 'تعديل موقع' : 'إضافة موقع جديد'}
        size="sm"
      >
        <Formik
          initialValues={editingItem || initialValues}
          validationSchema={validationSchema}
          onSubmit={handleSubmit}
          enableReinitialize
        >
          {() => (
            <Form noValidate>
              <FormError />
              <FocusFirstError />
              <FormSection title="بيانات الموقع">
                <FormField name="name" label="اسم الموقع" required maxLength={50} autoFocus placeholder="مثال: محجر الشرق" />
                <FormField name="code" label="كود الموقع" required maxLength={10} dir="ltr" placeholder="M1" hint="رمز قصير فريد للموقع" />
                <FormField name="notes" label="ملاحظات" maxLength={100} full />
              </FormSection>
              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة الموقع'} />
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  )
}
