import React, { useEffect, useState } from 'react'
import { TOAST_EVENT } from './notify'
import './Toast.css'

/** Renders the toasts. Mount once (in MainLayout). */
export function ToastHost() {
  const [toasts, setToasts] = useState([])

  useEffect(() => {
    let nextId = 1
    function onToast(e) {
      const id = nextId++
      setToasts(list => [...list, { id, ...e.detail }])
      setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), 3000)
    }
    globalThis.addEventListener(TOAST_EVENT, onToast)
    return () => globalThis.removeEventListener(TOAST_EVENT, onToast)
  }, [])

  return (
    <div className="toast-host" role="status" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          {t.message}
        </div>
      ))}
    </div>
  )
}
