import { useQuery } from '@tanstack/react-query';
import React, { useState } from 'react';
import { fetchProducts } from '../../api/catalog.api';
import {
  fetchInventoryMovements,
  type MovementType,
  type StockMovementItem,
} from '../../api/inventory.api';
import { fetchWarehouses } from '../../api/warehouses.api';
import { Dialog } from '../../components/ui/Dialog';
import { formatJalaliDate, formatPersianNumber } from '../../lib/date';

export const MovementsPage: React.FC = () => {
  const [warehouseId, setWarehouseId] = useState('');
  const [productId, setProductId] = useState('');
  const [movementType, setMovementType] = useState<MovementType | ''>('');
  const [page, setPage] = useState(1);
  const [selectedMovement, setSelectedMovement] = useState<StockMovementItem | null>(null);

  const warehousesQuery = useQuery({
    queryKey: ['warehouses', 'all'],
    queryFn: () => fetchWarehouses(),
  });

  const productsQuery = useQuery({
    queryKey: ['products', 'all-for-filter'],
    queryFn: () => fetchProducts({ page: 1, limit: 100 }),
  });

  const movementsQuery = useQuery({
    queryKey: ['inventory-movements', { warehouseId, productId, movementType, page }],
    queryFn: () =>
      fetchInventoryMovements({
        warehouseId: warehouseId || undefined,
        productId: productId || undefined,
        movementType: movementType || undefined,
        page,
        limit: 10,
      }),
  });

  const warehouses = warehousesQuery.data?.items ?? [];
  const products = productsQuery.data?.items ?? [];
  const items = movementsQuery.data?.items ?? [];
  const meta = movementsQuery.data?.meta;

  const hasFilters = Boolean(warehouseId || productId || movementType);

  const clearFilters = () => {
    setWarehouseId('');
    setProductId('');
    setMovementType('');
    setPage(1);
  };

  return (
    <>
      <section className="page-header">
        <div className="page-header-titles">
          <h1 className="t-display">تاریخچه گردش کالا (دفتر کل کاردکس)</h1>
          <p className="t-body text-secondary">
            گزارش ثبت‌شده و تغییرناپذیر تمام ورودها و خروج‌های انبار (فقط خواندنی)
          </p>
        </div>
      </section>

      <section className="filter-bar">
        <div className="field filter-item">
          <label className="field-label" htmlFor="movWarehouse">
            انبار
          </label>
          <select
            id="movWarehouse"
            className="select"
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه انبارهای مجاز</option>
            {warehouses.map((wh) => (
              <option key={wh.id} value={wh.id}>
                {wh.name} ({wh.code})
              </option>
            ))}
          </select>
        </div>

        <div className="field filter-item">
          <label className="field-label" htmlFor="movProduct">
            کالا
          </label>
          <select
            id="movProduct"
            className="select"
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">همه کالاها</option>
            {products.map((prod) => (
              <option key={prod.id} value={prod.id}>
                {prod.name} ({prod.sku})
              </option>
            ))}
          </select>
        </div>

        <div className="field filter-item" style={{ maxWidth: 200 }}>
          <label className="field-label" htmlFor="movType">
            نوع عملیات
          </label>
          <select
            id="movType"
            className="select"
            value={movementType}
            onChange={(e) => {
              setMovementType(e.target.value as MovementType | '');
              setPage(1);
            }}
          >
            <option value="">همه عملیات‌ها</option>
            <option value="IN">ورود به انبار (IN)</option>
            <option value="OUT">خروج از انبار (OUT)</option>
          </select>
        </div>

        {hasFilters && (
          <div className="filter-item-compact">
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              پاک کردن فیلترها
            </button>
          </div>
        )}
      </section>

      {movementsQuery.isError ? (
        <div className="alert alert-danger" role="alert">
          <div className="alert-content">
            <div className="alert-title">خطا در دریافت تاریخچه گردش کالا</div>
            <div>
              {movementsQuery.error instanceof Error
                ? movementsQuery.error.message
                : 'لطفاً دوباره تلاش کنید.'}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => movementsQuery.refetch()}
          >
            تلاش مجدد
          </button>
        </div>
      ) : !movementsQuery.isLoading && items.length === 0 ? (
        <div className="empty-state">
          <h3 className="t-card">
            {hasFilters ? 'نتیجه‌ای با فیلترهای انتخاب‌شده یافت نشد' : 'هنوز گردش انباری ثبت نشده است'}
          </h3>
          {hasFilters && (
            <button type="button" className="btn btn-secondary" onClick={clearFilters}>
              پاک کردن فیلترها
            </button>
          )}
        </div>
      ) : (
        <section className="table-card">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>شماره مرجع</th>
                  <th>تاریخ و ساعت ثبت</th>
                  <th>نوع عملیات</th>
                  <th>کالا و کد SKU</th>
                  <th>انبار</th>
                  <th>مقدار تغییر</th>
                  <th>مانده بعد از عملیات</th>
                  <th>علت عملیات</th>
                  <th>ثبت‌کننده</th>
                </tr>
              </thead>
              <tbody>
                {movementsQuery.isLoading
                  ? Array.from({ length: 5 }).map((_, idx) => (
                      <tr key={idx}>
                        <td><div className="skeleton" style={{ width: 84 }} /></td>
                        <td><div className="skeleton" style={{ width: 100 }} /></td>
                        <td><div className="skeleton" style={{ width: 80 }} /></td>
                        <td><div className="skeleton" style={{ width: '75%' }} /></td>
                        <td><div className="skeleton" style={{ width: 96 }} /></td>
                        <td><div className="skeleton" style={{ width: 56 }} /></td>
                        <td><div className="skeleton" style={{ width: 56 }} /></td>
                        <td><div className="skeleton" style={{ width: 96 }} /></td>
                        <td><div className="skeleton" style={{ width: 80 }} /></td>
                      </tr>
                    ))
                  : items.map((mov) => (
                      <tr
                        key={mov.id}
                        className="is-clickable"
                        onClick={() => setSelectedMovement(mov)}
                      >
                        <td className="ltr mono-code" style={{ textAlign: 'right' }}>
                          {mov.referenceNo || '—'}
                        </td>
                        <td className="ltr" style={{ textAlign: 'right' }}>
                          {formatJalaliDate(mov.createdAt, { includeTime: true })}
                        </td>
                        <td>
                          {mov.movementType === 'IN' ? (
                            <span className="badge badge-success">ورود به انبار</span>
                          ) : (
                            <span className="badge badge-warning">خروج از انبار</span>
                          )}
                        </td>
                        <td>
                          <span className="cell-primary">{mov.product.name}</span>
                          <span className="cell-sub ltr mono-code">{mov.product.sku}</span>
                        </td>
                        <td>{mov.warehouse.name}</td>
                        <td>
                          <span
                            className={`qty-pill ${
                              mov.movementType === 'IN' ? 'qty-in' : 'qty-out'
                            }`}
                          >
                            {mov.movementType === 'IN' ? '+' : '−'}
                            {formatPersianNumber(mov.quantity)} {mov.product.unit}
                          </span>
                        </td>
                        <td className="tabular-nums">
                          <strong>
                            {formatPersianNumber(mov.balanceAfter)} {mov.product.unit}
                          </strong>
                        </td>
                        <td>{mov.reason}</td>
                        <td>{mov.createdBy.fullName}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>

          {meta && (
            <div className="pagination">
              <span className="t-caption">
                مجموع {formatPersianNumber(meta.total)} تراکنش (صفحه {formatPersianNumber(meta.page)} از{' '}
                {formatPersianNumber(meta.totalPages)})
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="page-btn"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  قبلی
                </button>
                <button
                  type="button"
                  className="page-btn"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                >
                  بعدی
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <Dialog
        open={Boolean(selectedMovement)}
        onClose={() => setSelectedMovement(null)}
        title="جزئیات سند گردش کالا (فقط خواندنی)"
        size="md"
        badge={
          selectedMovement?.movementType === 'IN' ? (
            <span className="badge badge-success">ورود به انبار</span>
          ) : (
            <span className="badge badge-warning">خروج از انبار</span>
          )
        }
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setSelectedMovement(null)}
          >
            بستن
          </button>
        }
      >
        {selectedMovement && (
          <div className="detail-grid">
            <div className="detail-item detail-item--full">
              <span className="t-caption">کالا</span>
              <span className="t-emphasis">{selectedMovement.product.name}</span>
              <span className="t-caption ltr mono-code">{selectedMovement.product.sku}</span>
            </div>
            <div className="detail-item">
              <span className="t-caption">انبار</span>
              <span className="t-emphasis">{selectedMovement.warehouse.name}</span>
            </div>
            <div className="detail-item">
              <span className="t-caption">تاریخ و ساعت ثبت</span>
              <span className="t-emphasis ltr" style={{ textAlign: 'right' }}>
                {formatJalaliDate(selectedMovement.createdAt, { includeTime: true })}
              </span>
            </div>
            <div className="detail-item">
              <span className="t-caption">مقدار تغییر</span>
              <span className="t-emphasis">
                {selectedMovement.movementType === 'IN' ? '+' : '−'}
                {formatPersianNumber(selectedMovement.quantity)} {selectedMovement.product.unit}
              </span>
            </div>
            <div className="detail-item">
              <span className="t-caption">مانده پس از عملیات</span>
              <span className="t-emphasis">
                {formatPersianNumber(selectedMovement.balanceAfter)} {selectedMovement.product.unit}
              </span>
            </div>
            <div className="detail-item">
              <span className="t-caption">علت عملیات</span>
              <span className="t-emphasis">{selectedMovement.reason}</span>
            </div>
            <div className="detail-item">
              <span className="t-caption">شماره مرجع</span>
              <span className="t-emphasis ltr mono-code">
                {selectedMovement.referenceNo || '—'}
              </span>
            </div>
            <div className="detail-item">
              <span className="t-caption">کاربر ثبت‌کننده</span>
              <span className="t-emphasis">{selectedMovement.createdBy.fullName}</span>
            </div>
            <div className="detail-item detail-item--full">
              <span className="t-caption">توضیحات</span>
              <div className="note-box">
                {selectedMovement.description || 'توضیحات تکمیلی ثبت نشده است.'}
              </div>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
};
