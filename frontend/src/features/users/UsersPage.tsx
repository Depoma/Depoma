import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { z } from 'zod';
import type { UserRole, UserStatus } from '../../api/auth.api';
import { ApiError } from '../../api/client';
import { createUser, fetchUsers, updateUser, type UserAccountItem } from '../../api/users.api';
import { Dialog } from '../../components/ui/Dialog';
import { formatJalaliDate } from '../../lib/date';
import { useAuth } from '../auth/useAuth';

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'نام و نام خانوادگی الزامی است.').max(120),
  email: z.string().trim().email('نشانی ایمیل معتبر نیست.'),
  password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد.'),
  role: z.enum(['ADMIN', 'OPERATOR', 'MANAGER']),
});

const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'مدیر سیستم',
  OPERATOR: 'اپراتور انبار',
  MANAGER: 'مدیر عملیات',
};

interface UsersPageProps {
  onGoToDashboard: () => void;
  onNotify: (title: string, message: string, type?: 'success' | 'danger') => void;
}

export const UsersPage: React.FC<UsersPageProps> = ({ onGoToDashboard, onNotify }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccountItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('OPERATOR');
  const [status, setStatus] = useState<UserStatus>('ACTIVE');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formAlert, setFormAlert] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users', { roleFilter, statusFilter }],
    queryFn: () => fetchUsers({ role: roleFilter, status: statusFilter }),
    enabled: user?.role === 'ADMIN',
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingUser) {
        return updateUser(editingUser.id, {
          fullName: fullName.trim(),
          role,
          status,
        });
      }
      return createUser({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
      });
    },
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      setFormOpen(false);
      onNotify(
        editingUser ? 'کاربر ویرایش شد' : 'کاربر جدید ایجاد شد',
        'تغییرات حساب کاربری با موفقیت ثبت شد.',
        'success',
      );
    },
    onError: (err) => {
      setFormAlert(err instanceof ApiError ? err.message : 'خطا در ذخیره اطلاعات کاربر');
    },
  });

  if (user?.role !== 'ADMIN') {
    return (
      <section className="forbidden-state">
        <div className="state-icon-circle state-icon-circle--danger">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
            <circle cx="12" cy="12" r="10" />
            <path d="m4.93 4.93 14.14 14.14" />
          </svg>
        </div>
        <h1 className="t-display">عدم مجوز دسترسی (۴۰۳)</h1>
        <p className="t-body text-secondary">
          مدیریت کاربران فقط برای نقش مدیر سیستم (ADMIN) مجاز است.
        </p>
        <button type="button" className="btn btn-primary" onClick={onGoToDashboard}>
          بازگشت به داشبورد
        </button>
      </section>
    );
  }

  const openCreate = () => {
    setEditingUser(null);
    setFullName('');
    setEmail('');
    setPassword('');
    setRole('OPERATOR');
    setStatus('ACTIVE');
    setFieldErrors({});
    setFormAlert(null);
    setFormOpen(true);
  };

  const openEdit = (target: UserAccountItem) => {
    setEditingUser(target);
    setFullName(target.fullName);
    setEmail(target.email);
    setPassword('');
    setRole(target.role);
    setStatus(target.status);
    setFieldErrors({});
    setFormAlert(null);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormAlert(null);

    if (!editingUser) {
      const parsed = createUserSchema.safeParse({ fullName, email, password, role });
      if (!parsed.success) {
        const next: Record<string, string> = {};
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? 'form');
          if (!next[key]) next[key] = issue.message;
        }
        setFieldErrors(next);
        return;
      }
    } else if (fullName.trim().length < 2) {
      setFieldErrors({ fullName: 'نام و نام خانوادگی الزامی است.' });
      return;
    }

    saveMutation.mutate();
  };

  const users = usersQuery.data?.items ?? [];

  return (
    <>
      <section className="page-header">
        <div className="page-header-titles">
          <h1 className="t-display">مدیریت کاربران</h1>
          <p className="t-body text-secondary">ایجاد حساب کاربری و تعیین سطح دسترسی</p>
        </div>
        <div className="page-header-actions">
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            افزودن کاربر
          </button>
        </div>
      </section>

      <section className="filter-bar">
        <div className="field filter-item" style={{ maxWidth: 220 }}>
          <label className="field-label" htmlFor="usrRoleFilter">
            نقش کاربری
          </label>
          <select
            id="usrRoleFilter"
            className="select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRole | '')}
          >
            <option value="">همه نقش‌ها</option>
            <option value="ADMIN">مدیر سیستم (ADMIN)</option>
            <option value="OPERATOR">اپراتور انبار (OPERATOR)</option>
            <option value="MANAGER">مدیر عملیات (MANAGER)</option>
          </select>
        </div>

        <div className="field filter-item" style={{ maxWidth: 180 }}>
          <label className="field-label" htmlFor="usrStatusFilter">
            وضعیت
          </label>
          <select
            id="usrStatusFilter"
            className="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as UserStatus | '')}
          >
            <option value="">همه وضعیت‌ها</option>
            <option value="ACTIVE">فعال</option>
            <option value="INACTIVE">غیرفعال</option>
          </select>
        </div>
      </section>

      <section className="table-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>نام و نام خانوادگی</th>
                <th>ایمیل</th>
                <th>نقش</th>
                <th>وضعیت</th>
                <th>انبارهای تخصیص‌یافته</th>
                <th>تاریخ ایجاد</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {usersQuery.isLoading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={idx}>
                    <td><div className="skeleton" style={{ width: '70%' }} /></td>
                    <td><div className="skeleton" style={{ width: 130 }} /></td>
                    <td><div className="skeleton" style={{ width: 80 }} /></td>
                    <td><div className="skeleton" style={{ width: 64 }} /></td>
                    <td><div className="skeleton" style={{ width: 120 }} /></td>
                    <td><div className="skeleton" style={{ width: 84 }} /></td>
                    <td><div className="skeleton" style={{ width: 72 }} /></td>
                  </tr>
                ))
              ) : (
                users.map((item) => (
                  <tr key={item.id}>
                    <td><span className="cell-primary">{item.fullName}</span></td>
                    <td className="ltr" style={{ textAlign: 'right' }}>{item.email}</td>
                    <td><span className="badge badge-brand">{ROLE_LABELS[item.role]}</span></td>
                    <td>
                      {item.status === 'ACTIVE' ? (
                        <span className="badge badge-success">فعال</span>
                      ) : (
                        <span className="badge badge-neutral">غیرفعال</span>
                      )}
                    </td>
                    <td className="text-secondary">
                      {item.role === 'ADMIN'
                        ? 'دسترسی کامل به همه انبارها'
                        : item.role === 'MANAGER'
                          ? 'مشاهده سراسری (فقط خواندنی)'
                          : item.assignedWarehouses.map((w) => w.name).join('، ') ||
                            'بدون انبار تخصیص‌یافته'}
                    </td>
                    <td className="ltr" style={{ textAlign: 'right' }}>
                      {formatJalaliDate(item.createdAt)}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEdit(item)}
                      >
                        ویرایش
                      </button>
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
        onClose={() => !saveMutation.isPending && setFormOpen(false)}
        title={editingUser ? 'ویرایش حساب کاربری' : 'افزودن کاربر جدید'}
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormOpen(false)}
              disabled={saveMutation.isPending}
            >
              انصراف
            </button>
            <button
              type="submit"
              form="userForm"
              className={`btn btn-primary ${saveMutation.isPending ? 'is-pending' : ''}`}
              disabled={saveMutation.isPending}
            >
              {editingUser ? 'ذخیره تغییرات' : 'ایجاد کاربر'}
            </button>
          </>
        }
      >
        <form id="userForm" className="form-stack" onSubmit={handleSubmit} noValidate>
          {formAlert && (
            <div className="alert alert-danger" role="alert">
              <div className="alert-content">{formAlert}</div>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="ufName">
              نام و نام خانوادگی <span className="field-required">*</span>
            </label>
            <input
              id="ufName"
              type="text"
              className={`input ${fieldErrors.fullName ? 'is-invalid' : ''}`}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            {fieldErrors.fullName && (
              <div className="field-error"><span>{fieldErrors.fullName}</span></div>
            )}
          </div>

          {!editingUser && (
            <>
              <div className="field">
                <label className="field-label" htmlFor="ufEmail">
                  ایمیل <span className="field-required">*</span>
                </label>
                <input
                  id="ufEmail"
                  type="email"
                  dir="ltr"
                  className={`input ${fieldErrors.email ? 'is-invalid' : ''}`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                {fieldErrors.email && (
                  <div className="field-error"><span>{fieldErrors.email}</span></div>
                )}
              </div>

              <div className="field">
                <label className="field-label" htmlFor="ufPassword">
                  رمز عبور اولیه <span className="field-required">*</span>
                </label>
                <input
                  id="ufPassword"
                  type="password"
                  dir="ltr"
                  className={`input ${fieldErrors.password ? 'is-invalid' : ''}`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                {fieldErrors.password && (
                  <div className="field-error"><span>{fieldErrors.password}</span></div>
                )}
              </div>
            </>
          )}

          <div className="field">
            <label className="field-label" htmlFor="ufRole">
              نقش <span className="field-required">*</span>
            </label>
            <select
              id="ufRole"
              className="select"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
            >
              <option value="ADMIN">مدیر سیستم (ADMIN)</option>
              <option value="OPERATOR">اپراتور انبار (OPERATOR)</option>
              <option value="MANAGER">مدیر عملیات (MANAGER)</option>
            </select>
          </div>

          {editingUser && (
            <div className="field">
              <label className="field-label" htmlFor="ufStatus">
                وضعیت حساب
              </label>
              <select
                id="ufStatus"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as UserStatus)}
              >
                <option value="ACTIVE">فعال</option>
                <option value="INACTIVE">غیرفعال</option>
              </select>
            </div>
          )}
        </form>
      </Dialog>
    </>
  );
};
