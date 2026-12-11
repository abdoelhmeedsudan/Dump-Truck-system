import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { requiredText, optionalText, wholeNumber, toText, toNumberOrNull } from '../utils/validation'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import Pagination from '../components/Pagination'
import { maintenanceTypeApi, extractPaginatedData, extractObjectFromResponse } from '../services/apiService'
import '../pages/styles.css'

const validationSchema = Yup.object({
  name: requiredText(100),
  isActive: Yup.boolean(),
  notes: optionalText(500),
  // Optional preventive schedule (blank = no schedule, no alerts)
  intervalDays: wholeNumber({ positive: true, max: 3650 }),
  intervalTrips: wholeNumber({ positive: true, max: 1000000 })
})

export default function MaintenanceTypes() {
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
    isActive: true,
    notes: '',
    intervalDays: '',
    intervalTrips: ''
  }

  useEffect(() => {
    loadData()
  }, [currentPage])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await maintenanceTypeApi.getAll({
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
    } catch (err) {
      console.error('Error loading maintenance types:', err)
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      const data = {
        ...values,
        name: toText(values.name),
        notes: toText(values.notes, null),
        intervalDays: toNumberOrNull(values.intervalDays),
        intervalTrips: toNumberOrNull(values.intervalTrips)
      }
      if (editingItem) {
        await maintenanceTypeApi.update({ ...data, id: editingItem.id })
      } else {
        await maintenanceTypeApi.create(data)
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
      const response = await maintenanceTypeApi.getById(item.id)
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
        name: fullItem?.name || item.name || '',
        isActive: isActiveValue,
        notes: fullItem?.notes || item.notes || '',
        intervalDays: fullItem?.intervalDays ?? item.intervalDays ?? '',
        intervalTrips: fullItem?.intervalTrips ?? item.intervalTrips ?? ''
      }

      setEditingItem(itemToEdit)
      setIsModalOpen(true)
    } catch (err) {
      console.error('Error loading item for edit:', err)
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
    }
  }

  async function handleDelete(id) {
    if (globalThis.confirm('هل أنت متأكد من حذف هذا العنصر؟')) {
      try {
        setError(null)
        await maintenanceTypeApi.delete(id)
        await loadData()
        notify('تم الحذف بنجاح')
      } catch (err) {
        console.error('Error deleting item:', err)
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
      <h2>أنواع الصيانة — Maintenance Types</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة أنواع الصيانة</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة نوع صيانة جديد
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
                  <th>الحالة</th>
                  <th>الصيانة الدورية</th>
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
                      <td>{it.name}</td>
                      <td>{it.isActive ? 'نشط' : 'غير نشط'}</td>
                      <td>
                        {[it.intervalDays && `كل ${it.intervalDays} يوم`, it.intervalTrips && `كل ${it.intervalTrips} نقلة`]
                          .filter(Boolean).join(' أو ') || '—'}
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
        title={editingItem ? 'تعديل نوع صيانة' : 'إضافة نوع صيانة جديد'}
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
              <FormSection title="بيانات النوع">
                <FormField name="name" label="اسم نوع الصيانة" required maxLength={100} autoFocus placeholder="مثال: تغيير زيت" full />
                <FormField name="isActive" type="checkbox" label="نشط" hint="الأنواع غير النشطة لا تظهر عند تسجيل صيانة ولا تصدر لها تنبيهات" full />
              </FormSection>
              <FormSection
                title="الصيانة الدورية"
                description="اختياري — اترك الحقلين فارغين إذا لم يكن للنوع جدول دوري. عند تحديد الاثنين يُعتمد الأسبق استحقاقاً."
              >
                <FormField name="intervalDays" type="number" min="1" step="1" label="كل" suffix="يوم" placeholder="مثال: 90" inputMode="numeric" />
                <FormField name="intervalTrips" type="number" min="1" step="1" label="أو كل" suffix="نقلة" placeholder="مثال: 300" inputMode="numeric" />
              </FormSection>
              <FormSection columns={1}>
                <FormField name="notes" type="textarea" label="ملاحظات" rows="3" maxLength={500} />
              </FormSection>
              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة النوع'} />
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  )
}
