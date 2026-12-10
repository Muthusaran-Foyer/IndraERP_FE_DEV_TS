import { apiClient } from "@/lib/api-client";

export interface UserNotification {
  id: number | string;
  notification_id?: number | string;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
}

export interface UserNotificationListResponse {
  notifications: UserNotification[];
  unread_count: number;
}

export const notificationService = {
  getNotifications: async (limit: number = 50): Promise<UserNotificationListResponse> => {
    try {
      const res = await apiClient.get<any>("/api/notifications/", {
        params: { limit },
      });
      const data = res?.data || res;
      return {
        notifications: Array.isArray(data?.notifications) ? data.notifications : [],
        unread_count: typeof data?.unread_count === "number" ? data.unread_count : 0,
      };
    } catch (err) {
      console.warn("Failed to fetch notifications:", err);
      return { notifications: [], unread_count: 0 };
    }
  },

  markAllAsRead: async (): Promise<boolean> => {
    try {
      await apiClient.post("/api/notifications/mark-all-read/");
      return true;
    } catch (err) {
      console.error("Failed to mark all notifications as read:", err);
      return false;
    }
  },

  markAsRead: async (id: number | string): Promise<boolean> => {
    try {
      await apiClient.patch(`/api/notifications/${id}/read/`);
      return true;
    } catch (err) {
      console.error(`Failed to mark notification ${id} as read:`, err);
      return false;
    }
  },

  clearAll: async (): Promise<boolean> => {
    try {
      await apiClient.delete("/api/notifications/clear/");
      return true;
    } catch (err) {
      console.error("Failed to clear notifications:", err);
      return false;
    }
  },
};
