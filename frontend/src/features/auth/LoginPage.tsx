import React, { useState } from 'react';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import logoDepoma from '../../assets/logo-depoma.svg';
import { useAuth } from './useAuth';

const loginSchema = z.object({
  email: z.string().trim().email('لطفاً یک نشانی ایمیل معتبر وارد کنید.'),
  password: z.string().min(6, 'وارد کردن رمز عبور (حداقل ۶ کاراکتر) الزامی است.'),
});

export const LoginPage: React.FC = () => {
  const { login, sessionExpired, clearSessionExpired } = useAuth();
  const [email, setEmail] = useState('operator@depoma.ir');
  const [password, setPassword] = useState('Depoma@1234');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [authAlert, setAuthAlert] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setPasswordError(null);
    setAuthAlert(null);
    clearSessionExpired();

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email' && !emailError) setEmailError(issue.message);
        if (issue.path[0] === 'password' && !passwordError) setPasswordError(issue.message);
      }
      return;
    }

    setSubmitting(true);
    try {
      await login(parsed.data.email, parsed.data.password);
    } catch (err) {
      if (err instanceof ApiError) {
        setAuthAlert(err.message);
      } else {
        setAuthAlert('خطا در برقراری ارتباط با سرور. لطفاً دوباره تلاش کنید.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const applyDemoUser = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Depoma@1234');
    setEmailError(null);
    setPasswordError(null);
    setAuthAlert(null);
  };

  return (
    <main className="auth-canvas" dir="rtl">
      <section className="auth-card" aria-labelledby="loginTitle">
        <header
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: 10,
          }}
        >
          <img src={logoDepoma} alt="نشان دپوما" width={44} height={44} />
          <div>
            <h1 id="loginTitle" className="t-display">
              ورود به سامانه دپوما
            </h1>
            <p className="t-body text-secondary" style={{ marginTop: 4 }}>
              مدیریت هوشمند انبار و گردش موجودی
            </p>
          </div>
        </header>

        {sessionExpired && !authAlert && (
          <div className="alert alert-warning" role="status">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4M12 17h.01" />
            </svg>
            <div className="alert-content">
              نشست کاربری شما منقضی شده یا نامعتبر است. لطفاً دوباره وارد شوید.
            </div>
          </div>
        )}

        {authAlert && (
          <div className="alert alert-danger" role="alert">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path d="m15 9-6 6M9 9l6 6" />
            </svg>
            <div className="alert-content">
              <div>{authAlert}</div>
            </div>
          </div>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="field-label" htmlFor="loginEmail">
              پست الکترونیکی (ایمیل)
              <span className="field-required" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="loginEmail"
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              className={`input ${emailError ? 'is-invalid' : ''}`}
              placeholder="operator@depoma.ir"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              required
            />
            {emailError && (
              <div className="field-error">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <span>{emailError}</span>
              </div>
            )}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="loginPassword">
              رمز عبور
              <span className="field-required" aria-hidden="true">
                *
              </span>
            </label>
            <div className="input-wrap">
              <input
                id="loginPassword"
                name="password"
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="current-password"
                className={`input input-with-end-action ${passwordError ? 'is-invalid' : ''}`}
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError(null);
                }}
                required
              />
              <button
                type="button"
                className="input-end-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                >
                  <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </button>
            </div>
            {passwordError && (
              <div className="field-error">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v4M12 16h.01" />
                </svg>
                <span>{passwordError}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`btn btn-primary btn-lg btn-block ${submitting ? 'is-pending' : ''}`}
          >
            {submitting && <span className="spinner" />}
            {submitting ? 'در حال ورود...' : 'ورود به سامانه'}
          </button>
        </form>

        <div
          style={{
            borderTop: '1px solid var(--color-border)',
            paddingTop: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <p className="t-caption text-secondary" style={{ textAlign: 'center' }}>
            برای دریافت یا تغییر دسترسی با مدیر سیستم تماس بگیرید.
          </p>

          <div
            style={{
              background: 'var(--color-canvas)',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              padding: '10px 12px',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <span
              className="t-caption"
              style={{ fontWeight: 600, color: 'var(--color-text-secondary)' }}
            >
              پرکردن سریع حساب‌های تست (پسورد پیش‌فرض Seed):
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => applyDemoUser('operator@depoma.ir')}
              >
                اپراتور
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => applyDemoUser('admin@depoma.ir')}
              >
                مدیر سیستم
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ flex: 1 }}
                onClick={() => applyDemoUser('manager@depoma.ir')}
              >
                مدیر عملیات
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};
