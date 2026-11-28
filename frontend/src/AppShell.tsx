import React, { useState } from 'react';

interface AppShellProps {
    title?: string;
    children: React.ReactNode;
}

const navItems = [
    { key: 'dashboard', label: 'داشبورد' },
    { key: 'inventory', label: 'موجودی انبار' },
    { key: 'movements', label: 'گردش کالا' },
    { key: 'catalog', label: 'کاتالوگ و دارایی‌ها' },
    { key: 'warehouses', label: 'انبارها' },
];

export const AppShell: React.FC<AppShellProps> = ({
                                                      title = 'نمای کلی انبار',
                                                      children,
                                                  }) => {
    const [activeKey, setActiveKey] = useState<string>('dashboard');

    return (
        <div dir="rtl" className="app-shell">
            <aside className="app-sidebar">
                <div>
                    <div className="app-brand">
                        <div className="app-brand-title">
                            <span>دپوما</span>
                        </div>
                        <span className="app-brand-badge">v1</span>
                    </div>

                    <nav className="app-nav">
                        {navItems.map((item) => (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setActiveKey(item.key)}
                                className={`app-nav-btn ${activeKey === item.key ? 'is-active' : ''}`}
                            >
                                {item.label}
                            </button>
                        ))}
                    </nav>
                </div>

                <div className="app-sidebar-footer">
                    مدیریت هوشمند انبار و موجودی
                </div>
            </aside>

            <div className="app-main-area">
                <header className="app-header">
                    <h1 className="app-header-title">{title}</h1>
                    <div className="app-status">
                        <span className="app-status-dot" />
                        <span>محیط توسعه</span>
                    </div>
                </header>

                <main className="app-content">{children}</main>
            </div>
        </div>
    );
};