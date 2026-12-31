import { type RefObject } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { apiFetch } from '../../api';
import { getErrorMessage } from '../../utils/errors';
import type { NotificationItem } from '../../types';

interface NotificationsInboxProps {
  sectionRef: RefObject<HTMLDivElement | null>;
  notifications: NotificationItem[];
  onReload: () => void;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

export function NotificationsInbox({ sectionRef, notifications, onReload, onToast }: NotificationsInboxProps) {
  const handleReportIssue = async () => {
    const message = prompt('Describe the issue, including the festival or vendor name');
    if (!message) return;
    try {
      const r = await apiFetch<{ number: number }>('/api/v1/support', {
        method: 'POST',
        body: JSON.stringify({ message }),
      });
      onToast('Support ticket #' + r.number + ' opened');
    } catch (e: unknown) {
      onToast(getErrorMessage(e), 'error');
    }
  };

  const handleMarkAllRead = async () => {
    if (!notifications.length) return;
    try {
      await apiFetch('/api/v1/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ through: notifications[0].id }),
      });
      onReload();
    } catch (e: unknown) {
      onToast(getErrorMessage(e), 'error');
    }
  };

  return (
    <>
      <button className="rounded-xl border bg-white px-4 py-2 text-sm font-bold" onClick={handleReportIssue}>
        Report an issue
      </button>

      <div
        ref={sectionRef}
        className="scroll-mt-24 rounded-3xl border border-[#D4A037]/25 bg-white p-6 shadow-md print:hidden"
      >
        <div className="flex items-center gap-2 mb-4">
          <Bell className="h-5 w-5 text-[#E85D04]" />
          <h3 className="font-serif-editorial text-xl font-bold">My Notifications</h3>
          <button className="text-xs font-bold text-emerald-800" onClick={handleMarkAllRead}>
            Mark all read
          </button>
        </div>
        <div className="space-y-2.5 max-h-60 overflow-y-auto">
          {notifications.map((n) => (
            <div key={n.id} className="rounded-xl bg-[#FBF6EC] border border-[#D4A037]/20 p-3.5 text-xs">
              <div className="flex justify-between gap-2 font-bold">
                <span>
                  {!n.read_at && '● '}
                  {n.subject}
                </span>
                <span className="font-mono-code text-[10px] text-[#0D7A5F] shrink-0">{n.channel}</span>
              </div>
              <p className="text-[#171933]/70 mt-1">
                {n.body.split(/(\/events\/[a-z0-9-]+)/i).map((x, i) =>
                  i % 2 ? (
                    <Link key={i} className="underline" to={x}>
                      {x}
                    </Link>
                  ) : (
                    x
                  ),
                )}
              </p>
            </div>
          ))}
          {notifications.length === 0 && <p className="text-xs text-[#171933]/55">No notifications yet.</p>}
        </div>
      </div>
    </>
  );
}
