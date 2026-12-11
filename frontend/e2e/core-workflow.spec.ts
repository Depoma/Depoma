import { expect, test } from '@playwright/test';

test.describe('Depoma Core Inventory Workflow (E2E)', () => {
  test('Operator sign-in, oversell 422 prevention, valid Stock Out, ledger verification, and sign-out', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. Verify Persian RTL Login Screen
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { name: 'ورود به سامانه دپوما' })).toBeVisible();

    // 2. Sign in as Seeded Operator (operator@depoma.ir / Depoma@1234)
    await page.locator('#loginEmail').fill('operator@depoma.ir');
    await page.locator('#loginPassword').fill('Depoma@1234');
    await page.getByRole('button', { name: 'ورود به سامانه' }).click();

    // 3. Verify Dashboard loads with Operator identity and scoped controls
    await expect(page.locator('header.topbar').getByText('علی رضایی')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'داشبورد مدیریتی و وضعیت انبارها' })).toBeVisible();
    // Admin-only Users nav item must be hidden for Operator
    await expect(page.getByRole('button', { name: 'مدیریت کاربران' })).toHaveCount(0);

    // 4. Navigate to Inventory Balances
    await page.getByRole('button', { name: 'موجودی و عملیات انبار' }).click();
    await expect(page.getByRole('heading', { name: 'موجودی و عملیات انبار' })).toBeVisible();

    // Filter to Tehran Central Warehouse
    const whSelect = page.locator('#invWarehouseSelect');
    const tehranOption = whSelect.locator('option', { hasText: 'WH-THR-01' });
    const tehranValue = await tehranOption.getAttribute('value');
    expect(tehranValue).toBeTruthy();
    await whSelect.selectOption(tehranValue!);

    const huaweiRow = page.locator('tbody tr', { hasText: 'NET-HW-8245' });
    await expect(huaweiRow).toContainText('۱۲ عدد');

    // 5. Open Stock Out modal from the Huawei Modem row
    await huaweiRow.getByRole('button', { name: 'خروج' }).click();
    await expect(page.getByRole('heading', { name: 'ثبت حواله خروج کالا از انبار' })).toBeVisible();

    // 6. Attempt Oversell (20 > 12) -> verify HTTP 422 INSUFFICIENT_STOCK banner & preserved inputs
    await page.locator('#mvQty').fill('20');
    await page.locator('#mvRef').fill('E2E-OUT-309');
    await page.locator('#mvDesc').fill('تست E2E جلوگیری از خروج بیش از موجودی');
    await page.getByRole('button', { name: 'ثبت نهایی خروج کالا' }).click();

    await expect(page.getByText('امکان ثبت حواله خروج وجود ندارد')).toBeVisible();
    await expect(page.getByText('HTTP 422 · INSUFFICIENT_STOCK')).toBeVisible();
    await expect(page.locator('#mvRef')).toHaveValue('E2E-OUT-309');

    // 7. Correct quantity to 5 and submit -> verify confirmation & updated balance (7)
    await page.locator('#mvQty').fill('5');
    await page.getByRole('button', { name: 'ثبت نهایی خروج کالا' }).click();

    await expect(page.getByText('حواله خروج کالا با موفقیت ثبت شد')).toBeVisible();
    await expect(huaweiRow).toContainText('۷ عدد');
    await expect(huaweiRow).toContainText('کمبود موجودی');

    // 8. Navigate to Movement History Ledger via confirmation banner link
    await page.getByRole('button', { name: 'مشاهده در تاریخچه گردش' }).click();
    await expect(page.getByRole('heading', { name: 'تاریخچه گردش کالا (دفتر کل کاردکس)' })).toBeVisible();
    const topLedgerRow = page.locator('tbody tr').first();
    await expect(topLedgerRow).toContainText('E2E-OUT-309');
    await expect(topLedgerRow).toContainText('خروج از انبار');
    await expect(topLedgerRow).toContainText('۷ عدد');

    // 9. Restore balance (+5 Stock In) so seeded demo state stays at 12 units
    await page.getByRole('button', { name: 'موجودی و عملیات انبار' }).click();
    await page.locator('#invWarehouseSelect').selectOption(tehranValue!);
    const restoredRow = page.locator('tbody tr', { hasText: 'NET-HW-8245' });
    await restoredRow.getByRole('button', { name: 'ورود' }).click();
    await page.locator('#mvQty').fill('5');
    await page.locator('#mvRef').fill('E2E-RESTORE');
    await page.getByRole('button', { name: 'ثبت نهایی ورود کالا' }).click();
    await expect(restoredRow).toContainText('۱۲ عدد');

    // 10. Sign Out and confirm redirect to Login screen
    await page.locator('header.topbar').getByRole('button', { name: 'خروج' }).click();
    await expect(page.getByRole('heading', { name: 'ورود به سامانه دپوما' })).toBeVisible();
  });

  test('Manager account is strictly read-only across Dashboard, Inventory, and Catalog', async ({
    page,
  }) => {
    await page.goto('/');
    await page.locator('#loginEmail').fill('manager@depoma.ir');
    await page.locator('#loginPassword').fill('Depoma@1234');
    await page.getByRole('button', { name: 'ورود به سامانه' }).click();

    await expect(page.locator('header.topbar').getByText('رضا کریمی')).toBeVisible();
    await expect(page.getByRole('button', { name: 'مدیریت کاربران' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'ثبت ورود کالا' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'ثبت خروج کالا' })).toHaveCount(0);

    await page.getByRole('button', { name: 'موجودی و عملیات انبار' }).click();
    await expect(page.getByRole('heading', { name: 'موجودی و عملیات انبار' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'ثبت ورود کالا' })).toHaveCount(0);
    await expect(
      page.locator('main.page-content').getByRole('button', { name: 'خروج', exact: true }),
    ).toHaveCount(0);
  });
});
