import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, ChevronRight } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Card, CardHeader, PageHeader, ProgressBar, SegmentedControl, SegmentedStatStrip } from '../../components/ui/Primitives';
import { StatusBadge } from '../../components/ui/Badges';
import { api } from '../../services/api';

interface ReportsPayload {
  range: string;
  rangeLabel: string;
  kpis: {
    totalDevices: number;
    workingDevices: number;
    totalRequests: number;
    avgFixDays: string;
    totalRepairCost: number;
  };
  monthlySeries: { label: string; count: number; cost: number }[];
  statusBreakdown: {
    completed: number;
    inProgress: number;
    waiting: number;
    closed: number;
  };
  priorityBreakdown: { label: string; pct: number; color: string }[];
  mostRepaired: { id: number; name: string; repairs: number; totalCost: number }[];
  recommendations: { id: number; name: string; decision: string; note: string }[];
}

export function AdminReportsPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<'30d' | '6m' | '12m'>('6m');
  const [data, setData] = useState<ReportsPayload | null>(null);

  useEffect(() => {
    api.get<ReportsPayload>(`/admin/reports?range=${range}`).then(setData).catch(() => {});
  }, [range]);

  const maxCount = Math.max(1, ...(data?.monthlySeries.map((m) => m.count) || [1]));
  const maxCost = Math.max(1, ...(data?.monthlySeries.map((m) => m.cost) || [1]));
  const maxRepairs = Math.max(1, ...(data?.mostRepaired.map((d) => d.repairs) || [1]));

  const statusTotal = data
    ? Math.max(
        1,
        data.statusBreakdown.completed +
          data.statusBreakdown.inProgress +
          data.statusBreakdown.waiting +
          data.statusBreakdown.closed
      )
    : 1;

  return (
    <AppShell>
      <PageHeader
        title="Reports"
        subtitle="Summary of devices and repairs."
        actions={
          <>
            <SegmentedControl
              size="sm"
              value={range}
              onChange={setRange}
              options={[
                { label: 'Last 30 days', value: '30d' },
                { label: 'Last 6 months', value: '6m' },
                { label: 'Last 12 months', value: '12m' },
              ]}
            />
            <a
              href={api.downloadUrl(`/admin/reports/pdf?range=${range}`)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#11958F] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0D7F7A]"
            >
              <Download className="h-4 w-4" />
              Download report
            </a>
          </>
        }
      />

      <SegmentedStatStrip
        layout="stacked"
        items={[
          {
            label: 'Total devices',
            value: data?.kpis.totalDevices ?? '—',
            subtext: `${data?.kpis.workingDevices ?? 0} operational`,
          },
          {
            label: 'Total requests',
            value: data?.kpis.totalRequests ?? '—',
            subtext: data?.rangeLabel || 'Last 6 months',
          },
          {
            label: 'Average fix time',
            value: data ? `${data.kpis.avgFixDays} days` : '—',
            subtext: '12% faster',
          },
          {
            label: 'Repair costs',
            value: data ? `$${Number(data.kpis.totalRepairCost).toLocaleString()}` : '—',
            subtext: data?.rangeLabel || 'Last 6 months',
          },
        ]}
      />

      {/* Row 1 Charts: Vertical Bars */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <CardHeader title="Repair requests" subtitle="Each month" />
          <div className="mt-6 flex h-44 items-end justify-between gap-2 sm:gap-4 px-1 sm:px-3">
            {(data?.monthlySeries || []).map((m) => {
              const hPct = Math.max(15, Math.round((m.count / maxCount) * 100));
              return (
                <div key={m.label} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-semibold text-[#52605E]">{m.count}</span>
                  <div
                    className="w-full max-w-[46px] rounded-t-md bg-[#11958F] transition-all duration-300"
                    style={{ height: `${hPct * 0.78}%` }}
                  />
                  <span className="text-[11px] text-[#7B8786]">{m.label}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-6">
          <CardHeader title="Repair costs" subtitle="Cost each month" />
          <div className="mt-6 flex h-44 items-end justify-between gap-2 sm:gap-4 px-1 sm:px-3">
            {(data?.monthlySeries || []).map((m) => {
              const hPct = Math.max(15, Math.round((m.cost / maxCost) * 100));
              return (
                <div key={m.label} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-semibold text-[#52605E]">${(m.cost / 1000).toFixed(1)}k</span>
                  <div
                    className="w-full max-w-[46px] rounded-t-md bg-[#A3CFC8] transition-all duration-300"
                    style={{ height: `${hPct * 0.78}%` }}
                  />
                  <span className="text-[11px] text-[#7B8786]">{m.label}</span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Row 2: Status & Priority + Most Repaired Devices */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <CardHeader title="Status and priority" />

          {data && (
            <>
              <div className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-[#ECEEEB]">
                <div
                  style={{ width: `${(data.statusBreakdown.completed / statusTotal) * 100}%` }}
                  className="bg-[#11958F]"
                />
                <div
                  style={{ width: `${(data.statusBreakdown.inProgress / statusTotal) * 100}%` }}
                  className="bg-[#6AA7CC]"
                />
                <div
                  style={{ width: `${(data.statusBreakdown.waiting / statusTotal) * 100}%` }}
                  className="bg-[#E59A24]"
                />
                <div
                  style={{ width: `${(data.statusBreakdown.closed / statusTotal) * 100}%` }}
                  className="bg-[#D3D7D5]"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-5 text-xs text-[#52605E]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#11958F]" /> Completed
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#6AA7CC]" /> In progress
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#E59A24]" /> Waiting
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#D3D7D5]" /> Closed
                </span>
              </div>

              <div className="mt-6 space-y-3.5 border-t border-[#F0F2EF] pt-5">
                {data.priorityBreakdown.map((p) => (
                  <div key={p.label} className="grid grid-cols-12 items-center gap-2 sm:gap-3 text-xs">
                    <span className="col-span-3 sm:col-span-2 text-[#52605E]">{p.label}</span>
                    <div className="col-span-7 sm:col-span-9">
                      <ProgressBar pct={p.pct} color={p.color} height="h-1.5" />
                    </div>
                    <span className="col-span-2 sm:col-span-1 text-right font-semibold text-[#172524]">{p.pct}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        <Card className="p-6">
          <CardHeader title="Most repaired devices" subtitle="Number of repairs" />
          <div className="mt-6 space-y-5">
            {(data?.mostRepaired || []).map((d) => (
              <div key={d.id} className="grid grid-cols-12 items-center gap-2 sm:gap-3 text-xs">
                <span className="col-span-4 sm:col-span-3 truncate font-medium text-[#43504F]">{d.name}</span>
                <div className="col-span-4 sm:col-span-6">
                  <ProgressBar pct={(d.repairs / maxRepairs) * 100} color="#11958F" height="h-1.5" />
                </div>
                <span className="col-span-4 sm:col-span-3 text-right font-semibold text-[#172524] whitespace-nowrap">
                  {d.repairs} · ${Number(d.totalCost).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Bottom Card: Repair or replace summary */}
      <Card className="p-6">
        <CardHeader
          title="Repair or replace"
          subtitle="Based on repair history"
          action={
            <button
              type="button"
              onClick={() => navigate('/repair-or-replace')}
              className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
            >
              See details <ChevronRight className="h-3.5 w-3.5" />
            </button>
          }
        />
        <div className="mt-5 grid grid-cols-1 divide-y sm:divide-y-0 sm:divide-x divide-[#EAECE8] sm:grid-cols-3">
          {(data?.recommendations || []).map((rec) => (
            <div
              key={rec.id}
              onClick={() => navigate(`/repair-or-replace?deviceId=${rec.id}`)}
              className="py-2 sm:px-5 first:sm:pl-0 cursor-pointer hover:opacity-85"
            >
              <p className="text-[13px] font-bold text-[#172524]">{rec.name}</p>
              <div className="mt-2">
                <StatusBadge status={rec.decision} />
              </div>
              <p className="mt-2 text-xs text-[#7B8786]">{rec.note}</p>
            </div>
          ))}
        </div>
      </Card>
    </AppShell>
  );
}
