import React, { useEffect, useState } from 'react';
import { AppShell } from './AppShell';
import { formatJalaliDate } from './lib/date';

interface AssetItem {
    id: string;
    title: string;
    category: string;
    price: string;
    description?: string | null;
    createdAt?: string;
    isPublished: boolean;
    seller?: {
        id?: string;
        fullName?: string;
        email?: string;
    };
}

export function App() {
    const [assets, setAssets] = useState<AssetItem[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    const [sellerId, setSellerId] = useState<string>('');
    const [title, setTitle] = useState<string>('');
    const [category, setCategory] = useState<string>('MODEL_3D');
    const [price, setPrice] = useState<string>('');
    const [fileUrl, setFileUrl] = useState<string>('');
    const [description, setDescription] = useState<string>('');
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [submitMessage, setSubmitMessage] = useState<string | null>(null);

    const fetchAssets = () => {
        setLoading(true);
        setError(null);

        fetch('http://localhost:3000/assets')
            .then((res) => {
                if (!res.ok) {
                    throw new Error('خطا در دریافت لیست دارایی‌ها از سرور');
                }
                return res.json();
            })
            .then((data) => {
                const list = Array.isArray(data) ? data : data.items ?? [];
                setAssets(list);

                if (!sellerId && list.length > 0 && list[0]?.seller?.id) {
                    setSellerId(list[0].seller.id);
                }
            })
            .catch((err: unknown) => {
                setError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات');
            })
            .finally(() => {
                setLoading(false);
            });
    };

    useEffect(() => {
        fetchAssets();
    }, []);

    const handleCreateAsset = async (e: React.SyntheticEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSubmitting(true);
        setSubmitMessage(null);
        setError(null);

        try {
            const res = await fetch('http://localhost:3000/assets', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    sellerId: sellerId.trim(),
                    title: title.trim(),
                    category,
                    price: price.trim(),
                    fileUrl: fileUrl.trim(),
                    description: description.trim() || undefined,
                    isPublished: true,
                }),
            });

            const body = await res.json().catch(() => null);

            if (!res.ok) {
                const msg = Array.isArray(body?.message)
                    ? body.message.join('، ')
                    : body?.message || 'خطا در ثبت دارایی جدید';
                setError(msg);
                return;
            }

            setSubmitMessage('دارایی جدید با موفقیت در دیتابیس ثبت شد.');
            setTitle('');
            setPrice('');
            setFileUrl('');
            setDescription('');
            fetchAssets();
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : 'خطای ناشناخته در ارسال فرم');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <AppShell title="داشبورد دپوما">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div className="app-card">
                    <h2 style={{ marginBottom: 12 }}>ثبت دارایی جدید</h2>

                    <form
                        onSubmit={handleCreateAsset}
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                            gap: 12,
                        }}
                    >
                        <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                                شناسه فروشنده (sellerId UUID)
                            </label>
                            <input
                                type="text"
                                required
                                value={sellerId}
                                onChange={(e) => setSellerId(e.target.value)}
                                placeholder="UUID کاربر فروشنده"
                                style={{
                                    width: '100%',
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    border: '1px solid var(--border)',
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                                عنوان دارایی
                            </label>
                            <input
                                type="text"
                                required
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="مثلاً: پالت چوبی استاندارد"
                                style={{
                                    width: '100%',
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    border: '1px solid var(--border)',
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                                دسته‌بندی (category)
                            </label>
                            <input
                                type="text"
                                required
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                placeholder="MODEL_3D"
                                style={{
                                    width: '100%',
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    border: '1px solid var(--border)',
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                                قیمت (price)
                            </label>
                            <input
                                type="text"
                                required
                                value={price}
                                onChange={(e) => setPrice(e.target.value)}
                                placeholder="مثلاً: 250"
                                style={{
                                    width: '100%',
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    border: '1px solid var(--border)',
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                                آدرس فایل (fileUrl)
                            </label>
                            <input
                                type="text"
                                required
                                value={fileUrl}
                                onChange={(e) => setFileUrl(e.target.value)}
                                placeholder="https://example.com/file.glb"
                                style={{
                                    width: '100%',
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    border: '1px solid var(--border)',
                                }}
                            />
                        </div>

                        <div>
                            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>
                                توضیحات (اختیاری)
                            </label>
                            <input
                                type="text"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="توضیح کوتاه"
                                style={{
                                    width: '100%',
                                    padding: '8px 10px',
                                    borderRadius: 8,
                                    border: '1px solid var(--border)',
                                }}
                            />
                        </div>

                        <div
                            style={{
                                gridColumn: '1 / -1',
                                display: 'flex',
                                gap: 10,
                                alignItems: 'center',
                                marginTop: 4,
                            }}
                        >
                            <button
                                type="submit"
                                disabled={submitting}
                                className="app-nav-btn is-active"
                                style={{ width: 'auto', padding: '10px 18px' }}
                            >
                                {submitting ? 'در حال ثبت...' : 'ثبت دارایی'}
                            </button>

                            {submitMessage && (
                                <span style={{ fontSize: 13, color: '#16a34a' }}>
                  {submitMessage}
                </span>
                            )}
                        </div>
                    </form>
                </div>

                <div className="app-card">
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 12,
                        }}
                    >
                        <div>
                            <h2 style={{ marginBottom: 4 }}>خوش آمدید به دپوما</h2>
                            <p>لیست دارایی‌های ثبت‌شده در دیتابیس از طریق بک‌اند:</p>
                        </div>
                        <button
                            type="button"
                            onClick={fetchAssets}
                            className="app-nav-btn"
                            style={{ width: 'auto', border: '1px solid var(--border)' }}
                        >
                            بروزرسانی لیست
                        </button>
                    </div>

                    {loading && <p>در حال بارگذاری اطلاعات...</p>}
                    {error && <p style={{ color: '#ef4444' }}>خطا: {error}</p>}

                    {!loading && !error && (
                        <div>
                            {assets.length === 0 ? (
                                <p>هیچ دارایی‌ای ثبت نشده است.</p>
                            ) : (
                                <ul style={{ paddingRight: 20, margin: 0 }}>
                                    {assets.map((asset) => (
                                        <li key={asset.id} style={{ marginBottom: 8 }}>
                                            <strong>{asset.title}</strong> — دسته: {asset.category} — قیمت:{' '}
                                            {asset.price} — تاریخ ثبت:{' '}
                                            {formatJalaliDate(asset.createdAt, { includeTime: true })}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </AppShell>
    );
}

export default App;
