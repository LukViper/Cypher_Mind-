import { Capacitor } from '@capacitor/core';

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const API_URL_KEY = 'ciphermind.api_url';

export function getDefaultApiUrl(): string {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL.replace(/\/$/, '');
  }
  if (Capacitor.isNativePlatform()) {
    return 'http://10.0.2.2:8000/api';
  }
  return '/api';
}

export function getApiBaseUrl(): string {
  const override = localStorage.getItem(API_URL_KEY);
  return (override || getDefaultApiUrl()).replace(/\/$/, '');
}

export function setApiBaseUrl(url: string | null) {
  if (!url) {
    localStorage.removeItem(API_URL_KEY);
    return;
  }
  localStorage.setItem(API_URL_KEY, url.replace(/\/$/, ''));
}

type TokenGetter = () => string | null;
type RefreshHandler = () => Promise<string | null>;

let getAccessToken: TokenGetter = () => null;
let refreshAccessToken: RefreshHandler = async () => null;

export function configureApiAuth(options: { getAccessToken: TokenGetter; refreshAccessToken: RefreshHandler }) {
  getAccessToken = options.getAccessToken;
  refreshAccessToken = options.refreshAccessToken;
}

async function parseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    if (typeof body.detail === 'string') {
      return body.detail;
    }
  } catch {
    // Fall through to status text.
  }
  return response.statusText || 'Request failed';
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getAccessToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });

  if (
    response.status === 401 &&
    retry &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh') &&
    !path.startsWith('/auth/logout')
  ) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return apiRequest<T>(path, options, false);
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    throw new ApiError(response.status, await parseError(response));
  }

  return (await response.json()) as T;
}
