import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { BASE_URL } from '@/lib/api-client';

interface AuthState {
  isAuthenticated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  user: any | null;
  login: (accessToken: string, refreshToken: string, user: any) => void;
  logout: () => Promise<void>;
  updateTokens: (accessToken: string, refreshToken?: string) => void;
  updateUser: (partialUser: Record<string, any>) => void;
}

export const decodeJwtPayload = (token: string | null | undefined): Record<string, any> | null => {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = typeof window !== 'undefined' && typeof window.atob === 'function'
      ? decodeURIComponent(
          window.atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        )
      : Buffer.from(base64, 'base64').toString('utf8');
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
};

export const getLoggedInUserId = (): number | undefined => {
  try {
    // 1. From active auth store access token JWT (most reliable, signed by backend)
    const store = useAuthStore.getState();
    const token = store?.accessToken;
    if (token) {
      const decoded = decodeJwtPayload(token);
      const uid = Number(decoded?.user_id || decoded?.id || decoded?.userId || decoded?.sub);
      if (!isNaN(uid) && uid > 1) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('userId', String(uid));
        }
        return uid;
      }
    }

    // 2. From active auth store user object
    const user = store?.user;
    if (user) {
      const uid = Number(user.id || user.user_id || user.userId || user.pk);
      if (!isNaN(uid) && uid > 1) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('userId', String(uid));
        }
        return uid;
      }
    }

    // 3. From storage fallback (auth-storage in localStorage or sessionStorage)
    if (typeof window !== 'undefined') {
      const storedAuth = localStorage.getItem('auth-storage') || sessionStorage.getItem('auth-storage');
      if (storedAuth) {
        try {
          const parsed = JSON.parse(storedAuth);
          const state = parsed?.state;
          if (state?.accessToken) {
            const decoded = decodeJwtPayload(state.accessToken);
            const uid = Number(decoded?.user_id || decoded?.id || decoded?.userId || decoded?.sub);
            if (!isNaN(uid) && uid > 1) {
              localStorage.setItem('userId', String(uid));
              return uid;
            }
          }
          if (state?.user) {
            const uid = Number(state.user.id || state.user.user_id || state.user.userId || state.user.pk);
            if (!isNaN(uid) && uid > 1) {
              localStorage.setItem('userId', String(uid));
              return uid;
            }
          }
        } catch {}
      }

      // 4. From direct localStorage/sessionStorage userId (only if > 1; purge invalid '1')
      const rawStoredId = localStorage.getItem('userId') || sessionStorage.getItem('userId') || localStorage.getItem('user_id');
      if (rawStoredId) {
        const uid = parseInt(rawStoredId, 10);
        if (!isNaN(uid) && uid > 1) {
          return uid;
        } else if (uid === 1) {
          localStorage.removeItem('userId');
        }
      }
    }
  } catch {}
  return undefined;
};

export const resolveCreatedBy = (existingCreatedBy: any, currentUserId?: number): number | undefined => {
  if (existingCreatedBy !== undefined && existingCreatedBy !== null) {
    const raw = typeof existingCreatedBy === 'object'
      ? (existingCreatedBy.id ?? existingCreatedBy.user_id ?? existingCreatedBy.pk)
      : existingCreatedBy;
    const parsed = Number(raw);
    if (!isNaN(parsed) && parsed > 1) {
      return parsed;
    }
  }
  const loggedInId = currentUserId ?? getLoggedInUserId();
  return loggedInId && loggedInId > 1 ? loggedInId : undefined;
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      accessToken: null,
      refreshToken: null,
      user: null,

      login: (accessToken: string, refreshToken: string, user: any) => {
        let enhancedUser = user;
        try {
          if (accessToken) {
            const decoded = decodeJwtPayload(accessToken);
            const uid = Number(decoded?.user_id || decoded?.id || decoded?.userId || decoded?.sub);
            if (!isNaN(uid) && uid > 1) {
              if (typeof window !== 'undefined') {
                localStorage.setItem('userId', String(uid));
              }
              if (enhancedUser && !enhancedUser.id) {
                enhancedUser = { ...enhancedUser, id: uid };
              }
            }
          }
          if (enhancedUser?.id && Number(enhancedUser.id) > 1 && typeof window !== 'undefined') {
            localStorage.setItem('userId', String(enhancedUser.id));
          }
        } catch {}

        set({
          isAuthenticated: true,
          accessToken,
          refreshToken,
          user: enhancedUser,
        });
      },

      updateUser: (partialUser: Record<string, any>) =>
        set((state) => ({
          user: state.user ? { ...state.user, ...partialUser } : partialUser,
        })),

      logout: async () => {
        const refresh = get().refreshToken;
        const access = get().accessToken;

        if (refresh) {
          try {
            const apiBase = BASE_URL;
            await fetch(`${apiBase}/api/auth/logout/`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': access ? `Bearer ${access}` : '',
              },
              body: JSON.stringify({ refresh }),
            });
          } catch (e) {
            console.error("Logout API request failed:", e);
          }
        }

        set({
          isAuthenticated: false,
          accessToken: null,
          refreshToken: null,
          user: null,
        });

        // Clear user-specific data from localStorage but preserve rememberedUsername if any
        localStorage.removeItem('userId');
        localStorage.removeItem('company_id');
      },

      updateTokens: (accessToken: string, refreshToken?: string) =>
        set((state) => ({
          accessToken,
          refreshToken: refreshToken !== undefined ? refreshToken : state.refreshToken,
        })),
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => ({
        getItem: (name: string): string | null => {
          if (typeof window === 'undefined') return null;
          return localStorage.getItem(name) || sessionStorage.getItem(name);
        },
        setItem: (name: string, value: string): void => {
          if (typeof window === 'undefined') return;
          const isRemembered = localStorage.getItem('rememberMe') === 'true';
          if (isRemembered) {
            localStorage.setItem(name, value);
            sessionStorage.removeItem(name);
          } else {
            sessionStorage.setItem(name, value);
            localStorage.removeItem(name);
          }
        },
        removeItem: (name: string): void => {
          if (typeof window === 'undefined') return;
          localStorage.removeItem(name);
          sessionStorage.removeItem(name);
        },
      })),
    }
  )
);


