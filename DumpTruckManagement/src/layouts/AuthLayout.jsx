import React from 'react'
import { Truck } from 'lucide-react'
import './layouts.css'

export default function AuthLayout({ children }) {
  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-logo"><Truck size={26} /></div>
          <div>
            <h2 className="auth-title">نظام إدارة القلابات</h2>
            <p className="auth-subtitle">سجّل الدخول للمتابعة</p>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}
