import { useCallback, useEffect, useState } from "react";

import { useAuth } from "../context/AuthContext";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../services/notifications";

const POLL_MS = 30000;

/** تنبيهات المستخدم الحالي مع تحديث دوري كل 30 ثانية. */
export function useNotifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const reload = useCallback(
    () =>
      fetchNotifications()
        .then(({ items, unreadCount: count }) => {
          setNotifications(items);
          setUnreadCount(count);
        })
        .catch(() => {}),
    [],
  );

  useEffect(() => {
    if (!user) return undefined;

    let timer = null;
    let active = true;

    const tick = () => {
      if (!active) return;
      reload().finally(() => {
        if (active) timer = setTimeout(tick, POLL_MS);
      });
    };

    timer = setTimeout(tick, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [user, reload]);

  const markRead = useCallback(
    (id) => {
      setNotifications((current) =>
        current.map((n) => (n.id === id ? { ...n, read: true, unread: false } : n)),
      );
      setUnreadCount((count) => Math.max(0, count - 1));
      return markNotificationRead(id).catch(() => reload());
    },
    [reload],
  );

  const markAllRead = useCallback(() => {
    setNotifications((current) => current.map((n) => ({ ...n, read: true, unread: false })));
    setUnreadCount(0);
    return markAllNotificationsRead().catch(() => reload());
  }, [reload]);

  return { notifications, unreadCount, markRead, markAllRead, reload };
}
