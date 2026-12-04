import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import { fetchUsers } from '../../api/users.api';
import {
  assignWarehouseOperator,
  createWarehouse,
  fetchWarehouseDetail,
  fetchWarehouses,
  revokeWarehouseOperator,
  updateWarehouse,
  type WarehouseItem,
} from '../../api/warehouses.api';
import { Dialog } from '../../components/ui/Dialog';
import { formatJalaliDate, formatPersianNumber } from '../../lib/date';
import { useAuth } from '../auth/useAuth';

const warehouseSchema = z.object({
  name: z.string().trim().min(2, 'نام انبار باید حداقل ۲ کاراکتر باشد.').max(120),
  code: z
    .string()
    .trim()
    .min(2, 'کد انبار باید حداقل ۲ کاراکتر باشد.')
    .max(30)
    .regex(/^[A-Za-z0-9-]+$/, 'کد انبار فقط می‌تواند شامل حروف انگلیسی، اعداد و خط تیره باشد.'),
});

interface WarehousesPageProps {
  onNotify: (title: string, message: string, type?: 'success' | 'danger') => void;
}

export const WarehousesPage: React.FC<WarehousesPageProps> = ({ onNotify }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [formOpen, setFormOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<WarehouseItem | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formAlert, setFormAlert] = useState<string | null>(null);

  const [operatorsWhId, setOperatorsWhId] = useState<string | null>(null);
  const [selectedOperatorId, setSelectedOperatorId] = useState('');
  const [opError, setOpError] = useState<string | null>(null);

  const warehousesQuery = useQuery({
    queryKey: ['warehouses', 'list'],
    queryFn: () => fetchWarehouses(),
  });

  const detailQuery = useQuery({
    queryKey: ['warehouse-detail', operatorsWhId],
    queryFn: () => fetchWarehouseDetail(operatorsWhId!),
    enabled: Boolean(operatorsWhId),
  });

  const operatorsUsersQuery = useQuery({
    queryKey: ['users', 'OPERATOR'],
    queryFn: () => fetchUsers({ role: 'OPERATOR', status: 'ACTIVE' }),
    enabled: isAdmin && Boolean(operatorsWhId),
  });

  const saveWarehouseMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        address: address.trim() || undefined,
        description: description.trim() || undefined,
      };
      if (editingWh) {
        return updateWarehouse(editingWh.id, { ...payload, status });
      }
      return createWarehouse(payload);
    },
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      setFormOpen(false);
      onNotify(
        editingWh ? 'انبار ویرایش شد' : 'انبار جدید ثبت شد',
        'اطلاعات انبار با موفقیت ذخیره شد.',
        'success',
      );
    },
    onError: (err) => {
      setFormAlert(err instanceof ApiError ? err.message : 'خطا در ثبت اطلاعات انبار');
    },
  });

  const assignMutation = useMutation({
    mutationFn: (operatorId: string) => assignWarehouseOperator(operatorsWhId!, operatorId),
    retry: false,
    onSuccess: () => {
      setOpError(null);
      setSelectedOperatorId('');
      void queryClient.invalidateQueries({ queryKey: ['warehouse-detail', operatorsWhId] });
      void queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      onNotify('اپراتور تخصیص یافت', 'دسترسی اپراتور به انبار فعال شد.', 'success');
    },
    onError: (err) => {
      setOpError(err instanceof ApiError ? err.message : 'خطا در تخصیص اپراتور');
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (operatorId: string) => revokeWarehouseOperator(operatorsWhId!, operatorId),
    retry: false,
    onSuccess: () => {
      setOpError(null);
      void queryClient.invalidateQueries({ queryKey: ['warehouse-detail', operatorsWhId] });
      void queryClient.invalidateQueries({ queryKey: ['warehouses'] });
      onNotify('دسترسی لغو شد', 'دسترسی اپراتور به این انبار لغو گردید.', 'success');
    },
    onError: (err) => {
      setOpError(err instanceof ApiError ? err.message : 'خطا در لغو دسترسی');
    },
  });

  const openCreate = () => {
    setEditingWh(null);
    setName('');
    setCode('');
    setAddress('');
    setDescription('');
    setStatus('ACTIVE');
    setFieldErrors({});
    setFormAlert(null);
    setFormOpen(true);
  };

  const openEdit = (wh: WarehouseItem) => {
    setEditingWh(wh);
    setName(wh.name);
    setCode(wh.code);
    setAddress(wh.address ?? '');
    setDescription(wh.description ?? '');
    setStatus(wh.status);
    setFieldErrors({});
    setFormAlert(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormAlert(null);
    const parsed = warehouseSchema.safeParse({ name, code });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }
    saveWarehouseMutation.mutate();
  };

  const warehouses = warehousesQuery.data?.items ?? [];
  const detail = detailQuery.data;
  const eligibleOperators = (operatorsUsersQuery.data?.items ?? []).filter(
    (u) => !detail?.assignedOperators.some((assigned) => assigned.userId === u.id),
  );

  return (
    <>
      <section className="page-header">
        <div className="page-header-titles">
          <h1 className="t-display">انبارها و دسترسی اپراتورها</h1>
          <p className="t-body text-secondary">
            {isAdmin
              ? 'مدیریت انبارهای فیزیکی و تعیین اپراتورهای مجاز برای هر انبار'
              : 'فهرست انبارهای قابل مشاهده برای حساب کاربری شما'}
          </p>
        </div>

        {isAdmin && (
          <div className="page-header-actions">
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
              افزودن انبار
            </button>
          </div>
        )}
      </section>

      <section className="table-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>نام انبار و کد</th>
                <th>نشانی</th>
                <th>تعداد اپراتور</th>
                <th>وضعیت</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {warehousesQuery.isLoading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={idx}>
                    <td><div className="skeleton" style={{ width: '75%' }} /></td>
                    <td><div className="skeleton" style={{ width: '85%' }} /></td>
                    <td><div className="skeleton" style={{ width: 56 }} /></td>
                    <td><div className="skeleton" style={{ width: 64 }} /></td>
                    <td><div className="skeleton" style={{ width: 120 }} /></td>
                  </tr>
                ))
              ) : warehouses.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: 32 }} className="text-muted">
                    هیچ انباری برای نمایش وجود ندارد.
                  </td>
                </tr>
              ) : (
                warehouses.map((wh) => (
                  <tr key={wh.id}>
                    <td>
                      <span className="cell-primary">{wh.name}</span>
                      <span className="cell-sub ltr mono-code">{wh.code}</span>
                    </td>
                    <td className="text-secondary">{wh.address || '—'}</td>
                    <td className="tabular-nums">{formatPersianNumber(wh.operatorCount)} نفر</td>
                    <td>
                      {wh.status === 'ACTIVE' ? (
                        <span className="badge badge-success">فعال</span>
                      ) : (
                        <span className="badge badge-neutral">غیرفعال</span>
                      )}
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setOpError(null);
                            setOperatorsWhId(wh.id);
                          }}
                        >
                          {isAdmin ? 'اپراتورها و جزئیات' : 'مشاهده'}
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openEdit(wh)}
                          >
                            ویرایش
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog
        open={formOpen}
        onClose={() => !saveWarehouseMutation.isPending && setFormOpen(false)}
        title={editingWh ? 'ویرایش مشخصات انبار' : 'افزودن انبار جدید'}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormOpen(false)}
              disabled={saveWarehouseMutation.isPending}
            >
              انصراف
            </button>
            <button
              type="submit"
              form="warehouseForm"
              className={`btn btn-primary ${saveWarehouseMutation.isPending ? 'is-pending' : ''}`}
              disabled={saveWarehouseMutation.isPending}
            >
              {editingWh ? 'ذخیره تغییرات' : 'ذخیره انبار'}
            </button>
          </>
        }
      >
        <form id="warehouseForm" className="form-stack" onSubmit={handleSubmit} noValidate>
          {formAlert && (
            <div className="alert alert-danger" role="alert">
              <div className="alert-content">{formAlert}</div>
            </div>
          )}

          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="whName">
                نام انبار <span className="field-required">*</span>
              </label>
              <input
                id="whName"
                type="text"
                className={`input ${fieldErrors.name ? 'is-invalid' : ''}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              {fieldErrors.name && (
                <div className="field-error">
                  <span>{fieldErrors.name}</span>
                </div>
              )}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="whCode">
                کد انبار <span className="field-required">*</span>
              </label>
              <input
                id="whCode"
                type="text"
                dir="ltr"
                className={`input ${fieldErrors.code ? 'is-invalid' : ''}`}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="WH-THR-01"
                required
              />
              {fieldErrors.code && (
                <div className="field-error">
                  <span>{fieldErrors.code}</span>
                </div>
              )}
            </div>
          </div>

          {editingWh && (
            <div className="field">
              <label className="field-label" htmlFor="whStatus">
                وضعیت انبار
              </label>
              <select
                id="whStatus"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
              >
                <option value="ACTIVE">فعال</option>
                <option value="INACTIVE">غیرفعال</option>
              </select>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="whAddress">
              نشانی (اختیاری)
            </label>
            <input
              id="whAddress"
              type="text"
              className="input"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="whDesc">
              توضیحات (اختیاری)
            </label>
            <textarea
              id="whDesc"
              className="textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </form>
      </Dialog>

      <Dialog
        open={Boolean(operatorsWhId)}
        onClose={() => setOperatorsWhId(null)}
        title={detail ? `جزئیات و اپراتورهای ${detail.name}` : 'جزئیات انبار'}
        size="lg"
        footer={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setOperatorsWhId(null)}
          >
            بستن
          </button>
        }
      >
        {detailQuery.isLoading ? (
          <div className="skeleton" style={{ height: 120 }} />
        ) : detail ? (
          <div className="form-stack">
            <div className="detail-grid">
              <div className="detail-item">
                <span className="t-caption">کد انبار</span>
                <span className="t-emphasis ltr mono-code">{detail.code}</span>
              </div>
              <div className="detail-item">
                <span className="t-caption">وضعیت</span>
                <span>
                  {detail.status === 'ACTIVE' ? (
                    <span className="badge badge-success">فعال</span>
                  ) : (
                    <span className="badge badge-neutral">غیرفعال</span>
                  )}
                </span>
              </div>
              <div className="detail-item detail-item--full">
                <span className="t-caption">نشانی</span>
                <span className="t-body text-secondary">{detail.address || '—'}</span>
              </div>
            </div>

            {opError && (
              <div className="alert alert-danger" role="alert">
                <div className="alert-content">{opError}</div>
              </div>
            )}

            {isAdmin && (
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-end',
                  padding: 12,
                  background: 'var(--color-canvas)',
                  borderRadius: 10,
                  border: '1px solid var(--color-border)',
                }}
              >
                <div className="field" style={{ flex: 1 }}>
                  <label className="field-label" htmlFor="assignOpSelect">
                    تخصیص اپراتور جدید به این انبار
                  </label>
                  <select
                    id="assignOpSelect"
                    className="select"
                    value={selectedOperatorId}
                    onChange={(e) => setSelectedOperatorId(e.target.value)}
                  >
                    <option value="">انتخاب اپراتور انبار...</option>
                    {eligibleOperators.map((op) => (
                      <option key={op.id} value={op.id}>
                        {op.fullName} ({op.email})
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!selectedOperatorId || assignMutation.isPending}
                  onClick={() => selectedOperatorId && assignMutation.mutate(selectedOperatorId)}
                >
                  افزودن دسترسی اپراتور
                </button>
              </div>
            )}

            <section className="table-card">
              <div className="table-scroll">
                <table className="data-table" style={{ minWidth: 480 }}>
                  <thead>
                    <tr>
                      <th>نام اپراتور</th>
                      <th>ایمیل</th>
                      <th>تاریخ تخصیص</th>
                      {isAdmin && <th>عملیات</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {detail.assignedOperators.length === 0 ? (
                      <tr>
                        <td colSpan={isAdmin ? 4 : 3} style={{ textAlign: 'center', padding: 20 }}>
                          هیچ اپراتوری به این انبار تخصیص داده نشده است.
                        </td>
                      </tr>
                    ) : (
                      detail.assignedOperators.map((op) => (
                        <tr key={op.assignmentId}>
                          <td><span className="cell-primary">{op.fullName}</span></td>
                          <td className="ltr" style={{ textAlign: 'right' }}>{op.email}</td>
                          <td className="ltr" style={{ textAlign: 'right' }}>
                            {formatJalaliDate(op.assignedAt)}
                          </td>
                          {isAdmin && (
                            <td>
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm"
                                disabled={revokeMutation.isPending}
                                onClick={() => revokeMutation.mutate(op.userId)}
                              >
                                لغو دسترسی
                              </button>
                            </td>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : null}
      </Dialog>
    </>
  );
};
