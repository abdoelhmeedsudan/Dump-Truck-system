import React, { useState } from 'react'
import { NavLink, Outlet, Navigate, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Truck, IdCard, MapPin, Calendar,
  ClipboardList, Tag, Receipt, Wrench, FileText,
  BadgeDollarSign, LogOut, ChevronUp, Lock,
  CalendarPlus, ChartColumn, UsersRound, Menu, X, Plus
} from 'lucide-react'
import { authApi } from '../services/apiService'
import { ToastHost } from '../components/Toast'
import './layouts.css'

// Navigation groups (design: "Navigation Groups")
const NAV_GROUPS = [
  {
    label: 'الرئيسية',
    items: [
      { to: '/dashboard', label: 'لوحة التحكم', icon: LayoutDashboard, subtitle: 'ملخص الأداء التشغيلي والمالي للأسطول' },
      { to: '/daily-shift', label: 'إدخال وردية يومية', icon: CalendarPlus, subtitle: 'تسجيل نقلات ومصاريف القلابات للوردية' },
      { to: '/reports', label: 'التقارير', icon: ChartColumn, subtitle: 'تقارير الأداء حسب القلاب والسائق والموقع والصيانة' },
    ],
  },
  {
    label: 'البيانات الأساسية',
    items: [
      { to: '/dump-trucks', label: 'القلابات', icon: Truck, subtitle: 'إدارة أسطول القلابات وحالتها' },
      { to: '/drivers', label: 'السائقين', icon: IdCard, subtitle: 'بيانات السائقين وحالتهم' },
      { to: '/sites', label: 'المواقع', icon: MapPin, subtitle: 'مواقع العمل والمشاريع' },
      { to: '/revenue-rates', label: 'أسعار النقلات', icon: BadgeDollarSign, subtitle: 'أسعار النقلة لكل موقع حسب تاريخ السريان' },
    ],
  },
  {
    label: 'العمليات والصيانة',
    items: [
      { to: '/shifts', label: 'الورديات', icon: Calendar, subtitle: 'الورديات اليومية لكل موقع' },
      { to: '/shift-truck-entries', label: 'سجلات التشغيل', icon: ClipboardList, subtitle: 'نقلات القلابات في كل وردية' },
      { to: '/shift-expenses', label: 'المصاريف', icon: Receipt, subtitle: 'مصاريف الورديات' },
      { to: '/maintenance-records', label: 'سجلات الصيانة', icon: Wrench, subtitle: 'الصيانة المفتوحة والمكتملة والصيانة الدورية' },
    ],
  },
  {
    label: 'الإعدادات',
    items: [
      { to: '/expense-types', label: 'أنواع المصاريف', icon: Tag, subtitle: 'تصنيفات المصاريف' },
      { to: '/maintenance-types', label: 'أنواع الصيانة', icon: FileText, subtitle: 'أنواع الصيانة وجداولها الدورية' },
      { to: '/users', label: 'المستخدمون', icon: UsersRound, subtitle: 'الحسابات والأدوار وكلمات المرور' },
    ],
  },
]

const EXTRA_TITLES = {
  '/profile/change-password': { label: 'تغيير كلمة المرور', subtitle: 'إعدادات الحساب' },
}

function findPage(pathname) {
  const path = pathname === '/' ? '/dashboard' : pathname
  for (const group of NAV_GROUPS) {
    const item = group.items.find(i => path.startsWith(i.to))
    if (item) return item
  }
  return EXTRA_TITLES[path] || { label: 'نظام إدارة القلابات', subtitle: '' }
}

const todayLabel = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
}).format(new Date())

export default function MainLayout() {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const location = useLocation()

  // Check authentication
  const isAuthenticated = authApi.isAuthenticated()
  const currentUser = (isAuthenticated && authApi.getCurrentUser()) || { username: 'المستخدم', roles: [] }

  // Close the mobile drawer and the user menu after choosing a page
  const closeMenus = () => {
    setIsSidebarOpen(false)
    setIsUserMenuOpen(false)
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />
  }

  const page = findPage(location.pathname)
  const username = currentUser.username || 'المستخدم'
  const initials = username.trim().slice(0, 2)

  const linkClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`

  return (
    <div className="app-shell">
      {isSidebarOpen && <div className="sidebar-backdrop" onClick={() => setIsSidebarOpen(false)} />}

      <aside className={`sidebar${isSidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-top">
          <div className="brand">
            <div className="brand-logo"><Truck size={22} /></div>
            <div className="brand-text">
              <span className="brand-title">إدارة القلابات</span>
              <span className="brand-sub">DumpTruck OPS</span>
            </div>
            <button type="button" className="icon-btn sidebar-close" aria-label="إغلاق القائمة" onClick={() => setIsSidebarOpen(false)}>
              <X size={20} />
            </button>
          </div>

          <nav aria-label="القائمة الرئيسية" className="nav-groups">
            {NAV_GROUPS.map(group => (
              <div key={group.label} className="nav-group">
                <span className="nav-group-label">{group.label}</span>
                {group.items.map(item => (
                  <NavLink key={item.to} to={item.to} className={linkClass} onClick={closeMenus}>
                    <item.icon size={19} />
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </div>

        <div className="sidebar-user">
          {isUserMenuOpen && (
            <div className="user-menu">
              <NavLink to="/profile/change-password" className="user-menu-item" onClick={closeMenus}>
                <Lock size={17} />
                <span>تغيير كلمة المرور</span>
              </NavLink>
            </div>
          )}
          <button type="button" className="user-trigger" onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}>
            <span className="user-avatar">{initials}</span>
            <span className="user-info">
              <span className="user-name">{username}</span>
              <span className="user-role">مدير النظام</span>
            </span>
            <ChevronUp size={16} className={`user-chevron${isUserMenuOpen ? '' : ' closed'}`} />
          </button>
          <button
            type="button"
            className="icon-btn logout-btn"
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
            onClick={() => authApi.logout()}
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-title">
            <button type="button" className="icon-btn menu-btn" aria-label="فتح القائمة" onClick={() => setIsSidebarOpen(true)}>
              <Menu size={20} />
            </button>
            <div>
              <h1 className="page-title">{page.label}</h1>
              <p className="page-subtitle">{page.subtitle ? `${page.subtitle} — ` : ''}{todayLabel}</p>
            </div>
          </div>
          <div className="topbar-actions">
            <NavLink to="/maintenance-records" className="btn btn-outline">
              <Wrench size={17} className="text-accent" />
              <span>تسجيل صيانة</span>
            </NavLink>
            <NavLink to="/daily-shift" className="btn btn-primary">
              <Plus size={17} />
              <span>إدخال وردية</span>
            </NavLink>
          </div>
        </header>

        <main className="main-content">
          <Outlet />
        </main>

        <footer className="main-footer">
          © {new Date().getFullYear()} نظام إدارة القلابات
        </footer>
      </div>
      <ToastHost />
    </div>
  )
}
