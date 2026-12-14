import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { ThemePanel } from './ThemePanel';
import { Footer } from './Footer';
import { useStore } from '@/store/useStore';
import { useAuthStore } from '@/store/useAuthStore';
import { userService } from '@/services/admin/userService';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { BASE_URL } from '@/lib/api-client';
import { getNotificationWebSocketClient } from '@/lib/notificationWebSocket';
import { useNotificationStore } from '@/store/useNotificationStore';
import { useApprovalStore } from '@/store/useApprovalStore';
import { playNotificationTone } from '@/lib/notificationSound';
import { queryClient } from '@/lib/queryClient';
import {
  sendDesktopNotification,
  requestDesktopNotificationPermission,
  getDesktopNotificationPermission,
  registerNotificationServiceWorker,
  testDesktopNotification
} from '@/lib/desktopNotification';
import { BellRing, X, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function AppLayout() {
  const { isSidebarOpen, mode, primaryColor, density } = useStore();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [showDesktopPrompt, setShowDesktopPrompt] = useState(false);

  // Prevent Next.js dev overlay from crashing on non-Error DOM Event unhandled rejections
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (
        event.reason instanceof Event ||
        (event.reason && typeof event.reason === 'object' && ('isTrusted' in event.reason || !('message' in event.reason)))
      ) {
        event.preventDefault();
        console.warn('AppLayout: Handled unhandled rejection event:', event.reason);
      }
    };

    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);

  // Initialize Service Worker and check if desktop permission is needed
  useEffect(() => {
    if (!isAuthenticated || typeof window === 'undefined') return;

    registerNotificationServiceWorker().catch(() => {});

    const status = getDesktopNotificationPermission();
    const isDismissed = sessionStorage.getItem('indra_dismissed_desktop_prompt');
    if (status === 'default' && !isDismissed) {
      const timer = setTimeout(() => {
        setShowDesktopPrompt(true);
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isAuthenticated]);

  // Fetch backend user settings (user_appmode, user_theme & user_notification_tone) on mount/refresh
  useEffect(() => {
    if (isAuthenticated) {
      const userId = localStorage.getItem('userId') || useAuthStore.getState().user?.id || useAuthStore.getState().user?.user_id;
      if (userId) {
        userService.getUserById(userId).then((userData) => {
          if (userData) {
            if (userData.user_appmode) {
              useStore.getState().setMode(userData.user_appmode as any);
            }
            if (userData.user_theme) {
              useStore.getState().setPrimaryColor(userData.user_theme);
            }
            if (userData.user_notification_tone) {
              useAuthStore.getState().updateUser({ user_notification_tone: userData.user_notification_tone });
            }
          }
        }).catch((err) => {
          console.error("Failed fetching user theme/mode settings on reload:", err);
        });
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');

    if (mode === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      root.classList.add(systemTheme);
    } else {
      root.classList.add(mode);
    }
  }, [mode]);

  useEffect(() => {
    if (isAuthenticated) {
      useApprovalStore.getState().fetchPendingCount();
      useNotificationStore.getState().fetchNotifications();
    }
  }, [isAuthenticated]);

  useEffect(() => {
    document.documentElement.style.setProperty('--primary', primaryColor);
  }, [primaryColor]);

  useEffect(() => {
    if (!isAuthenticated) return;

    // Connect to real-time notification WebSocket using persistent singleton
    const wsClient = getNotificationWebSocketClient();
    const removeListener = wsClient.addListener((payload) => {
      console.log("AppLayout: WebSocket notification received:", payload);
      // Real-time WebSocket trigger: refresh bell list and unread count from database upon event
      useNotificationStore.getState().fetchNotifications();

      // Only trigger approval requests API if the incoming WebSocket event relates to approvals
      const notifType = String(payload?.notification_type || '').toUpperCase();
      const notifTitle = String(payload?.title || '').toLowerCase();
      const notifMsg = String(payload?.message || '').toLowerCase();
      const isApprovalEvent =
        notifType.includes('APPROVAL') ||
        notifTitle.includes('approval') ||
        notifMsg.includes('approval') ||
        Boolean(payload?.data?.approval_request_id) ||
        Boolean(payload?.data?.workflow_id);

      if (isApprovalEvent) {
        useApprovalStore.getState().fetchPendingCount(true);
        queryClient.invalidateQueries({ queryKey: ['approvalRequestsList'] });
        queryClient.invalidateQueries({ queryKey: ['approvalRequestDetail'] });
      }

      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['tasksSummary'] });
      // Add notification directly to store for zero-latency instant UI update
      useNotificationStore.getState().addNotification(payload);

      // Play preferred notification tone from user settings
      const preferredTone = useAuthStore.getState().user?.user_notification_tone || 'chime';
      playNotificationTone(preferredTone);

      // Display prominent real-time toast alert inside the application
      toast.info(payload.title || 'New Notification', {
        description: payload.message,
        duration: 7000,
      });

      // Display native OS / Windows system notification (visible even when in another app or tab)
      sendDesktopNotification({
        title: payload.title || 'Indra ERP',
        message: payload.message || '',
        url: payload.data?.url || '/task-management/list',
        id: payload.id || payload.notification_id,
        requireInteraction: true,
      });
    });

    wsClient.connect();

    return () => {
      removeListener();
    };
  }, [isAuthenticated]);

  const location = useLocation();
  const isEmbeddedPreview = new URLSearchParams(location.search).get('preview') === '1';

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isEmbeddedPreview) {
    return (
      <TooltipProvider>
        <div className="min-h-screen bg-white text-slate-900 p-2 sm:p-4">
          <Outlet />
        </div>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider>
      <div className={cn(
        "min-h-screen bg-background font-sans antialiased",
        density === 'compact' ? 'space-tight' : 'space-comfortable'
      )}>
        <Header />
        <Sidebar />
        <ThemePanel />

        <main className={cn(
          "flex flex-col min-h-screen pt-14 sm:pt-16 transition-all duration-300 ease-in-out",
          isSidebarOpen ? "md:pl-[260px]" : "md:pl-[80px]"
        )}>
          <div className="flex-1 p-2 sm:p-4 md:p-6 pb-12 sm:pb-12">
            <Outlet />
          </div>
          <Footer />
        </main>

        {/* Desktop System Notification Enable Prompt Banner */}
        {showDesktopPrompt && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full p-4 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900/60 rounded-2xl shadow-2xl animate-in slide-in-from-bottom-5 duration-300">
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-sm"
                style={{ backgroundColor: primaryColor }}
              >
                <BellRing className="w-5 h-5 animate-pulse" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Enable Desktop Alerts
                  </h4>
                  <button
                    onClick={() => {
                      setShowDesktopPrompt(false);
                      sessionStorage.setItem('indra_dismissed_desktop_prompt', 'true');
                    }}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                  Get instant Windows system alerts when new tasks, enquiries, or approvals arrive — even when working in other apps or minimized.
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <Button
                    size="sm"
                    onClick={async () => {
                      const res = await requestDesktopNotificationPermission();
                      setShowDesktopPrompt(false);
                      const host = typeof window !== 'undefined' ? window.location.host : 'this site';
                      if (res === 'granted') {
                        toast.success('Desktop notifications enabled! Check your screen for the test alert.');
                        testDesktopNotification();
                      } else if (res === 'insecure') {
                        toast.warning('Desktop alerts require a secure connection (HTTPS). In-app sound and alerts are active.');
                      } else if (res === 'denied') {
                        toast.error(`Notifications are blocked by your browser settings. Please allow notifications for ${host}.`);
                      }
                    }}
                    className="h-7 text-xs font-bold px-3 text-white rounded-lg cursor-pointer shadow-xs active:scale-95"
                    style={{ backgroundColor: primaryColor }}
                  >
                    Enable Alerts
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setShowDesktopPrompt(false);
                      sessionStorage.setItem('indra_dismissed_desktop_prompt', 'true');
                    }}
                    className="h-7 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Later
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <Toaster position="top-right" offset="76px" closeButton richColors />
      </div>
    </TooltipProvider>
  );
}
