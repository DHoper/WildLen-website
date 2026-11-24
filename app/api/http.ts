/**
 * HTTP client factory. One instance is created per request (SSR) / per app (browser)
 * by plugins/api.ts — never share module-level auth state on the server.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: { path: string; message: string }[]
  ) {
    super(message)
  }

  /** Field → message map for form validation errors. */
  get fieldErrors(): Record<string, string> {
    return Object.fromEntries((this.details ?? []).map((d) => [d.path, d.message]))
  }
}

export interface TokenPair {
  accessToken: string
  refreshToken?: string | null
}

export interface HttpContext {
  baseUrl: string
  locale: () => string
  tokens: {
    get: () => TokenPair | null
    set: (t: TokenPair | null) => void
  }
  /** Called when the session can't be refreshed any more. */
  onSessionExpired: () => void
}

type Query = Record<string, string | number | boolean | undefined | null>
export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Query
  body?: unknown
  signal?: AbortSignal
  /** Internal: prevents refresh loops. */
  _retried?: boolean
}

export type Http = <T>(path: string, opts?: RequestOptions) => Promise<T>

export function createHttp(ctx: HttpContext): Http {
  const base = ctx.baseUrl.replace(/\/$/, '')
  let refreshing: Promise<boolean> | null = null

  /** Exchanges the refresh token for a new pair; concurrent 401s share one refresh. */
  const refresh = () => {
    refreshing ??= (async () => {
      const refreshToken = ctx.tokens.get()?.refreshToken
      if (!refreshToken) return false
      try {
        const res = await fetch(`${base}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken })
        })
        if (!res.ok) return false
        const data = await res.json()
        ctx.tokens.set({ accessToken: data.accessToken, refreshToken: data.refreshToken })
        return true
      } catch {
        return false
      }
    })().finally(() => setTimeout(() => (refreshing = null), 0))
    return refreshing
  }

  const http: Http = async <T>(path: string, opts: RequestOptions = {}): Promise<T> => {
    const url = new URL(base + path)
    for (const [k, v] of Object.entries(opts.query ?? {})) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
    }
    const tokens = ctx.tokens.get()
    const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData
    const headers: Record<string, string> = { 'Accept-Language': ctx.locale() }
    if (tokens?.accessToken) headers.Authorization = `Bearer ${tokens.accessToken}`
    if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

    let res: Response
    try {
      res = await fetch(url, {
        method: opts.method ?? 'GET',
        headers,
        body: isForm ? (opts.body as FormData) : opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: opts.signal
      })
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err
      throw new ApiError(0, 'NETWORK_ERROR', ctx.locale() === 'en' ? 'Cannot reach the server. Please check your connection.' : '無法連線到伺服器，請檢查網路後再試')
    }

    if (res.status === 401 && tokens?.accessToken && !opts._retried && !path.startsWith('/auth/')) {
      if (await refresh()) return http<T>(path, { ...opts, _retried: true })
      ctx.tokens.set(null)
      ctx.onSessionExpired()
    }

    if (res.status === 204) return undefined as T
    const data = await res.json().catch(() => null)
    if (!res.ok) {
      const e = data?.error
      throw new ApiError(res.status, e?.code ?? 'UNKNOWN', e?.message ?? `HTTP ${res.status}`, e?.details)
    }
    return data as T
  }

  return http
}
