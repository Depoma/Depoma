import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import React, { useEffect, useState } from 'react';
import { z } from 'zod';
import {
  createProduct,
  fetchCategories,
  fetchProducts,
  type ProductItem,
  type ProductStatus,
  updateProduct,
} from '../../api/catalog.api';
import { ApiError } from '../../api/client';
import { Dialog } from '../../components/ui/Dialog';
import { formatJalaliDate, formatPersianNumber } from '../../lib/date';
import { useAuth } from '../auth/useAuth';
import { CategoriesTab } from './CategoriesTab';

const productSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'نام کالا باید حداقل ۲ کاراکتر باشد.')
    .max(150, 'نام کالا نباید بیشتر از ۱۵۰ کاراکتر باشد.'),
  sku: z
    .string()
    .trim()
    .min(2, 'کد کالا باید حداقل ۲ کاراکتر باشد.')
    .max(64, 'کد کالا نباید بیشتر از ۶۴ کاراکتر باشد.')
    .regex(/^[A-Za-z0-9-]+$/, 'کد کالا فقط می‌تواند شامل حروف انگلیسی، اعداد و خط تیره (-) باشد.'),
  categoryId: z.string().min(1, 'انتخاب دسته‌بندی الزامی است.'),
  unit: z
    .string()
    .trim()
    .min(1, 'واحد شمارش الزامی است.')
    .max(30, 'واحد شمارش نباید بیشتر از ۳۰ کاراکتر باشد.'),
  minimumStock: z.coerce
    .number()
    .int('حداقل موجودی باید عدد صحیح باشد.')
    .min(0, 'حداقل موجودی نمی‌تواند منفی باشد.'),
  description: z.string().trim().optional(),
});

interface ProductsPageProps {
  onNavigateToInventory: () => void;
  onNotify: (title: string, message: string, type?: 'success' | 'danger') => void;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  onNavigateToInventory,
  onNotify,
}) => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'products' | 'categories'>('products');

  // Filter & pagination state
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatus | ''>('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Queries
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: fetchCategories,
  });

  const productsQuery = useQuery({
    queryKey: ['products', { categoryFilter, debouncedSearch, statusFilter, page }],
    queryFn: () =>
      fetchProducts({
        categoryId: categoryFilter || undefined,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        page,
        limit: 10,
      }),
  });

  // Dialog states
  const [detailProduct, setDetailProduct] = useState<ProductItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProductItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [unit, setUnit] = useState('عدد');
  const [minimumStock, setMinimumStock] = useState('0');
  const [status, setStatus] = useState<ProductStatus>('ACTIVE');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formAlert, setFormAlert] = useState<string | null>(null);

  const saveProductMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        categoryId,
        unit: unit.trim(),
        minimumStock: Number(minimumStock) || 0,
        description: description.trim() || undefined,
      };
      if (editingProduct) {
        return updateProduct(editingProduct.id, {
          ...payload,
          status,
        });
      }
      return createProduct(payload);
    },
    retry: false,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setFormOpen(false);
      onNotify(
        editingProduct ? 'مشخصات کالا ویرایش شد' : 'کالای جدید ثبت شد',
        'اطلاعات کالا با موفقیت در کاتالوگ ذخیره شد.',
        'success',
      );
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.errorCode === 'DUPLICATE_SKU' || err.statusCode === 409) {
          setFieldErrors((prev) => ({
            ...prev,
            sku: 'این کد کالا قبلاً ثبت شده است.',
          }));
          setFormAlert(
            'این کد کالا قبلاً ثبت شده است. لطفاً کد یکتای دیگری وارد کنید (409 DUPLICATE_SKU).',
          );
          return;
        }
        setFormAlert(err.message);
      } else {
        setFormAlert('خطا در ذخیره‌سازی اطلاعات کالا رخ داد.');
      }
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (productId: string) =>
      updateProduct(productId, { status: 'ARCHIVED' }),
    retry: false,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setArchiveTarget(null);
      onNotify('کالا بایگانی شد', 'وضعیت کالا به بایگانی‌شده تغییر یافت.', 'success');
    },
    onError: (err) => {
      setArchiveTarget(null);
      onNotify(
        'خطا در بایگانی کالا',
        err instanceof Error ? err.message : 'عملیات انجام نشد.',
        'danger',
      );
    },
  });

  const categories = categoriesQuery.data?.items ?? [];
  const products = productsQuery.data?.items ?? [];
  const meta = productsQuery.data?.meta;

  const hasFilters = Boolean(searchInput.trim() || categoryFilter || statusFilter);

  const openCreateForm = () => {
    setEditingProduct(null);
    setName('');
    setSku('');
    setCategoryId(categories[0]?.id ?? '');
    setUnit('عدد');
    setMinimumStock('0');
    setStatus('ACTIVE');
    setDescription('');
    setFieldErrors({});
    setFormAlert(null);
    setFormOpen(true);
  };

  const openEditForm = (product: ProductItem) => {
    setEditingProduct(product);
    setName(product.name);
    setSku(product.sku);
    setCategoryId(product.categoryId);
    setUnit(product.unit);
    setMinimumStock(String(product.minimumStock));
    setStatus(product.status);
    setDescription(product.description ?? '');
    setFieldErrors({});
    setFormAlert(null);
    setFormOpen(true);
  };

  const handleProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setFormAlert(null);

    const parsed = productSchema.safeParse({
      name,
      sku,
      categoryId,
      unit,
      minimumStock,
      description,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    saveProductMutation.mutate();
  };

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setCategoryFilter('');
    setStatusFilter('');
    setPage(1);
  };

  const startItem = meta && meta.total > 0 ? (meta.page - 1) * meta.limit + 1 : 0;
  const endItem = meta ? Math.min(meta.page * meta.limit, meta.total) : 0;

  return (
    <>
      <section className="page-header">
        <div className="page-header-titles">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="t-display">کالاها و دسته‌بندی‌ها</h1>
            {meta && (
              <span className="badge badge-neutral">
                {formatPersianNumber(meta.total)} کالا
              </span>
            )}
          </div>
          <p className="t-body text-secondary">
            تعریف مشخصات پایه کالاها، واحد شمارش و آستانه حداقل موجودی
          </p>
        </div>

        {activeTab === 'products' && isAdmin && (
          <div className="page-header-actions">
            <button type="button" className="btn btn-primary" onClick={openCreateForm}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 5v14M5 12h14" />
              </svg>
              افزودن کالا
            </button>
          </div>
        )}
      </section>

      <nav className="tabs" aria-label="بخش‌های کاتالوگ">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'products' ? 'is-active' : ''}`}
          aria-current={activeTab === 'products' ? 'page' : undefined}
          onClick={() => setActiveTab('products')}
        >
          کالاها
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'categories' ? 'is-active' : ''}`}
          aria-current={activeTab === 'categories' ? 'page' : undefined}
          onClick={() => setActiveTab('categories')}
        >
          دسته‌بندی‌ها
        </button>
      </nav>

      {activeTab === 'categories' ? (
        <CategoriesTab onNotify={onNotify} />
      ) : (
        <>
          <section className="filter-bar">
            <div className="field filter-item">
              <label className="field-label" htmlFor="prodSearch">
                جستجو در نام کالا یا کد SKU
              </label>
              <input
                id="prodSearch"
                type="search"
                className="input"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="مثال: مودم یا NET-HW-8245"
              />
            </div>

            <div className="field filter-item" style={{ maxWidth: 220 }}>
              <label className="field-label" htmlFor="prodCategoryFilter">
                دسته‌بندی
              </label>
              <select
                id="prodCategoryFilter"
                className="select"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">همه دسته‌بندی‌ها</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field filter-item" style={{ maxWidth: 180 }}>
              <label className="field-label" htmlFor="prodStatusFilter">
                وضعیت
              </label>
              <select
                id="prodStatusFilter"
                className="select"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as ProductStatus | '');
                  setPage(1);
                }}
              >
                <option value="">همه وضعیت‌ها</option>
                <option value="ACTIVE">فعال</option>
                <option value="ARCHIVED">بایگانی‌شده</option>
              </select>
            </div>

            {hasFilters && (
              <div className="filter-item-compact">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={clearFilters}
                >
                  پاک کردن فیلترها
                </button>
              </div>
            )}
          </section>

          {productsQuery.isError ? (
            <div className="alert alert-danger" role="alert">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="m15 9-6 6M9 9l6 6" />
              </svg>
              <div className="alert-content">
                <div className="alert-title">خطا در دریافت لیست کالاها از سرور</div>
                <div>
                  {productsQuery.error instanceof Error
                    ? productsQuery.error.message
                    : 'لطفاً اتصال به سرور بک‌اند را بررسی کنید.'}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => productsQuery.refetch()}
              >
                تلاش مجدد
              </button>
            </div>
          ) : !productsQuery.isLoading && products.length === 0 ? (
            <div className="empty-state">
              <div className="state-icon-circle">
                <svg
                  width="26"
                  height="26"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                </svg>
              </div>
              <h3 className="t-card">
                {hasFilters
                  ? 'نتیجه‌ای با فیلترهای انتخاب‌شده یافت نشد'
                  : 'هنوز کالایی ثبت نشده است'}
              </h3>
              <p className="t-body text-muted">
                {hasFilters
                  ? 'فیلترها یا عبارت جستجو را تغییر دهید.'
                  : 'برای شروع مدیریت موجودی، اولین کالای خود را در کاتالوگ تعریف کنید.'}
              </p>
              {hasFilters ? (
                <button type="button" className="btn btn-secondary" onClick={clearFilters}>
                  پاک کردن فیلترها
                </button>
              ) : (
                isAdmin && (
                  <button type="button" className="btn btn-primary" onClick={openCreateForm}>
                    افزودن کالا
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
                      <th>واحد</th>
                      <th>حداقل موجودی</th>
                      <th>وضعیت</th>
                      <th>تاریخ ثبت</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {productsQuery.isLoading
                      ? Array.from({ length: 5 }).map((_, idx) => (
                          <tr key={idx}>
                            <td><div className="skeleton" style={{ width: '75%' }} /></td>
                            <td><div className="skeleton" style={{ width: '60%' }} /></td>
                            <td><div className="skeleton" style={{ width: 42 }} /></td>
                            <td><div className="skeleton" style={{ width: 56 }} /></td>
                            <td><div className="skeleton" style={{ width: 64 }} /></td>
                            <td><div className="skeleton" style={{ width: 84 }} /></td>
                            <td><div className="skeleton" style={{ width: 120 }} /></td>
                          </tr>
                        ))
                      : products.map((product) => (
                          <tr key={product.id}>
                            <td>
                              <span className="cell-primary">{product.name}</span>
                              <span className="cell-sub ltr mono-code">{product.sku}</span>
                            </td>
                            <td>{product.categoryName}</td>
                            <td>{product.unit}</td>
                            <td className="tabular-nums">
                              {formatPersianNumber(product.minimumStock)} {product.unit}
                            </td>
                            <td>
                              {product.status === 'ACTIVE' ? (
                                <span className="badge badge-success">فعال</span>
                              ) : (
                                <span className="badge badge-neutral">بایگانی‌شده</span>
                              )}
                            </td>
                            <td className="ltr" style={{ textAlign: 'right' }}>
                              {formatJalaliDate(product.createdAt)}
                            </td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => setDetailProduct(product)}
                                >
                                  مشاهده
                                </button>
                                {isAdmin && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => openEditForm(product)}
                                    >
                                      ویرایش
                                    </button>
                                    {product.status === 'ACTIVE' && (
                                      <button
                                        type="button"
                                        className="btn btn-danger-outline btn-sm"
                                        onClick={() => setArchiveTarget(product)}
                                      >
                                        بایگانی
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>

              {meta && (
                <div className="pagination">
                  <span className="t-caption">
                    نمایش {formatPersianNumber(startItem)} تا {formatPersianNumber(endItem)} از{' '}
                    {formatPersianNumber(meta.total)} کالا (صفحه {formatPersianNumber(meta.page)} از{' '}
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
                    {Array.from({ length: meta.totalPages }, (_, i) => i + 1)
                      .slice(0, 5)
                      .map((pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          className={`page-btn ${pageNum === meta.page ? 'is-active' : ''}`}
                          onClick={() => setPage(pageNum)}
                        >
                          {formatPersianNumber(pageNum)}
                        </button>
                      ))}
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
        </>
      )}

      {/* Read-Only Product Detail Dialog */}
      <Dialog
        open={Boolean(detailProduct)}
        onClose={() => setDetailProduct(null)}
        title="مشخصات کالا"
        size="md"
        badge={
          detailProduct?.status === 'ACTIVE' ? (
            <span className="badge badge-success">فعال</span>
          ) : (
            <span className="badge badge-neutral">بایگانی‌شده</span>
          )
        }
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDetailProduct(null)}
            >
              بستن
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setDetailProduct(null);
                onNavigateToInventory();
              }}
            >
              مشاهده موجودی در انبارها
            </button>
          </>
        }
      >
        {detailProduct && (
          <>
            <div className="detail-grid">
              <div className="detail-item detail-item--full">
                <span className="t-caption">نام کالا</span>
                <span className="t-emphasis">{detailProduct.name}</span>
              </div>
              <div className="detail-item">
                <span className="t-caption">کد کالا (SKU)</span>
                <span className="t-emphasis ltr mono-code">{detailProduct.sku}</span>
              </div>
              <div className="detail-item">
                <span className="t-caption">دسته‌بندی</span>
                <span className="t-emphasis">{detailProduct.categoryName}</span>
              </div>
              <div className="detail-item">
                <span className="t-caption">واحد شمارش</span>
                <span className="t-emphasis">{detailProduct.unit}</span>
              </div>
              <div className="detail-item">
                <span className="t-caption">آستانه حداقل موجودی</span>
                <span className="t-emphasis">
                  {formatPersianNumber(detailProduct.minimumStock)} {detailProduct.unit}
                </span>
              </div>
              <div className="detail-item detail-item--full">
                <span className="t-caption">توضیحات</span>
                <span className="t-body text-secondary">
                  {detailProduct.description || 'توضیحی ثبت نشده است.'}
                </span>
              </div>
            </div>

            <div className="alert alert-info">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-4M12 8h.01" />
              </svg>
              <div className="alert-content">
                موجودی تفکیکی این کالا در انبارها از بخش موجودی و عملیات انبار قابل مشاهده است.
              </div>
            </div>
          </>
        )}
      </Dialog>

      {/* Create / Edit Product Form Dialog */}
      <Dialog
        open={formOpen}
        onClose={() => !saveProductMutation.isPending && setFormOpen(false)}
        title={editingProduct ? 'ویرایش مشخصات کالا' : 'افزودن کالای جدید'}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setFormOpen(false)}
              disabled={saveProductMutation.isPending}
            >
              انصراف
            </button>
            <button
              type="submit"
              form="productForm"
              className={`btn btn-primary ${saveProductMutation.isPending ? 'is-pending' : ''}`}
              disabled={saveProductMutation.isPending}
            >
              {saveProductMutation.isPending && <span className="spinner" />}
              {editingProduct ? 'ذخیره تغییرات' : 'ذخیره کالا'}
            </button>
          </>
        }
      >
        <form id="productForm" className="form-stack" onSubmit={handleProductSubmit} noValidate>
          {formAlert && (
            <div className="alert alert-danger" role="alert">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="m15 9-6 6M9 9l6 6" />
              </svg>
              <div className="alert-content">
                <div className="alert-title">خطای ثبت کالا</div>
                <div>{formAlert}</div>
              </div>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="pfName">
              نام کالا <span className="field-required">*</span>
            </label>
            <input
              id="pfName"
              type="text"
              className={`input ${fieldErrors.name ? 'is-invalid' : ''}`}
              maxLength={150}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً: مودم روتر فیبر نوری هواوی HG8245H"
              required
            />
            {fieldErrors.name && (
              <div className="field-error">
                <span>{fieldErrors.name}</span>
              </div>
            )}
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="pfSku">
                کد کالا (SKU) <span className="field-required">*</span>
              </label>
              <input
                id="pfSku"
                type="text"
                dir="ltr"
                className={`input ${fieldErrors.sku ? 'is-invalid' : ''}`}
                maxLength={64}
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="NET-HW-8245"
                required
              />
              {fieldErrors.sku && (
                <div className="field-error">
                  <span>{fieldErrors.sku}</span>
                </div>
              )}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="pfCategory">
                دسته‌بندی <span className="field-required">*</span>
              </label>
              <select
                id="pfCategory"
                className={`select ${fieldErrors.categoryId ? 'is-invalid' : ''}`}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                <option value="">انتخاب دسته‌بندی...</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {fieldErrors.categoryId && (
                <div className="field-error">
                  <span>{fieldErrors.categoryId}</span>
                </div>
              )}
            </div>
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="pfUnit">
                واحد شمارش <span className="field-required">*</span>
              </label>
              <input
                id="pfUnit"
                type="text"
                className={`input ${fieldErrors.unit ? 'is-invalid' : ''}`}
                maxLength={30}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="عدد / حلقه / بسته"
                required
              />
              {fieldErrors.unit && (
                <div className="field-error">
                  <span>{fieldErrors.unit}</span>
                </div>
              )}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="pfMin">
                آستانه حداقل موجودی
              </label>
              <input
                id="pfMin"
                type="number"
                min={0}
                step={1}
                className={`input ${fieldErrors.minimumStock ? 'is-invalid' : ''}`}
                value={minimumStock}
                onChange={(e) => setMinimumStock(e.target.value)}
              />
              {fieldErrors.minimumStock && (
                <div className="field-error">
                  <span>{fieldErrors.minimumStock}</span>
                </div>
              )}
            </div>
          </div>

          {editingProduct && (
            <div className="field">
              <label className="field-label" htmlFor="pfStatus">
                وضعیت کالا
              </label>
              <select
                id="pfStatus"
                className="select"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProductStatus)}
              >
                <option value="ACTIVE">فعال</option>
                <option value="ARCHIVED">بایگانی‌شده</option>
              </select>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="pfDesc">
              توضیحات (اختیاری)
            </label>
            <textarea
              id="pfDesc"
              className="textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مشخصات فنی کالا..."
            />
          </div>
        </form>
      </Dialog>

      {/* Archive Confirmation Dialog */}
      <Dialog
        open={Boolean(archiveTarget)}
        onClose={() => !archiveMutation.isPending && setArchiveTarget(null)}
        title="بایگانی کالا"
        size="sm"
        tone="danger"
        footer={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setArchiveTarget(null)}
              disabled={archiveMutation.isPending}
            >
              انصراف
            </button>
            <button
              type="button"
              className={`btn btn-danger ${archiveMutation.isPending ? 'is-pending' : ''}`}
              disabled={archiveMutation.isPending}
              onClick={() => archiveTarget && archiveMutation.mutate(archiveTarget.id)}
            >
              {archiveMutation.isPending && <span className="spinner" />}
              تأیید بایگانی
            </button>
          </>
        }
      >
        {archiveTarget && (
          <>
            <p className="t-body">
              آیا از بایگانی کردن کالای <strong>{archiveTarget.name}</strong> مطمئن هستید؟
            </p>
            <div className="alert alert-warning">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <path d="M12 9v4M12 17h.01" />
              </svg>
              <div className="alert-content">
                سوابق تاریخی و گردش‌های گذشته حفظ می‌شوند، اما پس از بایگانی امکان ثبت ورود یا خروج
                جدید برای این کالا وجود نخواهد داشت.
              </div>
            </div>
          </>
        )}
      </Dialog>
    </>
  );
};
