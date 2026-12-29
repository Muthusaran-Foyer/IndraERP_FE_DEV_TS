import { useAuthStore } from '@/store/useAuthStore';
import { BASE_URL } from '@/lib/api-client';

export interface NotificationEvent {
  id?: string | number;
  notification_id?: string | number;
  title: string;
  message: string;
  notification_type?: string;
  created_at?: string;
  data?: any;
}

type NotificationListener = (event: NotificationEvent) => void;

async function getValidAccessToken(): Promise<string | null> {
  const store = useAuthStore.getState();
  let token = store.accessToken;
  const refreshToken = store.refreshToken;

  if (token) {
    try {
      const parts = token.split('.');
      if (parts.length === 3) {
        const payload = JSON.parse(atob(parts[1]));
        // If expired or expiring in next 20 seconds, proactively refresh
        if (payload.exp && Date.now() >= (payload.exp - 20) * 1000) {
          if (refreshToken) {
            const refreshRes = await fetch(`${BASE_URL}/api/auth/token/refresh/`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh: refreshToken }),
            });
            if (refreshRes.ok) {
              const refreshData = await refreshRes.json();
              const dataPayload = refreshData.data || refreshData;
              store.updateTokens(dataPayload.access, dataPayload.refresh);
              token = dataPayload.access;
            }
          }
        }
      }
    } catch (e) {
      console.warn("WebSocket: Error checking token expiry:", e);
    }
  }
  return token;
}

export class NotificationWebSocketClient {
  private ws: WebSocket | null = null;
  private baseUrl: string;
  private reconnectTimeoutId: any = null;
  private pingIntervalId: any = null;
  private isManualDisconnect = false;
  private reconnectDelay = 2000;
  private maxReconnectDelay = 60000;
  private consecutiveFailures = 0;
  private maxConsecutiveFailures = 5;
  private listeners: Set<NotificationListener> = new Set();
  private isConnecting = false;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.split('?')[0];

    // Auto-reconnect when device comes back online or tab becomes visible
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        if (!this.isManualDisconnect && (!this.ws || this.ws.readyState !== WebSocket.OPEN)) {
          this.consecutiveFailures = 0;
          this.reconnectDelay = 2000;
          this.connect();
        }
      });

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && !this.isManualDisconnect) {
          if (
            this.consecutiveFailures < this.maxConsecutiveFailures &&
            (!this.ws || this.ws.readyState !== WebSocket.OPEN)
          ) {
            this.connect();
          }
        }
      });
    }
  }

  public addListener(listener: NotificationListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public async connect(): Promise<void> {
    this.isManualDisconnect = false;
    this.clearTimers();

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    if (this.isConnecting) return;
    this.isConnecting = true;

    try {
      const token = await getValidAccessToken();
      const user = useAuthStore.getState().user;
      // Derive userId strictly from authenticated JWT/user session, never from unverified localStorage
      let verifiedUserId: string | number | undefined = undefined;
      if (token) {
        try {
          const parts = token.split('.');
          if (parts.length === 3) {
            const payload = JSON.parse(atob(parts[1]));
            verifiedUserId = payload?.user_id || payload?.id || payload?.userId || payload?.sub;
          }
        } catch {
          // Ignore parse errors
        }
      }
      if (!verifiedUserId && user) {
        verifiedUserId = user?.id || user?.user_id;
      }

      let queryParams = [];
      if (token) queryParams.push(`token=${encodeURIComponent(token)}`);
      if (verifiedUserId) queryParams.push(`user_id=${encodeURIComponent(verifiedUserId)}`);

      const fullUrl = queryParams.length > 0 ? `${this.baseUrl}?${queryParams.join('&')}` : this.baseUrl;

      this.ws = new WebSocket(fullUrl);

      this.ws.onopen = () => {
        console.log("WebSocket: Notification connection established successfully.");
        this.consecutiveFailures = 0;
        this.reconnectDelay = 2000;
        this.isConnecting = false;
        this.startHeartbeat();
      };

      this.ws.onmessage = (event: MessageEvent) => {
        try {
          const payload = JSON.parse(event.data);
          if (payload.type === 'pong') return; // Keepalive pong frame
          console.log("WebSocket: Real-time notification received:", payload);
          this.listeners.forEach((listener) => {
            try {
              listener(payload);
            } catch (err) {
              console.error("WebSocket listener error:", err);
            }
          });
        } catch (err) {
          console.warn("WebSocket: Failed to parse message:", err);
        }
      };

      this.ws.onerror = (error: Event) => {
        console.warn("WebSocket: Connection encountered an error.");
      };

      this.ws.onclose = (event: CloseEvent) => {
        this.isConnecting = false;
        this.stopHeartbeat();
        if (!this.isManualDisconnect) {
          this.consecutiveFailures += 1;
          if (this.consecutiveFailures >= this.maxConsecutiveFailures) {
            console.warn(`WebSocket: Stopped reconnecting after ${this.consecutiveFailures} consecutive failures.`);
            return;
          }
          console.warn(`WebSocket: Disconnected (code: ${event.code}). Reconnecting in ${this.reconnectDelay / 1000}s...`);
          this.scheduleReconnect();
        }
      };
    } catch (err) {
      this.isConnecting = false;
      console.warn("WebSocket: Failed to initiate connection:", err);
      this.scheduleReconnect();
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.pingIntervalId = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: 'ping' }));
        } catch {
          // Send failed
        }
      }
    }, 20000); // 20s keepalive ping
  }

  private stopHeartbeat(): void {
    if (this.pingIntervalId) {
      clearInterval(this.pingIntervalId);
      this.pingIntervalId = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.isManualDisconnect) return;
    if (this.reconnectTimeoutId) return;
    if (this.consecutiveFailures >= this.maxConsecutiveFailures) return;

    this.reconnectTimeoutId = setTimeout(() => {
      this.reconnectTimeoutId = null;
      if (!this.isManualDisconnect) {
        this.reconnectDelay = Math.min(this.reconnectDelay * 1.5, this.maxReconnectDelay);
        this.connect();
      }
    }, this.reconnectDelay);
  }

  private clearTimers(): void {
    if (this.reconnectTimeoutId) {
      clearTimeout(this.reconnectTimeoutId);
      this.reconnectTimeoutId = null;
    }
    this.stopHeartbeat();
  }

  public disconnect(): void {
    this.isManualDisconnect = true;
    this.clearTimers();
    if (this.ws) {
      try {
        this.ws.close(1000, "Normal closure");
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }
}

// Singleton instance to prevent multiple connections across component re-renders
let singletonClient: NotificationWebSocketClient | null = null;

export function getNotificationWebSocketClient(): NotificationWebSocketClient {
  if (!singletonClient) {
    const cleanBaseUrl = BASE_URL.replace(/\/+$/, '');
    const wsBase = cleanBaseUrl.replace(/^http/, 'ws');
    const wsUrl = `${wsBase}/ws/notifications/`;
    singletonClient = new NotificationWebSocketClient(wsUrl);
  }
  return singletonClient;
}
