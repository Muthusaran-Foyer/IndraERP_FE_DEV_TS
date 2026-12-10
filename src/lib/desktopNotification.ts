/**
 * Browser Native Desktop / System Notification Service
 * 
 * Enables Windows / OS system notifications using the standard Web Notifications API
 * and Service Worker Push Notification capabilities.
 * Displays notifications OUTSIDE the browser window even when the tab is in the background,
 * minimized, or when the user is working in another application (Word, Excel, IDE, etc.).
 */

export interface DesktopNotificationOptions {
  title: string;
  message: string;
  url?: string;
  id?: string | number;
  icon?: string;
  badge?: string;
  requireInteraction?: boolean;
}

export type DesktopNotificationPermissionStatus = 'default' | 'granted' | 'denied' | 'unsupported' | 'insecure';

let swRegistration: ServiceWorkerRegistration | null = null;

/**
 * Checks if the current origin is a secure context (HTTPS or localhost).
 * Modern browsers (Chrome, Edge, Safari, Firefox) strictly restrict the Web Notifications API
 * and Service Workers to secure contexts (HTTPS or localhost).
 */
export function isSecureNotificationContext(): boolean {
  if (typeof window === 'undefined') return false;
  if ('isSecureContext' in window) {
    return window.isSecureContext;
  }
  const hostname = window.location.hostname;
  return (
    window.location.protocol === 'https:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  );
}

/**
 * Checks if the browser environment supports native Web Notifications in the current context
 */
export function isDesktopNotificationSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    isSecureNotificationContext()
  );
}

/**
 * Registers the notification Service Worker for robust background alerts
 */
export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !isSecureNotificationContext()
  ) {
    return null;
  }

  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    swRegistration = reg;
    console.log('DesktopNotification: Service Worker active for system alerts.');
    return reg;
  } catch (err) {
    console.warn('DesktopNotification: Service Worker registration optional fallback:', err);
    return null;
  }
}

/**
 * Returns current permission status ('default' | 'granted' | 'denied' | 'unsupported' | 'insecure')
 */
export function getDesktopNotificationPermission(): DesktopNotificationPermissionStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (!isSecureNotificationContext()) {
    return 'insecure';
  }
  return Notification.permission;
}

/**
 * Requests native desktop notification permission from the user
 */
export async function requestDesktopNotificationPermission(): Promise<DesktopNotificationPermissionStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  if (!isSecureNotificationContext()) {
    console.warn(
      'DesktopNotification: Insecure origin detected. Browser native notifications require HTTPS or localhost.'
    );
    return 'insecure';
  }

  try {
    // Attempt service worker registration concurrently
    registerNotificationServiceWorker().catch(() => {});

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      try {
        localStorage.setItem('indra_desktop_notifications_enabled', 'true');
      } catch (e) {}
    }
    return permission;
  } catch (err) {
    console.warn('DesktopNotification: Failed to request permission:', err);
    return Notification.permission;
  }
}

/**
 * Sends a native system/desktop notification outside the browser window.
 * Visible on Windows Desktop / macOS even when minimized or working in other apps.
 */
export function sendDesktopNotification(options: DesktopNotificationOptions): void {
  if (!isDesktopNotificationSupported()) {
    return;
  }

  if (Notification.permission !== 'granted') {
    return;
  }

  try {
    const cleanTitle = options.title || 'Indra ERP Alert';
    const cleanBody = (options.message || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const logoUrl = options.icon || (origin ? `${origin}/Indra_Logo_Last.png` : '/Indra_Logo_Last.png');
    const targetUrl = options.url || '/';

    const notifOptions: any = {
      body: cleanBody || 'You have a new update in Indra ERP.',
      icon: logoUrl,
      badge: logoUrl,
      tag: String(options.id || Date.now()),
      // requireInteraction keeps the alert visible in Windows notification banner until dismissed
      requireInteraction: options.requireInteraction ?? true,
      silent: false,
      data: {
        url: targetUrl,
      },
    };

    // Prefer Service Worker showNotification if active (most reliable for background OS popups)
    if (swRegistration && 'showNotification' in swRegistration) {
      swRegistration.showNotification(cleanTitle, notifOptions).catch(() => {
        fallbackWindowNotification(cleanTitle, notifOptions, targetUrl);
      });
      return;
    }

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && navigator.serviceWorker.ready) {
      navigator.serviceWorker.ready
        .then((reg) => {
          swRegistration = reg;
          return reg.showNotification(cleanTitle, notifOptions);
        })
        .catch(() => {
          fallbackWindowNotification(cleanTitle, notifOptions, targetUrl);
        });
      return;
    }

    // Direct fallback using window.Notification
    fallbackWindowNotification(cleanTitle, notifOptions, targetUrl);
  } catch (err) {
    console.warn('DesktopNotification: Failed to show system notification:', err);
  }
}

function fallbackWindowNotification(cleanTitle: string, notifOptions: any, targetUrl: string) {
  try {
    const notification = new Notification(cleanTitle, notifOptions);

    notification.onclick = () => {
      try {
        window.focus();
      } catch (e) {}

      if (targetUrl) {
        try {
          window.location.href = targetUrl;
        } catch (e) {}
      }

      notification.close();
    };
  } catch (e) {
    console.warn('DesktopNotification: window.Notification fallback error:', e);
  }
}

/**
 * Triggers a sample native desktop notification to verify Windows system settings
 */
export function testDesktopNotification(): boolean {
  if (!isDesktopNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  sendDesktopNotification({
    title: 'Indra ERP - Desktop Notification Active',
    message: 'System alerts are working! You will receive notifications outside the application even when this screen is minimized or closed.',
    url: '/task-management/list',
    requireInteraction: true,
  });

  return true;
}
