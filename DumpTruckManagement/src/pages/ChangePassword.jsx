import React, { useState } from 'react'
import { Formik, Form } from 'formik'
import * as Yup from 'yup'
import { CheckCircle2 } from 'lucide-react'
import FormField from '../components/FormField'
import { FormSection, FormError, FocusFirstError } from '../components/FormLayout'
import { userApi } from '../services/apiService'
import { password, messages } from '../utils/validation'
import '../pages/styles.css'

const validationSchema = Yup.object({
    currentPassword: Yup.string().required(messages.required),
    newPassword: password().test(
        'differs-from-current',
        'كلمة المرور الجديدة يجب أن تختلف عن الحالية',
        function (value) { return !value || value !== this.parent.currentPassword }
    ),
    confirmNewPassword: Yup.string()
        .required(messages.required)
        .oneOf([Yup.ref('newPassword')], 'كلمتا المرور غير متطابقتين')
})

const initialValues = { currentPassword: '', newPassword: '', confirmNewPassword: '' }

export default function ChangePassword() {
    const [success, setSuccess] = useState(null)

    async function handleSubmit(values, { resetForm, setSubmitting, setStatus }) {
        setStatus(null)
        setSuccess(null)
        try {
            await userApi.changePassword({
                currentPassword: values.currentPassword,
                newPassword: values.newPassword,
                confirmNewPassword: values.confirmNewPassword
            })
            setSuccess('تم تغيير كلمة المرور بنجاح. استخدم كلمة المرور الجديدة عند تسجيل الدخول القادم.')
            resetForm()
        } catch (err) {
            setStatus(err.message || 'حدث خطأ أثناء تغيير كلمة المرور')
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <div className="page" style={{ maxWidth: 640, margin: '0 auto' }}>
            <h2>تغيير كلمة المرور</h2>

            {success && (
                <div className="form-note" role="status" style={{ background: 'var(--c-success-container)', color: 'var(--c-on-success-container)', borderColor: '#BBF7D0' }}>
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{success}</span>
                </div>
            )}

            <Formik initialValues={initialValues} validationSchema={validationSchema} onSubmit={handleSubmit}>
                {({ isSubmitting }) => (
                    <Form className="form-card" noValidate>
                        <FormError />
                        <FocusFirstError />
                        <FormSection title="كلمة المرور الحالية" columns={1}>
                            <FormField name="currentPassword" type="password" label="كلمة المرور الحالية" required dir="ltr" autoComplete="current-password" />
                        </FormSection>
                        <FormSection title="كلمة المرور الجديدة" description="6 أحرف على الأقل، وتحتوي على حرف كبير وحرف صغير ورقم ورمز">
                            <FormField name="newPassword" type="password" label="كلمة المرور الجديدة" required dir="ltr" autoComplete="new-password" />
                            <FormField name="confirmNewPassword" type="password" label="تأكيد كلمة المرور الجديدة" required dir="ltr" autoComplete="new-password" />
                        </FormSection>
                        <div className="actions">
                            <button type="submit" className="primary" disabled={isSubmitting}>
                                {isSubmitting ? 'جارٍ الحفظ...' : 'تغيير كلمة المرور'}
                            </button>
                        </div>
                    </Form>
                )}
            </Formik>
        </div>
    )
}
