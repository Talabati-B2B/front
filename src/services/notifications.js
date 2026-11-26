import { api } from "./api";

/*
 * التنبيهات الحقيقية لأي دور: GET /api/user/notifications
 * الشكل الموحّد للواجهة: { id, type, title, message, read, time, createdAt }
 */

const timeFormatter = new Intl.DateTimeFormat("ar-EG-u-nu-latn", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function normalizeNotification(row) {
  const created = row.created_at ? new Date(row.created_at) : null;

  return {
    id: row.id,
    type: row.type,
    title: row.title,
    message: row.message,
    description: row.message,
    read: Boolean(row.read),
    unread: !row.read,
    data: row.data ?? {},
    createdAt: row.created_at,
    time: created ? timeFormatter.format(created) : "",
  };
}

export async function fetchNotifications() {
  const res = await api.get("/api/user/notifications");

  return {
    items: (res.data?.data ?? []).map(normalizeNotification),
    unreadCount: Number(res.data?.unread_count) || 0,
  };
}

export function markNotificationRead(id) {
  return api.post(`/api/user/notifications/${id}/read`);
}

export function markAllNotificationsRead() {
  return api.post("/api/user/notifications/read-all");
}
