import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { requiredText, optionalText, requiredSelect, amount, toText, toNumber } from '../utils/validation'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import Pagination from '../components/Pagination'
import { dumpTruckApi, extractPaginatedData, extractObjectFromResponse } from '../services/apiService'
import '../pages/styles.css'

// DumpTruckStatus enum: 1=Active, 2=Inactive, 3=UnderMaintenance
const statusOptions = [
  { value: 1, label: 'نشط' },
  { value: 2, label: 'غير نشط' },
  { value: 3, label: 'تحت الصيانة' }
]

// TruckType is stored as text; these are the standard values
const truckTypeOptions = [
  { value: 'Small', label: 'صغير' },
  { value: 'Medium', label: 'متوسط' },
  { value: 'Large', label: 'كبير' }
]

function getTruckTypeLabel(value) {
  return truckTypeOptions.find(opt => opt.value === value)?.label || value
}

// Limits follow the database: TruckNumber 50, PlateNumber 20, TruckType 100, Model 50, LoadCapacity decimal(10,2)
const validationSchema = Yup.object({
  truckNumber: requiredText(50),
  plateNumber: requiredText(20),
  truckType: requiredSelect('اختر نوع القلاب'),
  model: optionalText(50),
  loadCapacity: amount({ required: true }),
  status: requiredSelect('اختر الحالة'),
  notes: optionalText(500)
})

export default function DumpTrucks() {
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
    truckNumber: '',
    plateNumber: '',
    truckType: '',
    model: '',
    loadCapacity: '',
    status: 1,
    notes: ''
  }

  useEffect(() => {
    loadData()
  }, [currentPage])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await dumpTruckApi.getAll({
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
      console.error('Error loading dump trucks:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      const submitData = {
        ...values,
        truckNumber: toText(values.truckNumber),
        plateNumber: toText(values.plateNumber),
        model: toText(values.model, null),
        notes: toText(values.notes, null),
        loadCapacity: toNumber(values.loadCapacity),
        status: Number.parseInt(values.status) || 1
      }
      if (editingItem) {
        await dumpTruckApi.update({ ...submitData, id: editingItem.id })
      } else {
        await dumpTruckApi.create(submitData)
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
      const response = await dumpTruckApi.getById(item.id)
      const fullItem = extractObjectFromResponse(response)

      // Ensure we have the required fields with proper defaults
      const itemToEdit = {
        id: fullItem?.id || item.id,
        truckNumber: fullItem?.truckNumber || item.truckNumber || '',
        plateNumber: fullItem?.plateNumber || item.plateNumber || '',
        truckType: fullItem?.truckType || item.truckType || '',
        model: fullItem?.model || item.model || '',
        loadCapacity: fullItem?.loadCapacity !== undefined ? fullItem.loadCapacity : (item.loadCapacity !== undefined ? item.loadCapacity : ''),
        status: fullItem?.status !== undefined ? fullItem.status : (item.status !== undefined ? item.status : 1),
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
        await dumpTruckApi.delete(id)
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

  function getStatusLabel(status) {
    const option = statusOptions.find(opt => opt.value === Number(status))
    return option ? option.label : status
  }

  return (
    <div className="page">
      <h2>القلابات — Dump Trucks</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة القلابات</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة قلاب جديد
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
                  <th>رقم القلاب</th>
                  <th>لوحة</th>
                  <th>النوع</th>
                  <th>الطراز</th>
                  <th>السعة</th>
                  <th>الحالة</th>
                  <th>ملاحظات</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted)' }}>
                      لا توجد بيانات
                    </td>
                  </tr>
                ) : (
                  items.map((it) => (
                    <tr key={it.id}>
                      <td>{it.truckNumber}</td>
                      <td>{it.plateNumber}</td>
                      <td>{getTruckTypeLabel(it.truckType)}</td>
                      <td>{it.model}</td>
                      <td>{it.loadCapacity}</td>
                      <td>
                        <span className={`badge ${it.status === 1 ? 'badge-success' :
                            it.status === 3 ? 'badge-warning' : 'badge-error'
                          }`}>
                          {getStatusLabel(it.status)}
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
        title={editingItem ? 'تعديل قلاب' : 'إضافة قلاب جديد'}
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
              <FormSection title="بيانات القلاب">
                <FormField name="truckNumber" label="رقم القلاب" required maxLength={50} autoFocus dir="ltr" placeholder="DT-001" hint="رقم داخلي فريد" />
                <FormField name="plateNumber" label="رقم اللوحة" required maxLength={20} hint="لا يمكن تكراره" />
                <FormField name="truckType" type="select" label="نوع القلاب" required>
                  <option value="">اختر النوع</option>
                  {truckTypeOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                  {/* keep an old free-text value visible when editing */}
                  {values.truckType && !truckTypeOptions.some(opt => opt.value === values.truckType) && (
                    <option value={values.truckType}>{values.truckType}</option>
                  )}
                </FormField>
                <FormField name="model" label="الطراز" maxLength={50} placeholder="مثال: Volvo FMX" />
              </FormSection>
              <FormSection title="التشغيل">
                <FormField name="loadCapacity" type="number" min="0" step="0.01" label="سعة الحمولة" required inputMode="decimal" />
                <FormField name="status" type="select" label="الحالة" required hint="«تحت الصيانة» تُضبط تلقائياً من سجلات الصيانة">
                  {statusOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </FormField>
                <FormField name="notes" type="textarea" label="ملاحظات" rows="3" maxLength={500} full />
              </FormSection>
              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة القلاب'} />
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  )
}

