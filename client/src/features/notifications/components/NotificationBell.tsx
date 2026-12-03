import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { paths } from '@/routes/paths';
import { notificationService, type NotificationItem } from '@/services/notification.service';

export function NotificationBell() {
  const [unreadCount, setUnreadCount] = useState(0);
  const [recent, setRecent] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await notificationService.getSummary();
      const count = typeof res.data?.unreadCount === 'number' ? res.data.unreadCount : 0;
      setUnreadCount(count);
    } catch {
      // Silently ignore background bell failures
    }
  }, []);

  const fetchRecent = useCallback(async () => {
    try {
      const res = await notificationService.getNotifications({ limit: 5 });
      setRecent(Array.isArray(res.data) ? res.data : []);
    } catch {
      setRecent([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await notificationService.getSummary();
        if (active && typeof res.data?.unreadCount === 'number') {
          setUnreadCount(res.data.unreadCount);
        }
      } catch {
        // ignore
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleToggle = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void fetchRecent();
      void fetchSummary();
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setUnreadCount(0);
      setRecent((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={open}
        className="relative"
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-lg border border-slate-800 bg-slate-900 shadow-xl z-50 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-800">
            <span className="text-xs font-semibold text-slate-200">
              Notifications ({unreadCount} unread)
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void handleMarkAllRead()}
                className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
              >
                <CheckCheck className="size-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-slate-800">
            {recent.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                You are all caught up!
              </div>
            ) : (
              recent.map((item) => (
                <div
                  key={item.id}
                  className={`px-3 py-2.5 text-xs space-y-1 ${
                    item.isRead ? 'bg-slate-900 text-slate-400' : 'bg-slate-800/40 text-slate-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium leading-snug">{item.title}</p>
                    {!item.isRead && <span className="mt-1 h-2 w-2 rounded-full bg-emerald-400 shrink-0" />}
                  </div>
                  <p className="text-slate-400 line-clamp-2">{item.message}</p>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-slate-800 bg-slate-950/60 px-3 py-2 text-center">
            <Link
              to={paths.notifications}
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
            >
              Open Notification Center
              <ExternalLink className="size-3" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
