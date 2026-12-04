import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { fetchDashboardSummary } from '../../api/dashboard.api';
import { formatJalaliDate, formatPersianNumber } from '../../lib/date';
import { useAuth } from '../auth/useAuth';

interface DashboardPageProps {
  onOpenStockIn: () => void;
  onOpenStockOut: () => void;
  onOpenLowStockInventory: () => void;
  onOpenMovements: () => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onOpenStockIn,
  onOpenStockOut,
  onOpenLowStockInventory,
  onOpenMovements,
}) => {
  const { user } = useAuth();
  const canMutateStock = user?.role === 'ADMIN' || user?.role === 'OPERATOR';

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => fetchDashboardSummary(),
  });

  const assignedNames =
    user?.role === 'OPERATOR'
      ? user.assignedWarehouses.map((w) => w.name).join('، ') || 'بدون انبار تخصیص‌یافته'
      : 'مشاهده سراسری همه انبارها';

  return (
    <>
      <section className="page-header">
        <div className="page-header-titles">
          <h1 className="t-display">داشبورد مدیریتی و وضعیت انبارها</h1>
          <p className="t-body text-secondary">
            خوش آمدید، <strong>{user?.fullName}</strong> — دسترسی فعال: {assignedNames}
          </p>
        </div>

        {canMutateStock && (
          <div className="page-header-actions">
            <button type="button" className="btn btn-stock-in" onClick={onOpenStockIn}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
              ثبت ورود کالا
            </button>
            <button type="button" className="btn btn-stock-out" onClick={onOpenStockOut}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14" />
              </svg>
              ثبت خروج کالا
            </button>
          </div>
        )}
      </section>

      {isError && (
        <div className="alert alert-danger" role="alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="m15 9-6 6M9 9l6 6" />
          </svg>
          <div className="alert-content">
            <div className="alert-title">خطا در بارگذاری خلاصه داشبورد</div>
            <div>{error instanceof Error ? error.message : 'لطفاً دوباره تلاش کنید.'}</div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => refetch()}>
            تلاش مجدد
          </button>
        </div>
      )}

      <section className="kpi-grid" aria-label="شاخص‌های کلیدی موجودی">
        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">کالاهای فعال کاتالوگ</span>
            <span className="kpi-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
              </svg>
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-number tabular-nums">
              {isLoading ? '—' : formatPersianNumber(data?.totalActiveProducts ?? 0)}
            </span>
            <span className="kpi-unit">قلم کالا</span>
          </div>
          <div className="kpi-footer">
            <span>کالاهای قابل ثبت در گردش</span>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">انبارهای مجاز فعال</span>
            <span className="kpi-icon kpi-icon--emerald">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="M3 21h18M5 21V7l7-4 7 4v14" />
              </svg>
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-number tabular-nums">
              {isLoading ? '—' : formatPersianNumber(data?.totalAccessibleWarehouses ?? 0)}
            </span>
            <span className="kpi-unit">انبار</span>
          </div>
          <div className="kpi-footer">
            <span>{user?.role === 'OPERATOR' ? 'محدود به انبارهای تخصیص‌یافته' : 'کل انبارهای فعال سازمان'}</span>
          </div>
        </article>

        <article
          className="kpi-card kpi-card--warning"
          style={{ cursor: 'pointer' }}
          onClick={onOpenLowStockInventory}
        >
          <div className="kpi-head">
            <span className="kpi-label">هشدار کمبود موجودی</span>
            <span className="kpi-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <path d="M12 9v4M12 17h.01" />
              </svg>
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-number tabular-nums">
              {isLoading ? '—' : formatPersianNumber(data?.lowStockItemsCount ?? 0)}
            </span>
            <span className="kpi-unit">مورد</span>
          </div>
          <div className="kpi-footer">
            <span>موجودی کمتر یا مساوی آستانه</span>
            <span style={{ color: 'var(--color-brand)', fontWeight: 600 }}>مشاهده ←</span>
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-head">
            <span className="kpi-label">عملیات ثبت‌شده امروز</span>
            <span className="kpi-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M12 7v5l4 2" />
              </svg>
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-number tabular-nums">
              {isLoading ? '—' : formatPersianNumber(data?.todayMovementsCount ?? 0)}
            </span>
            <span className="kpi-unit">تراکنش</span>
          </div>
          <div className="kpi-footer">
            <span>دفتر کل امروز (UTC)</span>
          </div>
        </article>
      </section>

      <section className="table-card">
        <div className="card-header">
          <div>
            <h2 className="t-card">آخرین گردش‌های ثبت‌شده</h2>
            <p className="t-caption">نمایش ۱۰ تراکنش اخیر ورود و خروج کالا در انبارهای مجاز</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenMovements}>
            مشاهده همه گردش‌ها
          </button>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>نوع عملیات</th>
                <th>کالا و کد SKU</th>
                <th>انبار</th>
                <th>تغییر موجودی</th>
                <th>مانده بعد از عملیات</th>
                <th>علت / مرجع</th>
                <th>ثبت‌کننده</th>
                <th>تاریخ و ساعت</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td><div className="skeleton" style={{ width: 72 }} /></td>
                    <td><div className="skeleton" style={{ width: '80%' }} /></td>
                    <td><div className="skeleton" style={{ width: 96 }} /></td>
                    <td><div className="skeleton" style={{ width: 56 }} /></td>
                    <td><div className="skeleton" style={{ width: 56 }} /></td>
                    <td><div className="skeleton" style={{ width: 96 }} /></td>
                    <td><div className="skeleton" style={{ width: 84 }} /></td>
                    <td><div className="skeleton" style={{ width: 100 }} /></td>
                  </tr>
                ))
              ) : (data?.recentMovements ?? []).length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 32 }} className="text-muted">
                    هنوز تراکنشی در انبارهای مجاز ثبت نشده است.
                  </td>
                </tr>
              ) : (
                data?.recentMovements.map((mov) => (
                  <tr key={mov.id}>
                    <td>
                      {mov.movementType === 'IN' ? (
                        <span className="badge badge-success">ورود به انبار</span>
                      ) : (
                        <span className="badge badge-warning">خروج از انبار</span>
                      )}
                    </td>
                    <td>
                      <span className="cell-primary">{mov.productName}</span>
                      <span className="cell-sub ltr mono-code">{mov.productSku}</span>
                    </td>
                    <td>{mov.warehouseName}</td>
                    <td>
                      <span
                        className={`qty-pill ${
                          mov.movementType === 'IN' ? 'qty-in' : 'qty-out'
                        }`}
                      >
                        {mov.movementType === 'IN' ? '+' : '−'}
                        {formatPersianNumber(mov.quantity)} {mov.unit}
                      </span>
                    </td>
                    <td className="tabular-nums">
                      <strong>
                        {formatPersianNumber(mov.balanceAfter)} {mov.unit}
                      </strong>
                    </td>
                    <td>
                      <span>{mov.reason}</span>
                      {mov.referenceNo && (
                        <span className="cell-sub ltr mono-code">{mov.referenceNo}</span>
                      )}
                    </td>
                    <td>{mov.createdByFullName}</td>
                    <td className="ltr" style={{ textAlign: 'right' }}>
                      {formatJalaliDate(mov.createdAt, { includeTime: true })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
};
