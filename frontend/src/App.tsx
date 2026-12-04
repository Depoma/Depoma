import { useCallback, useState } from 'react';
import type { MovementType } from './api/inventory.api';
import { AppShell, type BreadcrumbItem, type NavRouteKey } from './components/layout/AppShell';
import { type ToastItem, ToastStack } from './components/ui/Toast';
import { useAuth } from './features/auth/useAuth';
import { LoginPage } from './features/auth/LoginPage';
import { ProductsPage } from './features/catalog/ProductsPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { InventoryPage } from './features/inventory/InventoryPage';
import { MovementsPage } from './features/inventory/MovementsPage';
import { UsersPage } from './features/users/UsersPage';
import { WarehousesPage } from './features/warehouses/WarehousesPage';

const ROUTE_META: Record<NavRouteKey, { title: string; breadcrumbs: string[] }> = {
  dashboard: {
    title: 'داشبورد مدیریتی و وضعیت انبارها',
    breadcrumbs: ['دپوما', 'داشبورد'],
  },
  inventory: {
    title: 'موجودی و عملیات انبار',
    breadcrumbs: ['دپوما', 'مدیریت انبار', 'موجودی فعلی'],
  },
  movements: {
    title: 'تاریخچه گردش کالا (کاردکس)',
    breadcrumbs: ['دپوما', 'مدیریت انبار', 'گردش کالا'],
  },
  products: {
    title: 'کالاها و دسته‌بندی‌ها',
    breadcrumbs: ['دپوما', 'کاتالوگ', 'کالاها'],
  },
  warehouses: {
    title: 'انبارها و دسترسی اپراتورها',
    breadcrumbs: ['دپوما', 'انبارها'],
  },
  users: {
    title: 'مدیریت کاربران',
    breadcrumbs: ['دپوما', 'مدیریت کاربران'],
  },
};

export function App() {
  const { user, isLoading } = useAuth();
  const [activeRoute, setActiveRoute] = useState<NavRouteKey>('dashboard');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lowStockIntent, setLowStockIntent] = useState(false);
  const [inventoryModalReq, setInventoryModalReq] = useState<{
    mode: MovementType;
    nonce: number;
  } | null>(null);

  const handleNotify = useCallback(
    (title: string, message: string, type: 'success' | 'danger' = 'success') => {
      const id = Date.now();
      setToasts((prev) => [...prev, { id, title, message, type }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4000);
    },
    [],
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleNavigate = useCallback((route: NavRouteKey) => {
    setLowStockIntent(false);
    setInventoryModalReq(null);
    setActiveRoute(route);
  }, []);

  if (isLoading) {
    return (
      <main className="auth-canvas" dir="rtl">
        <div className="auth-card" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="spinner" style={{ width: 28, height: 28 }} />
          <p className="t-body text-secondary">در حال بررسی نشست کاربری...</p>
        </div>
      </main>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const meta = ROUTE_META[activeRoute];
  const breadcrumbs: BreadcrumbItem[] = meta.breadcrumbs.map((label, index) => ({
    label,
    onClick: index === 0 ? () => handleNavigate('dashboard') : undefined,
  }));

  return (
    <>
      <AppShell
        activeRoute={activeRoute}
        onNavigate={handleNavigate}
        title={meta.title}
        breadcrumbs={breadcrumbs}
      >
        {activeRoute === 'dashboard' && (
          <DashboardPage
            onOpenStockIn={() => {
              setInventoryModalReq({ mode: 'IN', nonce: Date.now() });
              setActiveRoute('inventory');
            }}
            onOpenStockOut={() => {
              setInventoryModalReq({ mode: 'OUT', nonce: Date.now() });
              setActiveRoute('inventory');
            }}
            onOpenLowStockInventory={() => {
              setLowStockIntent(true);
              setActiveRoute('inventory');
            }}
            onOpenMovements={() => setActiveRoute('movements')}
          />
        )}

        {activeRoute === 'inventory' && (
          <InventoryPage
            key={`${lowStockIntent ? 'low' : 'all'}-${inventoryModalReq?.nonce ?? 0}`}
            initialLowStockOnly={lowStockIntent}
            externalModalRequest={inventoryModalReq}
            onGoToMovements={() => setActiveRoute('movements')}
            onNotify={handleNotify}
          />
        )}

        {activeRoute === 'movements' && <MovementsPage />}

        {activeRoute === 'products' && (
          <ProductsPage
            onNavigateToInventory={() => setActiveRoute('inventory')}
            onNotify={handleNotify}
          />
        )}

        {activeRoute === 'warehouses' && <WarehousesPage onNotify={handleNotify} />}

        {activeRoute === 'users' && (
          <UsersPage
            onGoToDashboard={() => setActiveRoute('dashboard')}
            onNotify={handleNotify}
          />
        )}
      </AppShell>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default App;
