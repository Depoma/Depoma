import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { z } from 'zod';
import {
  type CategoryItem,
  createCategory,
  fetchCategories,
  updateCategory,
} from '../../api/catalog.api';
import { ApiError } from '../../api/client';
import { Dialog } from '../../components/ui/Dialog';
import { formatPersianNumber } from '../../lib/date';
import { useAuth } from '../auth/useAuth';

const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'نام دسته‌بندی باید حداقل ۲ کاراکتر باشد.')
    .max(100, 'نام دسته‌بندی نباید بیشتر از ۱۰۰ کاراکتر باشد.'),
  description: z.string().trim().optional(),
});

interface CategoriesTabProps {
  onNotify: (title: string, message: string, type?: 'success' | 'danger') => void;
}

export const CategoriesTab: React.FC<CategoriesTabProps> = ({ onNotify }) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingCategory) {
        return updateCategory(editingCategory.id, {
          name: name.trim(),
          description: description.trim() || undefined,
        });
      }
      return createCategory({
        name: name.trim(),
        description: description.trim() || undefined,
      });
    },
    retry: false,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setModalOpen(false);
      onNotify(
        editingCategory ? 'دسته‌بندی ویرایش شد' : 'دسته‌بندی ایجاد شد',
        'اطلاعات دسته‌بندی با موفقیت در سامانه ذخیره شد.',
        'success',
      );
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.errorCode === 'DUPLICATE_CATEGORY_NAME' || err.statusCode === 409) {
          setNameError('این نام دسته‌بندی قبلاً ثبت شده است (خطای ۴۰۹).');
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError('خطا در ذخیره دسته‌بندی رخ داد.');
      }
    },
  });

  const openCreate = () => {
    setEditingCategory(null);
    setName('');
    setDescription('');
    setNameError(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (category: CategoryItem) => {
    setEditingCategory(category);
    setName(category.name);
    setDescription(category.description ?? '');
    setNameError(null);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNameError(null);
    setFormError(null);

    const parsed = categorySchema.safeParse({ name, description });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setNameError(firstIssue?.message ?? 'نام دسته‌بندی معتبر نیست.');
      return;
    }

    saveMutation.mutate();
  };

  const categories = data?.items ?? [];

  return (
    <>
      {isAdmin && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 5v14M5 12h14" />
            </svg>
            افزودن دسته‌بندی
          </button>
        </div>
      )}

      {isError && (
        <div className="alert alert-danger" role="alert">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="m15 9-6 6M9 9l6 6" />
          </svg>
          <div className="alert-content">
            <div className="alert-title">خطا در دریافت دسته‌بندی‌ها</div>
            <div>{error instanceof Error ? error.message : 'لطفاً دوباره تلاش کنید.'}</div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => refetch()}>
            تلاش مجدد
          </button>
        </div>
      )}

      {!isError && !isLoading && categories.length === 0 ? (
        <div className="empty-state">
          <div className="state-icon-circle">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
            </svg>
          </div>
          <h3 className="t-card">هنوز دسته‌بندی‌ای ثبت نشده است</h3>
          <p className="t-body text-muted">برای دسته‌بندی کالاهای انبار، اولین دسته‌بندی را ایجاد کنید.</p>
          {isAdmin && (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              افزودن دسته‌بندی
            </button>
          )}
        </div>
      ) : (
        <section className="table-card">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>نام دسته‌بندی</th>
                  <th>توضیحات</th>
                  <th>تعداد کالا</th>
                  {isAdmin && <th>عملیات</th>}
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? Array.from({ length: 4 }).map((_, idx) => (
                      <tr key={idx}>
                        <td><div className="skeleton" style={{ width: '60%' }} /></td>
                        <td><div className="skeleton" style={{ width: '85%' }} /></td>
                        <td><div className="skeleton" style={{ width: 48 }} /></td>
                        {isAdmin && <td><div className="skeleton" style={{ width: 72 }} /></td>}
                      </tr>
                    ))
                  : categories.map((cat) => (
                      <tr key={cat.id}>
                        <td>
                          <span className="cell-primary">{cat.name}</span>
                        </td>
                        <td className="text-secondary">{cat.description || '—'}</td>
                        <td className="tabular-nums">
                          {formatPersianNumber(cat.productCount ?? 0)} کالا
                        </td>
                        {isAdmin && (
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => openEdit(cat)}
                            >
                              ویرایش
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <Dialog
        open={modalOpen}
        onClose={() => !saveMutation.isPending && setModalOpen(false)}
        title={editingCategory ? 'ویرایش دسته‌بندی' : 'افزودن دسته‌بندی جدید'}
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
              disabled={saveMutation.isPending}
            >
              انصراف
            </button>
            <button
              type="submit"
              form="categoryForm"
              className={`btn btn-primary ${saveMutation.isPending ? 'is-pending' : ''}`}
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending && <span className="spinner" />}
              {editingCategory ? 'ذخیره تغییرات' : 'ذخیره دسته‌بندی'}
            </button>
          </>
        }
      >
        <form id="categoryForm" className="form-stack" onSubmit={handleSubmit} noValidate>
          {formError && (
            <div className="alert alert-danger" role="alert">
              <div className="alert-content">{formError}</div>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="cfName">
              نام دسته‌بندی <span className="field-required">*</span>
            </label>
            <input
              id="cfName"
              type="text"
              className={`input ${nameError ? 'is-invalid' : ''}`}
              maxLength={100}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(null);
              }}
              placeholder="مثلاً: تجهیزات فیبر نوری"
              required
            />
            {nameError && (
              <div className="field-error">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <span>{nameError}</span>
              </div>
            )}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="cfDesc">
              توضیحات (اختیاری)
            </label>
            <textarea
              id="cfDesc"
              className="textarea"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="توضیح کوتاه درباره کالاهای این گروه..."
            />
          </div>
        </form>
      </Dialog>
    </>
  );
};
