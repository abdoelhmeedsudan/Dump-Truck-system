import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { requiredText, optionalText, phone, toText } from '../utils/validation'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import Pagination from '../components/Pagination'
import { driverApi, extractPaginatedData, extractObjectFromResponse } from '../services/apiService'
import '../pages/styles.css'

// Limits follow the database: FullName 100, Phone 20, NationalId 50
const validationSchema = Yup.object({
  fullName: requiredText(100),
  phoneNumber: phone(20),
  nationalId: requiredText(50),
  isActive: Yup.boolean(),
  notes: optionalText(500)
})

export default function Drivers() {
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
    fullName: '',
    phoneNumber: '',
    nationalId: '',
    isActive: true,
    notes: ''
  }

  // Fetch data on component mount and when page changes
  useEffect(() => {
    loadData()
  }, [currentPage])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await driverApi.getAll({
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
      console.error('Error loading drivers:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      const data = {
        ...values,
        fullName: toText(values.fullName),
        phoneNumber: toText(values.phoneNumber),
        nationalId: toText(values.nationalId),
        notes: toText(values.notes, null)
      }
      if (editingItem) {
        await driverApi.update({ ...data, id: editingItem.id })
      } else {
        await driverApi.create(data)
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
      const response = await driverApi.getById(item.id)
      const fullItem = extractObjectFromResponse(response)

      // Ensure we have the required fields with proper defaults
      let isActiveValue = true
      if (fullItem?.isActive !== undefined) {
        isActiveValue = fullItem.isActive
      } else if (item.isActive !== undefined) {
        isActiveValue = item.isActive
      }

      const itemToEdit = {
        id: fullItem?.id || item.id,
        fullName: fullItem?.fullName || item.fullName || '',
        phoneNumber: fullItem?.phoneNumber || item.phoneNumber || '',
        nationalId: fullItem?.nationalId || item.nationalId || '',
        isActive: isActiveValue,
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
        await driverApi.delete(id)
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
      <h2>السائقين — Drivers</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة السائقين</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة سائق جديد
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
                  <th>الجوال</th>
                  <th>الهوية</th>
                  <th>الحالة</th>
                  <th>ملاحظات</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
                      لا توجد بيانات
                    </td>
                  </tr>
                ) : (
                  items.map((it) => (
                    <tr key={it.id}>
                      <td>{it.fullName}</td>
                      <td>{it.phoneNumber}</td>
                      <td>{it.nationalId}</td>
                      <td>
                        <span className={`badge ${it.isActive ? 'badge-success' : 'badge-error'}`}>
                          {it.isActive ? 'نشط' : 'غير نشط'}
                        </span>
                      </td>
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
        title={editingItem ? 'تعديل سائق' : 'إضافة سائق جديد'}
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
              <FormSection title="البيانات الشخصية">
                <FormField name="fullName" label="الاسم الكامل" required maxLength={100} autoFocus full />
                <FormField name="nationalId" label="رقم الهوية" required maxLength={50} dir="ltr" hint="لا يمكن تكراره لسائق آخر" />
                <FormField name="phoneNumber" type="tel" label="رقم الجوال" required maxLength={20} dir="ltr" placeholder="+249 9xx xxx xxx" inputMode="tel" />
              </FormSection>
              <FormSection title="الحالة">
                <FormField name="isActive" type="checkbox" label="سائق نشط" hint="السائق غير النشط لا يمكن تسجيله في الورديات" full />
                <FormField name="notes" type="textarea" label="ملاحظات" rows="3" maxLength={500} full />
              </FormSection>
              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة السائق'} />
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  )
}

