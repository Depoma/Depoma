export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || 'http://localhost:3000/api';

export interface ApiErrorPayload {
  statusCode: number;
  errorCode: string;
  message: string;
  details?: Record<string, unknown>;
  timestamp?: string;
  path?: string;
}

export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly details?: Record<string, unknown>;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiError';
    this.statusCode = payload.statusCode;
    this.errorCode = payload.errorCode;
    this.details = payload.details;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const token = localStorage.getItem('depoma_access_token');
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError({
      statusCode: 0,
      errorCode: 'NETWORK_ERROR',
      message: 'ارتباط با سرور برقرار نشد. لطفاً وضعیت شبکه یا سرور بک‌اند را بررسی کنید.',
    });
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const statusCode = body?.statusCode ?? response.status;
    if (statusCode === 401 && normalizedPath !== '/auth/login') {
      window.dispatchEvent(new CustomEvent('depoma:unauthorized'));
    }

    throw new ApiError({
      statusCode,
      errorCode: body?.errorCode ?? 'HTTP_ERROR',
      message:
        typeof body?.message === 'string'
          ? body.message
          : Array.isArray(body?.message)
            ? body.message.join('، ')
            : 'خطا در ارتباط با سرور رخ داد.',
      details: body?.details,
      timestamp: body?.timestamp,
      path: body?.path,
    });
  }

  return body as T;
}
