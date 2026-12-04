import { useQuery } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { fetchProducts } from '../../api/catalog.api';
import { ApiError } from '../../api/client';
import {
  fetchInventoryBalances,
  type InventoryBalanceItem,
  type MovementType,
  type StockMovementResult,
} from '../../api/inventory.api';
import { fetchWarehouses } from '../../api/warehouses.api';
import { formatJalaliDate, formatPersianNumber } from '../../lib/date';
import { useAuth } from '../auth/useAuth';
import { StockMovementModal } from './StockMovementModal';

interface InventoryPageProps {
  initialLowStockOnly?: boolean;
  externalModalRequest?: { mode: MovementType; nonce: number } | null;
  onGoToMovements: () => void;
  onNotify: (title: string, message: string, type?: 'success' | 'danger') => void;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  initialLowStockOnly = false,
  externalModalRequest,
  onGoToMovements,
  onNotify,
}) => {
  const { user } = useAuth();
  const canMutate = user?.role === 'ADMIN' || user?.role === 'OPERATOR';

  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(initialLowStockOnly);

  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: MovementType;
    warehouseId?: string;
    productId?: string;
    nonce: number;
  }>(() =>
    externalModalRequest
      ? {
          open: true,
          mode: externalModalRequest.mode,
          nonce: externalModalRequest.nonce,
        }
      : { open: false, mode: 'IN', nonce: 0 },
  );

  const [successBanner, setSuccessBanner] = useState<{
    mode: MovementType;
    quantity: number;
    currentBalance: number;
    referenceNo: string | null;
    productName: string;
    warehouseName: string;
    unit: string;
    productId: string;
    warehouseId: string;
  } | null>(null);

  const warehousesQuery = useQuery({
    queryKey: ['warehouses', 'ACTIVE'],
    queryFn: () => fetchWarehouses('ACTIVE'),
  });

  const productsQuery = useQuery({
    queryKey: ['products', 'active-all'],
    queryFn: () => fetchProducts({ status: 'ACTIVE', page: 1, limit: 100 }),
  });

  const balancesQuery = useQuery({
    queryKey: ['inventory-balances', { selectedWarehouseId, lowStockOnly }],
    queryFn: () =>
      fetchInventoryBalances({
        warehouseId: selectedWarehouseId || undefined,
        lowStockOnly,
      }),
  });

  const warehouses = warehousesQuery.data?.items ?? [];
  const products = productsQuery.data?.items ?? [];
  const balances = useMemo(
    () => balancesQuery.data?.items ?? [],
    [balancesQuery.data?.items],
  );

  const filteredBalances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return balances;
    return balances.filter(
      (row) =>
        row.product.name.toLowerCase().includes(q) ||
        row.product.sku.toLowerCase().includes(q),
    );
  }, [balances, searchQuery]);

  const hasFilters = Boolean(selectedWarehouseId || searchQuery.trim() || lowStockOnly);

  const clearFilters = () => {
    setSelectedWarehouseId('');
    setSearchQuery('');
    setLowStockOnly(false);
  };

  const renderStockBadge = (row: InventoryBalanceItem) => {
    if (row.quantity === 0) {
      return <span className="badge badge-danger">ناموجود</span>;
    }
    if (row.isLowStock) {
      return <span className="badge badge-warning">کمبود موجودی</span>;
    }
    return <span className="badge badge-success">عادی</span>;
  };

  const handleMovementSuccess = (payload: {
    mode: MovementType;
    result: StockMovementResult;
    warehouseName: string;
    productName: string;
    unit: string;
  }) => {
    setModalState((prev) => ({ ...prev, open: false }));
    setSuccessBanner({
      mode: payload.mode,
      quantity: payload.result.movement.quantity,
      currentBalance: payload.result.currentBalance,
      referenceNo: payload.result.movement.referenceNo,
      productName: payload.productName,
      warehouseName: payload.warehouseName,
      unit: payload.unit,
      productId: payload.result.movement.productId,
      warehouseId: payload.result.movement.warehouseId,
    });
    onNotify(
      payload.mode === 'IN' ? 'رسید ورود ثبت شد' : 'حواله خروج ثبت شد',
      `موجودی جدید ${payload.productName}: ${formatPersianNumber(payload.result.currentBalance)} ${payload.unit}`,
      'success',
    );
  };

  const isForbiddenError =
    balancesQuery.error instanceof ApiError && balancesQuery.error.statusCode === 403;

  return (
    <>
      <section className="page-header">
        <div className="page-header-titles">
          <h1 className="t-display">موجودی و عملیات انبار</h1>
          <p className="t-body text-secondary">
            موجودی هر کالا به تفکیک انبار — مقادیر بر مبنای تراکنش‌های ثبت‌شده در دفتر کل
          </p>
        </div>

        {canMutate && (
          <div className="page-header-actions">
            <button
              type="button"
              className="btn btn-stock-in"
              onClick={() =>
                setModalState({
                  open: true,
                  mode: 'IN',
                  warehouseId: selectedWarehouseId || undefined,
                  nonce: Date.now(),
                })
              }
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
              ثبت ورود کالا
            </button>
            <button
              type="button"
              className="btn btn-stock-out"
              onClick={() =>
                setModalState({
                  open: true,
                  mode: 'OUT',
                  warehouseId: selectedWarehouseId || undefined,
                  nonce: Date.now(),
                })
              }
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14" />
              </svg>
              ثبت خروج کالا
            </button>
          </div>
        )}
      </section>

      {successBanner && (
        <div className="alert alert-success" role="status">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="m9 12 2 2 4-4" />
          </svg>
          <div className="alert-content">
            <div className="alert-title">
              {successBanner.mode === 'IN'
                ? 'رسید ورود با موفقیت ثبت شد'
                : 'حواله خروج کالا با موفقیت ثبت شد'}
              {successBanner.referenceNo && (
                <>
                  {' '}
                  (شماره مرجع: <span className="ltr mono-code">{successBanner.referenceNo}</span>)
                </>
              )}
            </div>
            <div>
              {successBanner.mode === 'IN' ? 'ورود' : 'خروج'}{' '}
              <strong>
                {successBanner.mode === 'IN' ? '+' : '−'}
                {formatPersianNumber(successBanner.quantity)} {successBanner.unit}
              </strong>{' '}
              برای <strong>{successBanner.productName}</strong> در «{successBanner.warehouseName}» ثبت
              شد. <strong>موجودی جدید: {formatPersianNumber(successBanner.currentBalance)} {successBanner.unit}</strong>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onGoToMovements}
          >
            مشاهده در تاریخچه گردش
          </button>
        </div>
      )}

      <section className="filter-bar" aria-label="فیلترهای موجودی">
        <div className="field filter-item">
          <label className="field-label" htmlFor="invWarehouseSelect">
            انبار
          </label>
          <select
            id="invWarehouseSelect"
            className="select"
            value={selectedWarehouseId}
            onChange={(e) => setSelectedWarehouseId(e.target.value)}
          >
            <option value="">
              {user?.role === 'OPERATOR' ? 'همه انبارهای مجاز من' : 'همه انبارها'}
            </option>
            {warehouses.map((wh) => (
              <option key={wh.id} value={wh.id}>
                {wh.name} ({wh.code})
              </option>
            ))}
          </select>
        </div>

        <div className="field filter-item">
          <label className="field-label" htmlFor="invSearchInput">
            جستجوی کالا یا کد SKU
          </label>
          <div className="input-wrap">
            <span className="input-start-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </span>
            <input
              id="invSearchInput"
              type="search"
              className="input input-with-start-icon"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="مثلاً: هواوی یا NET-HW-8245"
            />
          </div>
        </div>

        <div className="filter-item-compact">
          <label className="switch-label">
            <input
              type="checkbox"
              className="switch-input"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
            />
            فقط کالاهای کم‌موجودی
          </label>
        </div>

        {hasFilters && (
          <div className="filter-item-compact">
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              پاک کردن فیلترها
            </button>
          </div>
        )}
      </section>

      {isForbiddenError ? (
        <section className="forbidden-state">
          <div className="state-icon-circle state-icon-circle--danger">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M3 21h18M5 21V7l7-4 7 4v14" />
              <path d="m4 4 16 16" />
            </svg>
          </div>
          <h2 className="t-section">عدم مجوز دسترسی (۴۰۳)</h2>
          <p className="t-body text-secondary" style={{ maxWidth: 480 }}>
            {balancesQuery.error instanceof ApiError ? balancesQuery.error.message : ''}
          </p>
          <button type="button" className="btn btn-primary" onClick={clearFilters}>
            مشاهده انبارهای مجاز من
          </button>
        </section>
      ) : balancesQuery.isError ? (
        <div className="alert alert-danger" role="alert">
          <div className="alert-content">
            <div className="alert-title">خطا در دریافت موجودی انبار</div>
            <div>
              {balancesQuery.error instanceof Error
                ? balancesQuery.error.message
                : 'لطفاً دوباره تلاش کنید.'}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => balancesQuery.refetch()}
          >
            تلاش مجدد
          </button>
        </div>
      ) : !balancesQuery.isLoading && filteredBalances.length === 0 ? (
        <div className="empty-state">
          <div className="state-icon-circle">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
            </svg>
          </div>
          <h3 className="t-card">
            {hasFilters
              ? 'نتیجه‌ای با فیلترهای انتخاب‌شده یافت نشد'
              : user?.role === 'OPERATOR' && warehouses.length === 0
                ? 'برای این حساب انبار فعالی تخصیص داده نشده است'
                : 'هنوز موجودی‌ای در این انبار ثبت نشده است'}
          </h3>
          <p className="t-body text-muted">
            {hasFilters
              ? 'فیلترها را پاک کنید تا همه کالاهای مجاز نمایش داده شوند.'
              : canMutate && warehouses.length > 0
                ? 'با ثبت اولین رسید ورود کالا، موجودی این انبار ایجاد می‌شود.'
                : 'در صورت نیاز با مدیر سیستم تماس بگیرید.'}
          </p>
          {hasFilters ? (
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              پاک کردن فیلترها
            </button>
          ) : (
            canMutate &&
            warehouses.length > 0 && (
              <button
                type="button"
                className="btn btn-stock-in"
                onClick={() => setModalState({ open: true, mode: 'IN', nonce: Date.now() })}
              >
                ثبت ورود کالا
              </button>
            )
          )}
        </div>
      ) : (
        <section className="table-card">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>نام کالا و کد SKU</th>
                  <th>دسته‌بندی</th>
                  <th>انبار</th>
                  <th>موجودی فعلی</th>
                  <th>حداقل مجاز</th>
                  <th>وضعیت</th>
                  <th>آخرین بروزرسانی</th>
                  {canMutate && <th>عملیات</th>}
                </tr>
              </thead>
              <tbody>
                {balancesQuery.isLoading
                  ? Array.from({ length: 4 }).map((_, idx) => (
                      <tr key={idx}>
                        <td><div className="skeleton" style={{ width: '75%' }} /></td>
                        <td><div className="skeleton" style={{ width: '60%' }} /></td>
                        <td><div className="skeleton" style={{ width: 96 }} /></td>
                        <td><div className="skeleton" style={{ width: 56 }} /></td>
                        <td><div className="skeleton" style={{ width: 56 }} /></td>
                        <td><div className="skeleton" style={{ width: 72 }} /></td>
                        <td><div className="skeleton" style={{ width: 100 }} /></td>
                        {canMutate && <td><div className="skeleton" style={{ width: 112 }} /></td>}
                      </tr>
                    ))
                  : filteredBalances.map((row) => {
                      const isHighlighted =
                        successBanner?.productId === row.product.id &&
                        successBanner?.warehouseId === row.warehouse.id;
                      return (
                        <tr
                          key={row.balanceId}
                          className={isHighlighted ? 'is-highlighted' : undefined}
                        >
                          <td>
                            <span className="cell-primary">{row.product.name}</span>
                            <span className="cell-sub ltr mono-code">{row.product.sku}</span>
                          </td>
                          <td>{row.product.categoryName}</td>
                          <td>{row.warehouse.name}</td>
                          <td className="tabular-nums">
                            <strong>
                              {formatPersianNumber(row.quantity)} {row.product.unit}
                            </strong>
                          </td>
                          <td className="tabular-nums">
                            {formatPersianNumber(row.product.minimumStock)} {row.product.unit}
                          </td>
                          <td>{renderStockBadge(row)}</td>
                          <td className="ltr" style={{ textAlign: 'right' }}>
                            {formatJalaliDate(row.updatedAt, { includeTime: true })}
                          </td>
                          {canMutate && (
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-stock-in"
                                  onClick={() =>
                                    setModalState({
                                      open: true,
                                      mode: 'IN',
                                      warehouseId: row.warehouse.id,
                                      productId: row.product.id,
                                      nonce: Date.now(),
                                    })
                                  }
                                >
                                  ورود
                                </button>
                                <button
                                  type="button"
                                  className={`btn btn-sm ${
                                    row.quantity === 0 ? 'btn-secondary' : 'btn-stock-out'
                                  }`}
                                  disabled={row.quantity === 0}
                                  title={
                                    row.quantity === 0
                                      ? 'به دلیل صفر بودن موجودی، امکان خروج وجود ندارد'
                                      : undefined
                                  }
                                  onClick={() =>
                                    setModalState({
                                      open: true,
                                      mode: 'OUT',
                                      warehouseId: row.warehouse.id,
                                      productId: row.product.id,
                                      nonce: Date.now(),
                                    })
                                  }
                                >
                                  خروج
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {modalState.open && (
        <StockMovementModal
          key={modalState.nonce}
          open={modalState.open}
          mode={modalState.mode}
          onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
          warehouses={warehouses}
          products={products}
          balances={balances}
          initialWarehouseId={modalState.warehouseId}
          initialProductId={modalState.productId}
          onSuccess={handleMovementSuccess}
        />
      )}
    </>
  );
};
