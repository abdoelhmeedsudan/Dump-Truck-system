import React, { useEffect, useState } from 'react'
import { X, Maximize2, Minimize2 } from 'lucide-react'
import './Modal.css'

/**
 * @param {'sm'|'md'|'lg'} size  sm ≈ 480px (1–3 fields), md ≈ 680px (default), lg ≈ 860px
 */
export default function Modal({ isOpen, ...props }) {
  if (!isOpen) return null
  // Mounted only while open, so the maximized state resets every time the modal opens
  return <ModalDialog {...props} />
}

function ModalDialog({ onClose, title, subtitle, size = 'md', children }) {
  const [maximized, setMaximized] = useState(false)
  const toggleSize = () => setMaximized(m => !m)

  // Close with Escape and lock page scroll while open
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  const sizeLabel = maximized ? 'تصغير النافذة' : 'تكبير النافذة'

  return (
    <div className={`modal-overlay${maximized ? ' maximized' : ''}`} onMouseDown={onClose}>
      <div
        className={`modal-content modal-${size}${maximized ? ' modal-maximized' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Double-clicking the header also toggles the size */}
        <div className="modal-header" onDoubleClick={toggleSize}>
          <div>
            <h3 className="modal-title" id="modal-title">{title}</h3>
            {subtitle && <p className="modal-subtitle">{subtitle}</p>}
          </div>
          <div className="modal-header-actions">
            <button
              type="button"
              className="modal-icon-btn"
              onClick={toggleSize}
              aria-label={sizeLabel}
              aria-pressed={maximized}
              title={sizeLabel}
            >
              {maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button type="button" className="modal-icon-btn modal-close" onClick={onClose} aria-label="إغلاق" title="إغلاق (Esc)">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="modal-body">
          {children}
        </div>
      </div>
    </div>
  )
}
