import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Wrench, Upload, ChevronRight } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, CardHeader, PageHeader, StatCard } from '../../components/ui/Primitives';
import { UploadScanModal } from '../../components/shared/UploadScanModal';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

interface DashboardData {
  kpis: {
    totalDevices: number;
    working: number;
    repairRequests: number;
    waitingForApproval: number;
    workingPct: number;
  };
  breakdown: { label: string; count: number; pct: number; color: string }[];
}

export function UserDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  useEffect(() => {
    api.get<DashboardData>('/analytics/dashboard').then(setData).catch(() => {});
  }, []);

  const firstName = user?.fullName?.split(' ')[0] || 'User';

  return (
    <AppShell>
      <PageHeader
        title={`Good morning, ${firstName}`}
        subtitle="Here is your device summary for today."
        actions={
          <Button onClick={() => navigate('/devices/new')}>
            <Plus className="h-4 w-4" />
            Add device
          </Button>
        }
      />

      {/* 4 KPI Cards Row */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total devices" value={data?.kpis.totalDevices ?? '—'} subtext="+12 this month" />
        <StatCard
          label="Working"
          value={data?.kpis.working ?? '—'}
          subtext={`${data?.kpis.workingPct ?? 0}% working`}
        />
        <StatCard label="Repair requests" value={data?.kpis.repairRequests ?? '—'} subtext="Open tickets" />
        <StatCard
          label="Waiting for approval"
          value={data?.kpis.waitingForApproval ?? '—'}
          subtext="Please check"
        />
      </div>

      {/* Bottom 2-Column Section */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Device status card */}
        <Card className="p-6 lg:col-span-7">
          <CardHeader
            title="Device status"
            subtitle="Current condition"
            action={
              <button
                type="button"
                onClick={() => navigate('/devices')}
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
              >
                View all <ChevronRight className="h-3.5 w-3.5" />
              </button>
            }
          />

          <div className="mt-7 flex flex-col items-center gap-8 sm:flex-row sm:items-center sm:px-4">
            <div className="min-w-[110px] text-center">
              <div className="font-display text-[32px] font-bold leading-none text-[#172524]">
                {data?.kpis.totalDevices ?? 0}
              </div>
              <p className="mt-1.5 text-xs text-[#7B8786]">Total devices</p>
            </div>

            <div className="w-full flex-1 space-y-3.5">
              {(data?.breakdown || []).map((row) => (
                <div key={row.label} className="flex items-center justify-between text-[13px]">
                  <span className="flex items-center gap-2.5 text-[#172524]">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: row.color }} />
                    {row.label}
                  </span>
                  <div className="flex items-center gap-4 tabular-nums">
                    <span className="font-semibold text-[#172524]">{row.count}</span>
                    <span className="w-8 text-right text-xs text-[#909B99]">{row.pct}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>

        {/* Quick actions card */}
        <Card className="p-6 lg:col-span-5">
          <CardHeader title="Quick actions" subtitle="Common tasks" />

          <div className="mt-4 space-y-2.5">
            {[
              {
                label: 'Report a problem',
                icon: <Wrench className="h-4 w-4 text-[#087E78]" />,
                onClick: () => navigate('/requests/new'),
              },
              {
                label: 'Add device',
                icon: <Plus className="h-4 w-4 text-[#087E78]" />,
                onClick: () => navigate('/devices/new'),
              },
              {
                label: 'Upload document',
                icon: <Upload className="h-4 w-4 text-[#087E78]" />,
                onClick: () => setUploadOpen(true),
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className="flex w-full items-center gap-3.5 rounded-xl border border-[#EAECE8] bg-white px-4 py-3 text-left transition-colors hover:border-[#BFE5D9] hover:bg-[#FAFDFC] cursor-pointer"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F5F3]">
                  {item.icon}
                </span>
                <span className="text-[13px] font-semibold text-[#172524]">{item.label}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      <UploadScanModal open={uploadOpen} onClose={() => setUploadOpen(false)} />
    </AppShell>
  );
}
