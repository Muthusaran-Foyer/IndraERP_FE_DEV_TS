import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { notificationService } from '@/services/notificationService';

export interface NotificationItem {
  id: string | number;
  notification_id?: string | number;
  title: string;
  message: string;
  notification_type?: string;
  created_at: string;
  is_read?: boolean;
}

interface NotificationState {
  notifications: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  fetchNotifications: () => Promise<void>;
  addNotification: (notification: Partial<NotificationItem>) => void;
  markAllAsRead: () => Promise<void>;
  markAsRead: (id: string | number) => Promise<void>;
  clearNotifications: () => Promise<void>;
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set) => ({
      notifications: [],
      unreadCount: 0,
      isLoading: false,

      fetchNotifications: async () => {
        set({ isLoading: true });
        try {
          const { notifications, unread_count } = await notificationService.getNotifications(50);
          const mapped: NotificationItem[] = notifications.map((n) => ({
            id: n.id,
            notification_id: n.id,
            title: n.title,
            message: n.message,
            notification_type: n.notification_type,
            is_read: n.is_read,
            created_at: n.created_at,
          }));
          set({
            notifications: mapped,
            unreadCount: unread_count,
            isLoading: false,
          });
        } catch (e) {
          set({ isLoading: false });
        }
      },

      addNotification: (notification) =>
        set((state) => {
          const id = notification.id || notification.notification_id || Date.now();
          const exists = state.notifications.some(
            (n) => String(n.id || n.notification_id) === String(id)
          );
          if (exists) return state;

          const newItem: NotificationItem = {
            id,
            notification_id: id,
            title: notification.title || 'New Notification',
            message: notification.message || '',
            notification_type: notification.notification_type || 'SYSTEM',
            created_at: notification.created_at || new Date().toISOString(),
            is_read: false,
          };

          return {
            notifications: [newItem, ...state.notifications],
            unreadCount: state.unreadCount + 1,
          };
        }),

      markAllAsRead: async () => {
        set((state) => ({
          unreadCount: 0,
          notifications: state.notifications.map((n) => ({ ...n, is_read: true })),
        }));
        await notificationService.markAllAsRead();
      },

      markAsRead: async (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) =>
            String(n.id) === String(id) || String(n.notification_id) === String(id)
              ? { ...n, is_read: true }
              : n
          ),
          unreadCount: Math.max(0, state.unreadCount - 1),
        }));
        await notificationService.markAsRead(id);
      },

      clearNotifications: async () => {
        set({ notifications: [], unreadCount: 0 });
        await notificationService.clearAll();
      },
    }),
    {
      name: 'notification-storage',
      storage: createJSONStorage(() => sessionStorage),
    }
  )
);
