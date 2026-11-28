import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ChevronRight } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, CardHeader, PageHeader, ProgressBar, SegmentedStatStrip } from '../../components/ui/Primitives';
import { PriorityBadge } from '../../components/ui/Badges';
import { api } from '../../services/api';

interface AdminOverview {
  kpis: {
    totalDevices: number;
    totalRequests: number;
    waitingCount: number;
    inProgressCount: number;
    completedCount: number;
    urgentCount: number;
  };
  requestProgress: {
    total: number;
    segments: { label: string; count: number; color: string }[];
  };
  workload: {
    id: number;
    fullName: string;
    specialization: string;
    openCount: number;
    capacity: number;
  }[];
  waitingQueue: {
    id: number;
    request_code: string;
    problem_title: string;
    device_name: string;
    priority: string;
  }[];
  recentActivity: { label: string; time: string }[];
}

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<AdminOverview | null>(null);

  useEffect(() => {
    api.get<AdminOverview>('/admin/overview').then(setData).catch(() => {});
  }, []);

  const totalProgress = Math.max(1, data?.requestProgress.total || 1);

  return (
    <AppShell>
      <PageHeader
        title="Dashboard"
        subtitle="Summary of devices, requests, and technicians."
        actions={
          <Button variant="outline" onClick={() => navigate('/admin/reports')}>
            <Download className="h-3.5 w-3.5" />
            View reports
          </Button>
        }
      />

      <SegmentedStatStrip
        layout="stacked"
        items={[
          { label: 'Total devices', value: data?.kpis.totalDevices ?? '—', subtext: '+12 this month' },
          { label: 'Total requests', value: data?.kpis.totalRequests ?? '—', subtext: 'All time' },
          { label: 'Waiting', value: data?.kpis.waitingCount ?? '—', subtext: 'Need a technician' },
          { label: 'In progress', value: data?.kpis.inProgressCount ?? '—', subtext: 'Being fixed' },
          { label: 'Completed', value: data?.kpis.completedCount ?? '—', subtext: 'This month' },
          { label: 'Urgent', value: data?.kpis.urgentCount ?? '—', subtext: 'High priority' },
        ]}
      />

      {/* Middle Row */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Request progress */}
        <Card className="p-6 lg:col-span-7">
          <CardHeader title="Request progress" subtitle={`${data?.requestProgress.total ?? 0} requests`} />

          {/* Stacked Bar */}
          <div className="mt-6 flex h-3.5 w-full overflow-hidden rounded-full bg-[#ECEEEB]">
            {(data?.requestProgress.segments || []).map((seg) => {
              const widthPct = (seg.count / totalProgress) * 100;
              if (widthPct <= 0) return null;
              return (
                <div
                  key={seg.label}
                  style={{ width: `${widthPct}%`, backgroundColor: seg.color }}
                  className="h-full border-r border-white/60 last:border-r-0"
                  title={`${seg.label}: ${seg.count}`}
                />
              );
            })}
          </div>

          {/* 2x2 Legend */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-xs">
            {(data?.requestProgress.segments || []).map((seg) => (
              <div key={seg.label} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[#52605E]">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: seg.color }} />
                  {seg.label}
                </span>
                <span className="font-semibold text-[#172524]">{seg.count}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Technician workload */}
        <Card className="p-6 lg:col-span-5">
          <CardHeader
            title="Technician workload"
            subtitle="Open requests"
            action={
              <button
                type="button"
                onClick={() => navigate('/admin/assign')}
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
              >
                Manage <ChevronRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="mt-5 space-y-4">
            {(data?.workload || []).map((tech) => {
              const pct = Math.min(100, (tech.openCount / tech.capacity) * 100);
              const overloaded = tech.openCount >= 6;
              return (
                <div key={tech.id} className="grid grid-cols-12 items-center gap-2 sm:gap-3 text-xs">
                  <span className="col-span-5 sm:col-span-4 truncate font-medium text-[#43504F]">{tech.fullName}</span>
                  <div className="col-span-5 sm:col-span-6">
                    <ProgressBar pct={pct} color={overloaded ? '#E59A24' : '#11958F'} height="h-1.5" />
                  </div>
                  <span className="col-span-2 text-right font-semibold text-[#172524] whitespace-nowrap">
                    {tech.openCount}/{tech.capacity}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <CardHeader
            title="Waiting for a technician"
            subtitle="No technician yet"
            action={
              <button
                type="button"
                onClick={() => navigate('/admin/assign')}
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
              >
                Assign <ChevronRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="mt-4 divide-y divide-[#F0F2EF]">
            {(data?.waitingQueue || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-[#7B8786]">All requests are assigned!</p>
            ) : (
              data?.waitingQueue.map((req) => (
                <div
                  key={req.id}
                  onClick={() => navigate(`/admin/assign?requestId=${req.id}`)}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-[#FAFBF9] cursor-pointer rounded-lg px-2"
                >
                  <div className="flex items-center gap-3 sm:gap-5 min-w-0">
                    <span className="shrink-0 text-xs font-medium text-[#7B8786]">{req.request_code}</span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#172524]">{req.problem_title}</p>
                      <p className="truncate text-[11px] text-[#909B99]">{req.device_name}</p>
                    </div>
                  </div>
                  <PriorityBadge priority={req.priority} />
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-6 lg:col-span-5">
          <CardHeader title="Recent activity" />
          <div className="mt-4 divide-y divide-[#F0F2EF]">
            {(data?.recentActivity || []).map((act, idx) => (
              <div key={idx} className="flex items-center justify-between gap-3 py-3 text-xs">
                <span className="flex items-center gap-2.5 text-[#172524] truncate">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#11958F]" />
                  <span className="truncate">{act.label}</span>
                </span>
                <span className="shrink-0 text-[11px] text-[#909B99]">{act.time}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
