import React, { useState, useEffect } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import FormField from '../components/FormField'
import { FormSection, FormError, FormActions, FocusFirstError } from '../components/FormLayout'
import { optionalText, requiredSelect, amount, dateField, toText, toNumber, toNumberOrNull } from '../utils/validation'
import Modal from '../components/Modal'
import { notify } from '../components/notify'
import Pagination from '../components/Pagination'
import { revenueRateApi, extractPaginatedData, extractObjectFromResponse } from '../services/apiService'
import { useSites, lookupName, renderLookupOptions } from '../hooks/useLookups'
import '../pages/styles.css'

const currencyOptions = [
  { value: 'SDG', label: 'SDG - جنيه سوداني' },
  { value: 'SAR', label: 'SAR - ريال سعودي' },
  { value: 'USD', label: 'USD - دولار أمريكي' },
  { value: 'AED', label: 'AED - درهم إماراتي' },
  { value: 'EGP', label: 'EGP - جنيه مصري' }
]

// RatePerTrip decimal(10,2), ExchangeRateToSar decimal(10,4)
const validationSchema = Yup.object({
  siteId: requiredSelect('اختر الموقع'),
  effectiveFrom: dateField(),
  ratePerTrip: amount({ required: true }),
  currencyCode: requiredSelect('اختر العملة'),
  exchangeRateToSar: amount({ positive: true, max: 999999.9999, decimals: 4 }),
  notes: optionalText(500)
})

export default function RevenueRates() {
  const [items, setItems] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const { sites } = useSites()

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [pageSize] = useState(10)

  const initialValues = {
    siteId: '',
    effectiveFrom: '',
    ratePerTrip: '',
    currencyCode: 'SDG',
    exchangeRateToSar: '',
    notes: ''
  }

  useEffect(() => {
    loadData()
  }, [currentPage])

  async function loadData() {
    try {
      setLoading(true)
      setError(null)
      const data = await revenueRateApi.getAll({
        pageNumber: currentPage,
        pageSize: pageSize
      })
      const paginatedData = extractPaginatedData(data)
      setItems(paginatedData.items)
      setTotalPages(paginatedData.totalPages)
    } catch (err) {
      setError(err.message || 'حدث خطأ أثناء تحميل البيانات')
      console.error('Error loading revenue rates:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
    try {
      setStatus(null)
      const submitData = {
        ...values,
        ratePerTrip: toNumber(values.ratePerTrip),
        exchangeRateToSar: toNumberOrNull(values.exchangeRateToSar),
        notes: toText(values.notes, null)
      }
      if (editingItem) {
        await revenueRateApi.update({ ...submitData, id: editingItem.id })
      } else {
        await revenueRateApi.create(submitData)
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
      const response = await revenueRateApi.getById(item.id)
      const fullItem = extractObjectFromResponse(response)

      const itemToEdit = {
        id: fullItem?.id || item.id,
        siteId: fullItem?.siteId || item.siteId || '',
        effectiveFrom: fullItem?.effectiveFrom || item.effectiveFrom || '',
        ratePerTrip: fullItem?.ratePerTrip !== undefined ? fullItem.ratePerTrip : (item.ratePerTrip !== undefined ? item.ratePerTrip : ''),
        currencyCode: fullItem?.currencyCode || item.currencyCode || 'SDG',
        exchangeRateToSar: fullItem?.exchangeRateToSar !== undefined ? fullItem.exchangeRateToSar : (item.exchangeRateToSar !== undefined ? item.exchangeRateToSar : ''),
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
        await revenueRateApi.delete(id)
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
      <h2>أسعار النقلات — Revenue Rates</h2>

      {error && (
        <div className="badge badge-error" style={{ display: 'block', marginBottom: '1rem', padding: '1rem' }}>
          {error}
        </div>
      )}

      <div className="table-section">
        <div className="table-section-title">
          <span>قائمة الأسعار</span>
          <button onClick={handleAdd} disabled={loading} className="primary">
            + إضافة سعر جديد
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
                  <th>الموقع</th>
                  <th>من تاريخ</th>
                  <th>السعر</th>
                  <th>العملة</th>
                  <th>سعر الصرف</th>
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
                      <td>{getSiteName(it.siteId)}</td>
                      <td>{it.effectiveFrom}</td>
                      <td>{it.ratePerTrip}</td>
                      <td>{it.currencyCode}</td>
                      <td>{it.exchangeRateToSar}</td>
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
        title={editingItem ? 'تعديل سعر' : 'إضافة سعر جديد'}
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
              <FormSection title="الموقع والسريان">
                <FormField name="siteId" type="select" label="الموقع" required autoFocus>
                  <option value="">اختر الموقع</option>
                  {renderLookupOptions(sites, values.siteId)}
                </FormField>
                <FormField name="effectiveFrom" type="date" label="يسري السعر من تاريخ" required hint="يُطبّق على الورديات من هذا التاريخ حتى السعر التالي" />
              </FormSection>
              <FormSection title="السعر">
                <FormField name="ratePerTrip" type="number" min="0" step="0.01" label="سعر النقلة" required inputMode="decimal" suffix={values.currencyCode} />
                <FormField name="currencyCode" type="select" label="العملة" required>
                  {currencyOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </FormField>
                <FormField name="exchangeRateToSar" type="number" min="0" step="0.0001" label="سعر الصرف إلى الريال السعودي" inputMode="decimal" hint="اختياري" />
                <FormField name="notes" type="textarea" label="ملاحظات" rows="2" maxLength={500} full />
              </FormSection>
              <FormActions onCancel={handleClose} submitLabel={editingItem ? 'حفظ التعديلات' : 'إضافة السعر'} />
            </Form>
          )}
        </Formik>
      </Modal>
    </div>
  )
}
