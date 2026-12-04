import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useMemo, useState } from 'react';
import { z } from 'zod';
import type { ProductItem } from '../../api/catalog.api';
import { ApiError } from '../../api/client';
import {
  type InventoryBalanceItem,
  type MovementType,
  recordStockIssue,
  recordStockReceipt,
  type StockMovementResult,
} from '../../api/inventory.api';
import type { WarehouseItem } from '../../api/warehouses.api';
import { Dialog } from '../../components/ui/Dialog';
import { formatPersianNumber } from '../../lib/date';

const STOCK_IN_REASONS = [
  'خرید از تأمین‌کننده',
  'برگشت از مشتری',
  'دریافت از انبار دیگر',
  'موجودی اولیه',
  'اضافه انبارگردانی',
  'سایر',
];

const STOCK_OUT_REASONS = [
  'حواله فروش به مشتری',
  'مصرف داخلی / پروژه',
  'ارسال جهت گارانتی',
  'ارسال به انبار دیگر',
  'ضایعات / خرابی کالا',
  'کسری انبارگردانی',
  'سایر',
];

const movementSchema = z.object({
  warehouseId: z.string().min(1, 'انتخاب انبار الزامی است.'),
  productId: z.string().min(1, 'انتخاب کالا الزامی است.'),
  quantity: z.coerce
    .number()
    .int('تعداد باید یک عدد صحیح باشد.')
    .min(1, 'تعداد باید یک عدد صحیح بزرگ‌تر از صفر باشد.'),
  reason: z.string().trim().min(2, 'انتخاب یا وارد کردن علت عملیات الزامی است.'),
});

interface StockMovementModalProps {
  open: boolean;
  mode: MovementType;
  onClose: () => void;
  warehouses: WarehouseItem[];
  products: ProductItem[];
  balances: InventoryBalanceItem[];
  initialWarehouseId?: string;
  initialProductId?: string;
  onSuccess: (payload: {
    mode: MovementType;
    result: StockMovementResult;
    warehouseName: string;
    productName: string;
    unit: string;
  }) => void;
}

export const StockMovementModal: React.FC<StockMovementModalProps> = ({
  open,
  mode,
  onClose,
  warehouses,
  products,
  balances,
  initialWarehouseId,
  initialProductId,
  onSuccess,
}) => {
  const queryClient = useQueryClient();
  const isOut = mode === 'OUT';
  const activeWarehouses = useMemo(
    () => warehouses.filter((w) => w.status === 'ACTIVE'),
    [warehouses],
  );
  const activeProducts = useMemo(
    () => products.filter((p) => p.status === 'ACTIVE'),
    [products],
  );
  const reasons = isOut ? STOCK_OUT_REASONS : STOCK_IN_REASONS;

  const [warehouseId, setWarehouseId] = useState(
    () => initialWarehouseId || activeWarehouses[0]?.id || '',
  );
  const [productId, setProductId] = useState(
    () => initialProductId || activeProducts[0]?.id || '',
  );
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState(() => reasons[0] ?? '');
  const [customReason, setCustomReason] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [description, setDescription] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverBanner, setServerBanner] = useState<{
    code: string;
    title: string;
    message: string;
  } | null>(null);

  const selectedWarehouse = activeWarehouses.find((w) => w.id === warehouseId);
  const selectedProduct = activeProducts.find((p) => p.id === productId);
  const currentBalanceRecord = balances.find(
    (b) => b.warehouse.id === warehouseId && b.product.id === productId,
  );
  const currentQty = currentBalanceRecord?.quantity ?? 0;
  const unit = selectedProduct?.unit ?? currentBalanceRecord?.product.unit ?? 'عدد';
  const parsedQty = Number.parseInt(quantity, 10);
  const hasValidIntQty = Number.isInteger(parsedQty) && parsedQty >= 1;

  const mutation = useMutation({
    mutationFn: async (resolvedReason: string) => {
      const payload = {
        warehouseId,
        productId,
        quantity: parsedQty,
        reason: resolvedReason,
        referenceNo: referenceNo.trim() || undefined,
        description: description.trim() || undefined,
      };
      return isOut ? recordStockIssue(payload) : recordStockReceipt(payload);
    },
    retry: false,
    onSuccess: (result) => {
      void queryClient.invalidateQueries({ queryKey: ['inventory-balances'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-movements'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
      onSuccess({
        mode,
        result,
        warehouseName: selectedWarehouse?.name ?? '',
        productName: selectedProduct?.name ?? '',
        unit,
      });
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.errorCode === 'INSUFFICIENT_STOCK') {
          const available =
            typeof err.details?.availableQuantity === 'number'
              ? err.details.availableQuantity
              : currentQty;
          setServerBanner({
            code: 'HTTP 422 · INSUFFICIENT_STOCK',
            title: 'امکان ثبت حواله خروج وجود ندارد',
            message: err.message,
          });
          setFieldErrors((prev) => ({
            ...prev,
            quantity: `موجودی قابل دسترس ${formatPersianNumber(available)} ${unit} است.`,
          }));
          return;
        }

        setServerBanner({
          code: `HTTP ${err.statusCode || 500} · ${err.errorCode}`,
          title: isOut ? 'خطا در ثبت حواله خروج کالا' : 'خطا در ثبت رسید ورود کالا',
          message: err.message,
        });
      } else {
        setServerBanner({
          code: 'NETWORK_ERROR',
          title: 'خطای غیرمنتظره',
          message: 'ثبت تراکنش انجام نشد. لطفاً دوباره تلاش کنید.',
        });
      }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setServerBanner(null);

    const resolvedReason = reason === 'سایر' ? customReason.trim() : reason;
    const parsed = movementSchema.safeParse({
      warehouseId,
      productId,
      quantity,
      reason: resolvedReason,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    mutation.mutate(resolvedReason);
  };

  return (
    <Dialog
      open={open}
      onClose={() => !mutation.isPending && onClose()}
      title={isOut ? 'ثبت حواله خروج کالا از انبار' : 'ثبت ورود کالا به انبار'}
      size="md"
      tone={isOut ? 'stock-out' : 'stock-in'}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={mutation.isPending}
          >
            انصراف
          </button>
          <button
            type="submit"
            form="stockMovementForm"
            disabled={mutation.isPending || activeWarehouses.length === 0 || activeProducts.length === 0}
            className={`btn ${isOut ? 'btn-stock-out' : 'btn-stock-in'} ${
              mutation.isPending ? 'is-pending' : ''
            }`}
          >
            {mutation.isPending && <span className="spinner" />}
            {isOut ? 'ثبت نهایی خروج کالا' : 'ثبت نهایی ورود کالا'}
          </button>
        </>
      }
    >
      <form id="stockMovementForm" className="form-stack" onSubmit={handleSubmit} noValidate>
        {serverBanner && (
          <div className="alert alert-danger" role="alert">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 8v4M12 16h.01" />
            </svg>
            <div className="alert-content">
              <div className="alert-title">{serverBanner.title}</div>
              <div>{serverBanner.message}</div>
              <div className="t-caption ltr" style={{ color: '#991B1B', marginTop: 2 }}>
                {serverBanner.code}
              </div>
            </div>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="mvWarehouse">
            انبار <span className="field-required">*</span>
          </label>
          <select
            id="mvWarehouse"
            className={`select ${fieldErrors.warehouseId ? 'is-invalid' : ''}`}
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              setServerBanner(null);
            }}
            required
          >
            <option value="">انتخاب انبار...</option>
            {activeWarehouses.map((wh) => (
              <option key={wh.id} value={wh.id}>
                {wh.name} ({wh.code})
              </option>
            ))}
          </select>
          {fieldErrors.warehouseId && (
            <div className="field-error">
              <span>{fieldErrors.warehouseId}</span>
            </div>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="mvProduct">
            کالا <span className="field-required">*</span>
          </label>
          <select
            id="mvProduct"
            className={`select ${fieldErrors.productId ? 'is-invalid' : ''}`}
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              setServerBanner(null);
            }}
            required
          >
            <option value="">انتخاب کالا...</option>
            {activeProducts.map((prod) => (
              <option key={prod.id} value={prod.id}>
                {prod.name} ({prod.sku})
              </option>
            ))}
          </select>
          {fieldErrors.productId && (
            <div className="field-error">
              <span>{fieldErrors.productId}</span>
            </div>
          )}
        </div>

        {selectedWarehouse && selectedProduct && (
          <div className={`alert ${isOut ? 'alert-warning' : 'alert-info'}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              {isOut ? (
                <>
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <path d="M12 9v4M12 17h.01" />
                </>
              ) : (
                <>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 16v-4M12 8h.01" />
                </>
              )}
            </svg>
            <div className="alert-content">
              <div>
                موجودی قابل دسترس در {selectedWarehouse.name}:{' '}
                <strong>
                  {formatPersianNumber(currentQty)} {unit}
                </strong>{' '}
                (حداقل مجاز: {formatPersianNumber(selectedProduct.minimumStock)} {unit})
              </div>
              <div className="t-caption" style={{ color: isOut ? '#78350F' : '#1E40AF' }}>
                {!hasValidIntQty ? (
                  'تعداد مورد نظر را به صورت عدد صحیح مثبت وارد کنید.'
                ) : isOut ? (
                  parsedQty > currentQty ? (
                    <strong className="text-danger">
                      مقدار درخواستی ({formatPersianNumber(parsedQty)} {unit}) از موجودی قابل
                      دسترس بیشتر است.
                    </strong>
                  ) : (
                    <>
                      پس از ثبت خروج {formatPersianNumber(parsedQty)} {unit}، موجودی به{' '}
                      <strong>
                        {formatPersianNumber(currentQty - parsedQty)} {unit}
                      </strong>{' '}
                      می‌رسد.
                    </>
                  )
                ) : (
                  <>
                    ثبت ورود کالا، موجودی این انبار را به{' '}
                    <strong>
                      {formatPersianNumber(currentQty + parsedQty)} {unit}
                    </strong>{' '}
                    افزایش می‌دهد.
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="form-grid-2">
          <div className="field">
            <label className="field-label" htmlFor="mvQty">
              تعداد <span className="field-required">*</span>
            </label>
            <div className="input-wrap">
              <input
                id="mvQty"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                className={`input input-with-end-action ${
                  fieldErrors.quantity ? 'is-invalid' : ''
                }`}
                value={quantity}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  if (fieldErrors.quantity) {
                    setFieldErrors((prev) => ({ ...prev, quantity: '' }));
                  }
                }}
                placeholder="مثال: ۵"
                required
              />
              <span className="input-end-suffix">{unit}</span>
            </div>
            {fieldErrors.quantity && (
              <div className="field-error">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <span>{fieldErrors.quantity}</span>
              </div>
            )}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="mvReason">
              علت عملیات <span className="field-required">*</span>
            </label>
            <select
              id="mvReason"
              className={`select ${fieldErrors.reason ? 'is-invalid' : ''}`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            >
              {reasons.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            {fieldErrors.reason && (
              <div className="field-error">
                <span>{fieldErrors.reason}</span>
              </div>
            )}
          </div>
        </div>

        {reason === 'سایر' && (
          <div className="field">
            <label className="field-label" htmlFor="mvCustomReason">
              شرح علت <span className="field-required">*</span>
            </label>
            <input
              id="mvCustomReason"
              type="text"
              maxLength={120}
              className={`input ${fieldErrors.reason ? 'is-invalid' : ''}`}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder="علت عملیات را وارد کنید..."
              required
            />
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="mvRef">
            شماره مرجع (اختیاری)
          </label>
          <input
            id="mvRef"
            type="text"
            dir="ltr"
            maxLength={64}
            className="input"
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
            placeholder={isOut ? 'OUT-405-309' : 'FACTOR-405-112'}
          />
        </div>

        <div className="field">
          <label className="field-label" htmlFor="mvDesc">
            توضیحات (اختیاری)
          </label>
          <textarea
            id="mvDesc"
            className="textarea"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={isOut ? 'شرح حواله خروج...' : 'توضیحات رسید ورود...'}
          />
        </div>
      </form>
    </Dialog>
  );
};
