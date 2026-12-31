import { useAuthStore } from "@/store/useAuthStore";
import { queryClient } from "@/lib/queryClient";

function isDataMutationPath(path: string): boolean {
  const p = path.toLowerCase();
  if (
    path.includes('/filter/') ||
    path.includes('/filter') ||
    path.includes('/search/') ||
    path.includes('/auth/login') ||
    path.includes('/auth/token') ||
    path.includes('/reports/') ||
    path.includes('/summary-cards') ||
    path.includes('/cards-summary') ||
    path.includes('/revenue-trend') ||
    path.includes('/department-performance') ||
    path.includes('/top-performers') ||
    path.includes('/product-country-analytics') ||
    path.includes('/quick-insights') ||
    path.includes('/exception-monitoring') ||
    path.includes('/fetch-system-stock') ||
    path.includes('/customer-overview') ||
    path.includes('/supplier-overview') ||
    p.includes('/filter') ||
    p.includes('/search') ||
    p.includes('/po-search') ||
    p.includes('/auth') ||
    p.includes('/reports') ||
    p.includes('/summary') ||
    p.includes('/cards-summary') ||
    p.includes('/overview') ||
    p.includes('/customer-overview') ||
    p.includes('/supplier-overview') ||
    p.includes('/tree-flow') ||
    p.includes('/details') ||
    p.includes('/financials') ||
    p.includes('/interactions') ||
    p.includes('/revenue-trend') ||
    p.includes('/department-performance') ||
    p.includes('/top-performers') ||
    p.includes('/product-country-analytics') ||
    p.includes('/quick-insights') ||
    p.includes('/exception-monitoring') ||
    p.includes('/fetch-') ||
    p.includes('/preview') ||
    p.includes('/print') ||
    p.includes('/kpi') ||
    p.includes('/chart') ||
    p.includes('/dropdown') ||
    p.includes('/lookup')
  ) {
    return false;
  }
  return true;
}

export interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
  responseType?: "json" | "text" | "blob" | "arraybuffer";
  forceRefresh?: boolean;
  skipCache?: boolean;
  skipInvalidation?: boolean;
}

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol || "http:";
    if (hostname && hostname !== "localhost" && hostname !== "127.0.0.1") {
      return `${protocol}//${hostname}:8009`;
    }
  }
  return "http://127.0.0.1:8009";
}

export const BASE_URL = getBaseUrl();


// 15-Minute in-memory cache & request deduplication for Agency module and dropdown master data
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

interface CacheEntry<T> {
  data: T;
  expiry: number;
}

// In-memory cache: naturally cleared when the user refreshes the page (new JS runtime context)
const apiMemoryCache = new Map<string, CacheEntry<any>>();

// In-flight request deduplication map: deduplicates concurrent requests for identical URLs
const inFlightRequests = new Map<string, Promise<any>>();

export function clearApiMemoryCache(pattern?: string | RegExp): void {
  if (!pattern) {
    apiMemoryCache.clear();
    return;
  }
  for (const key of Array.from(apiMemoryCache.keys())) {
    if (typeof pattern === "string" ? key.includes(pattern) : pattern.test(key)) {
      apiMemoryCache.delete(key);
    }
  }
}

function shouldCacheGetRequest(path: string): boolean {
  if (
    path.includes('/auth/token') ||
    path.includes('/auth/login') ||
    path.includes('/auth/logout')
  ) {
    return false;
  }
  return true;
}

// Token refresh queuing state
let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];

function subscribeTokenRefresh(cb: (token: string) => void) {
  refreshSubscribers.push(cb);
}

function onRefreshed(token: string) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { params, headers, responseType, ...customConfig } = options;

  // Build query string with active base URL
  const activeBaseUrl = getBaseUrl();
  let url = `${activeBaseUrl}${path}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null) {
        searchParams.append(key, String(val));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }
  }

  // Set default headers
  const defaultHeaders: Record<string, string> = {};
  if (!(customConfig.body instanceof FormData)) {
    defaultHeaders["Content-Type"] = "application/json";
  }

  // Add Authorization token if present in Zustand auth store
  const token = useAuthStore.getState().accessToken;
  if (token) {
    defaultHeaders["Authorization"] = `Bearer ${token}`;
  }

  const config: RequestInit = {
    method: "GET",
    headers: {
      ...defaultHeaders,
      ...headers,
    },
    ...customConfig,
  };

  const method = (config.method || "GET").toUpperCase();
  const isGet = method === "GET";
  const cacheKey = `GET:${url}`;
  const isCacheable =
    isGet &&
    shouldCacheGetRequest(path) &&
    !options.skipCache &&
    responseType !== "blob" &&
    responseType !== "arraybuffer";

  // 1. Check in-memory cache: return cached data if within 15 minutes
  if (isCacheable && !options.forceRefresh) {
    const cached = apiMemoryCache.get(cacheKey);
    if (cached) {
      if (Date.now() < cached.expiry) {
        return Promise.resolve(cached.data as T);
      } else {
        // Expired after 15 minutes: evict entry so it triggers network fetch
        apiMemoryCache.delete(cacheKey);
      }
    }
  }

  // 2. In-flight request deduplication: return existing promise if identical GET is already in-flight
  if (isGet && inFlightRequests.has(cacheKey) && !options.forceRefresh) {
    return inFlightRequests.get(cacheKey) as Promise<T>;
  }

  const invalidateAfterMutation = () => {
    const methodUpper = config.method ? config.method.toUpperCase() : "GET";
    if (
      !options.skipInvalidation &&
      (methodUpper === "PUT" ||
        methodUpper === "PATCH" ||
        methodUpper === "DELETE" ||
        (methodUpper === "POST" && isDataMutationPath(path)))
    ) {
      clearApiMemoryCache();
      try {
        queryClient.invalidateQueries();
      } catch (err) {
        console.warn("apiClient: Failed auto-invalidation after mutation:", err);
      }
    }
  };

  const executeRequest = async (): Promise<T> => {
    try {
      const response = await fetch(url, config);

      // Exclude only the authentication login and token refresh endpoints from automatic 401 token refresh retry
      const isAuthLoginOrRefresh =
        path.includes("/auth/token/refresh") ||
        path.includes("/token/refresh") ||
        path.includes("/auth/login") ||
        path.includes("/auth/token");

      // Handle expired token (401 Unauthorized)
      if (response.status === 401 && !isAuthLoginOrRefresh) {
        const refreshToken = useAuthStore.getState().refreshToken;

        if (!refreshToken) {
          await useAuthStore.getState().logout();
          throw new ApiError("Unauthorized - No Refresh Token", 401);
        }

        // Queue the current request and resolve/reject when refresh completes
        const retryPromise = new Promise<T>((resolve, reject) => {
          subscribeTokenRefresh((newToken) => {
            const retryConfig = {
              ...config,
              headers: {
                ...config.headers,
                "Authorization": `Bearer ${newToken}`,
              },
            };

            fetch(url, retryConfig)
              .then(async (retryResponse) => {
                if (retryResponse.ok && responseType === "blob") {
                  resolve((await retryResponse.blob()) as unknown as T);
                  return;
                }
                if (retryResponse.ok && responseType === "arraybuffer") {
                  resolve((await retryResponse.arrayBuffer()) as unknown as T);
                  return;
                }

                let retryData: any = null;
                if (retryResponse.status !== 204 && retryResponse.status !== 205) {
                  const text = await retryResponse.text();
                  if (text && text.trim().length > 0) {
                    const contentType = retryResponse.headers.get("content-type");
                    if (contentType && contentType.includes("application/json")) {
                      try {
                        retryData = JSON.parse(text);
                      } catch (e) {
                        retryData = text;
                      }
                    } else {
                      retryData = text;
                    }
                  }
                }

                if (!retryResponse.ok) {
                  reject(
                    new ApiError(
                      retryData?.message || `HTTP Error! Status: ${retryResponse.status}`,
                      retryResponse.status,
                      retryData
                    )
                  );
                } else {
                  invalidateAfterMutation();
                  resolve(retryData as T);
                }
              })
              .catch((err) => {
                reject(new ApiError(err.message || "Network Error", 500));
              });
          });
        });

        if (!isRefreshing) {
          isRefreshing = true;
          try {
            const activeBase = getBaseUrl();
            const refreshResponse = await fetch(`${activeBase}/api/auth/token/refresh/`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ refresh: refreshToken }),
            });

            if (!refreshResponse.ok) {
              throw new Error("Failed to refresh token");
            }

            const refreshData = await refreshResponse.json();

            // Unwrap response if it is enclosed in a 'data' key
            const payload = refreshData.data || refreshData;
            const newAccessToken = payload.access || payload.access_token;
            const newRefreshToken = payload.refresh || payload.refresh_token;

            if (!newAccessToken) {
              throw new Error("Invalid token payload returned from refresh endpoint");
            }

            useAuthStore.getState().updateTokens(newAccessToken, newRefreshToken);
            isRefreshing = false;
            onRefreshed(newAccessToken);
          } catch (error) {
            isRefreshing = false;
            refreshSubscribers = [];
            await useAuthStore.getState().logout();
            throw new ApiError("Unauthorized - Token Refresh Failed", 401);
          }
        }

        return retryPromise;
      }

      if (response.ok && responseType === "blob") {
        return (await response.blob()) as unknown as T;
      }

      if (response.ok && responseType === "arraybuffer") {
        return (await response.arrayBuffer()) as unknown as T;
      }

      let data: any = null;
      if (response.status !== 204 && response.status !== 205) {
        const text = await response.text();
        if (text && text.trim().length > 0) {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            try {
              data = JSON.parse(text);
            } catch (e) {
              data = text;
            }
          } else {
            data = text;
          }
        }
      }

      if (!response.ok) {
        const errorMsg = (data?.errors && Array.isArray(data.errors) && data.errors.length > 0)
          ? data.errors.map((err: any) => typeof err === 'string' ? err : JSON.stringify(err)).join(", ")
          : (typeof data?.message === 'string' ? data.message : (data?.message ? JSON.stringify(data.message) : `HTTP Error! Status: ${response.status}`));

        throw new ApiError(
          errorMsg,
          response.status,
          data
        );
      }

      // Save successful GET response in 15-minute in-memory cache
      if (isCacheable) {
        apiMemoryCache.set(cacheKey, {
          data,
          expiry: Date.now() + FIFTEEN_MINUTES_MS,
        });
      }

      // Automatically reload and invalidate queries & in-memory cache on any creation, edit, or delete
      invalidateAfterMutation();

      return data as T;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError((error as Error).message || "Network Error", 500);
    }
  };

  if (isGet) {
    const promise = executeRequest().finally(() => {
      inFlightRequests.delete(cacheKey);
    });
    inFlightRequests.set(cacheKey, promise);
    return promise;
  }

  return executeRequest();
}

export const apiClient = {
  get: <T>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: "GET" }),
  post: <T>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "POST", body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined }),
  upload: <T>(path: string, formData: FormData, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "POST", body: formData }),
  put: <T>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PUT", body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined }),
  patch: <T>(path: string, body?: any, options?: RequestOptions) =>
    request<T>(path, { ...options, method: "PATCH", body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: "DELETE" }),
  clearCache: (pattern?: string | RegExp) => clearApiMemoryCache(pattern),
};

