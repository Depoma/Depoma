import React, { useState } from 'react';
import type { UserRole } from '../../api/auth.api';
import logoDepoma from '../../assets/logo-depoma.svg';
import { useAuth } from '../../features/auth/useAuth';
import { formatJalaliDate } from '../../lib/date';

export type NavRouteKey =
  | 'dashboard'
  | 'inventory'
  | 'movements'
  | 'products'
  | 'warehouses'
  | 'users';

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

interface AppShellProps {
  activeRoute: NavRouteKey;
  onNavigate: (route: NavRouteKey) => void;
  title: string;
  breadcrumbs: BreadcrumbItem[];
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'مدیر سیستم',
  OPERATOR: 'اپراتور انبار',
  MANAGER: 'مدیر عملیات (فقط مشاهده)',
};

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'دپ';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0] ?? ''}\u200c${parts[1][0] ?? ''}`;
}

const navItems: Array<{
  key: NavRouteKey;
  label: string;
  adminOnly?: boolean;
  icon: React.ReactNode;
}> = [
  {
    key: 'dashboard',
    label: 'داشبورد',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        <rect x="3" y="3" width="7" height="9" rx="1" />
        <rect x="14" y="3" width="7" height="5" rx="1" />
        <rect x="14" y="12" width="7" height="9" rx="1" />
        <rect x="3" y="16" width="7" height="5" rx="1" />
      </svg>
    ),
  },
  {
    key: 'inventory',
    label: 'موجودی و عملیات انبار',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      </svg>
    ),
  },
  {
    key: 'movements',
    label: 'تاریخچه گردش کالا',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
        <path d="M12 7v5l4 2" />
      </svg>
    ),
  },
  {
    key: 'products',
    label: 'کالاها و دسته‌بندی‌ها',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      </svg>
    ),
  },
  {
    key: 'warehouses',
    label: 'انبارها',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="M3 21h18M5 21V7l7-4 7 4v14" />
      </svg>
    ),
  },
  {
    key: 'users',
    label: 'مدیریت کاربران',
    adminOnly: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  title,
  breadcrumbs,
  children,
}) => {
  const { user, logout } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [todayLabel] = useState(() => formatJalaliDate(new Date()));

  const visibleNavItems = navItems.filter(
    (item) => !item.adminOnly || user?.role === 'ADMIN',
  );

  const handleNavClick = (key: NavRouteKey) => {
    onNavigate(key);
    setMobileOpen(false);
  };

  return (
    <div dir="rtl" className="app-shell">
      <div
        className={`drawer-backdrop ${mobileOpen ? 'is-open' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside
        className={`sidebar ${sidebarCollapsed ? 'is-collapsed' : ''} ${
          mobileOpen ? 'is-open' : ''
        }`}
        aria-label="منوی اصلی"
      >
        <div className="sidebar-brand">
          <a
            href="#dashboard"
            className="brand-lockup"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('dashboard');
            }}
          >
            <img src={logoDepoma} alt="دپوما" className="brand-mark" />
            <div className="brand-text">
              <span className="brand-title">دپوما</span>
              <span className="brand-subtitle">سامانه مدیریت انبار</span>
            </div>
          </a>

          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={() => setSidebarCollapsed((prev) => !prev)}
            aria-label={sidebarCollapsed ? 'باز کردن منو' : 'جمع کردن منو'}
            title={sidebarCollapsed ? 'باز کردن منو' : 'جمع کردن منو'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>

          <button
            type="button"
            className="drawer-close-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="بستن منو"
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-nav">
          {visibleNavItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNavClick(item.key)}
              className={`nav-item ${activeRoute === item.key ? 'is-active' : ''}`}
              aria-current={activeRoute === item.key ? 'page' : undefined}
              style={{
                border: 0,
                background: activeRoute === item.key ? undefined : 'transparent',
                width: '100%',
              }}
            >
              {item.icon}
              <span className="nav-label">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <span>نسخه ۱٫۰ MVP</span>
          <span className="badge badge-brand" style={{ fontSize: 11 }}>
            {user ? ROLE_LABELS[user.role].split(' ')[0] : 'فاز ۵'}
          </span>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-start">
            <button
              type="button"
              className="btn btn-ghost btn-icon topbar-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="باز کردن منو"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            <div className="topbar-heading-group">
              <span className="topbar-title">{title}</span>
              <nav className="breadcrumb" aria-label="مسیر صفحه">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.label}>
                    {idx > 0 && <span>/</span>}
                    {crumb.onClick ? (
                      <a
                        href={`#${crumb.label}`}
                        onClick={(e) => {
                          e.preventDefault();
                          crumb.onClick?.();
                        }}
                      >
                        {crumb.label}
                      </a>
                    ) : (
                      <span className={idx === breadcrumbs.length - 1 ? 'breadcrumb-current' : ''}>
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            </div>
          </div>

          <div className="topbar-end">
            <span className="date-chip">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
              {todayLabel}
            </span>

            {user && (
              <div className="user-chip">
                <span
                  className="avatar"
                  style={
                    user.role === 'ADMIN'
                      ? { background: '#DCFCE7', color: '#15803D' }
                      : undefined
                  }
                >
                  {getInitials(user.fullName)}
                </span>
                <div className="user-meta">
                  <span className="user-name">{user.fullName}</span>
                  <span className="user-role">{ROLE_LABELS[user.role]}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: 'var(--color-danger)' }}
              onClick={() => void logout()}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              خروج
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
};
