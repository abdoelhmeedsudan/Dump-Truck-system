export const TOAST_EVENT = 'app:toast'

/**
 * Show a short message from anywhere: notify('تم الحفظ بنجاح') or notify('خطأ', 'error')
 * type: 'success' | 'error' | 'info'. Rendered by <ToastHost /> (mounted in MainLayout).
 */
export function notify(message, type = 'success') {
  globalThis.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, type } }))
}
