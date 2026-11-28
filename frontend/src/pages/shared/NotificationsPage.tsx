import { useEffect, useState, useCallback } from 'react';
import { Check } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, CardHeader, PageHeader, SegmentedControl } from '../../components/ui/Primitives';
import { StatusBadge } from '../../components/ui/Badges';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { NotificationItem } from '../../types';

interface NotificationsPayload {
  items: NotificationItem[];
  unreadCount: number;
  typeCounts: Record<string, number>;
}

const TYPE_FILTERS = ['All types', 'Confirmation', 'Assignment', 'Update', 'Reminder', 'Warranty'];

export function NotificationsPage() {
  const { refreshSession } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [selectedType, setSelectedType] = useState('All types');
  const [data, setData] = useState<NotificationsPayload>({
    items: [],
    unreadCount: 0,
    typeCounts: {},
  });

  const fetchNotifs = useCallback(async () => {
    const qs = new URLSearchParams({
      unreadOnly: tab === 'unread' ? 'true' : 'false',
      type: selectedType,
    });
    const res = await api.get<NotificationsPayload>(`/notifications?${qs}`);
    setData(res);
  }, [tab, selectedType]);

  useEffect(() => {
    fetchNotifs();
  }, [fetchNotifs]);

  const handleMarkRead = async (id: number) => {
    await api.patch(`/notifications/${id}/read`);
    await Promise.all([fetchNotifs(), refreshSession()]);
  };

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/read-all');
    await Promise.all([fetchNotifs(), refreshSession()]);
    showToast('All notifications marked as read.');
  };

  const groups: ('TODAY' | 'YESTERDAY' | 'EARLIER')[] = ['TODAY', 'YESTERDAY', 'EARLIER'];

  return (
    <AppShell>
      <PageHeader
        title="Notifications"
        subtitle={`You have ${data.unreadCount} unread notification${data.unreadCount === 1 ? '' : 's'}.`}
        actions={
          <Button variant="outline" onClick={handleMarkAllRead} disabled={data.unreadCount === 0}>
            <Check className="h-3.5 w-3.5" />
            Mark all as read
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left Feed Card */}
        <Card className="overflow-hidden lg:col-span-9">
          <div className="border-b border-[#EAECE8] px-5 py-3.5">
            <SegmentedControl
              value={tab}
              onChange={setTab}
              options={[
                { label: 'All', value: 'all' },
                { label: 'Unread', value: 'unread' },
              ]}
            />
          </div>

          {data.items.length === 0 ? (
            <div className="px-6 py-12 text-center text-xs text-[#7B8786]">
              No notifications in this view.
            </div>
          ) : (
            <div>
              {groups.map((grp) => {
                const groupItems = data.items.filter((i) => i.date_group === grp);
                if (groupItems.length === 0) return null;
                return (
                  <div key={grp}>
                    <div className="border-b border-[#F0F2EF] bg-[#FAFBF9] px-5 py-2 text-[10px] font-bold tracking-wider text-[#909B99]">
                      {grp}
                    </div>
                    <div className="divide-y divide-[#F0F2EF]">
                      {groupItems.map((n) => {
                        const unread = n.is_read === 0;
                        return (
                          <div
                            key={n.id}
                            className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors ${
                              unread ? 'border-l-[3px] border-l-[#11958F] bg-[#EEF7F5]/65' : 'bg-white'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[13px] font-semibold text-[#172524]">{n.title}</span>
                                <StatusBadge status={n.notification_type} />
                              </div>
                              <p className="mt-1 text-xs text-[#52605E]">{n.message}</p>
                              <p className="mt-1 text-[11px] text-[#909B99]">{n.ref_label}</p>
                            </div>

                            <div className="flex items-center gap-4 shrink-0">
                              <span className="text-[11px] text-[#909B99]">{n.time_label}</span>
                              {unread ? (
                                <Button size="sm" variant="outline" onClick={() => handleMarkRead(n.id)} className="text-[#087E78]">
                                  Mark as read
                                </Button>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#909B99]">
                                  <Check className="h-3 w-3" /> Read
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Right Type Filter Card */}
        <Card className="p-4 lg:col-span-3">
          <CardHeader title="Filter by type" className="px-2 pb-3" />
          <div className="space-y-1">
            {TYPE_FILTERS.map((typeName) => {
              const active = selectedType === typeName;
              const count = data.typeCounts[typeName] ?? 0;
              return (
                <button
                  key={typeName}
                  type="button"
                  onClick={() => setSelectedType(typeName)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E8F5F3] font-semibold text-[#087E78]'
                      : 'text-[#52605E] hover:bg-[#FAFBF9]'
                  }`}
                >
                  <span>{typeName}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      active ? 'bg-white text-[#087E78]' : 'bg-[#F1F3F2] text-[#7B8786]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
