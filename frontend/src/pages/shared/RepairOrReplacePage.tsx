import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, ChevronRight } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Card, CardHeader, PageHeader, ProgressBar } from '../../components/ui/Primitives';
import { StatusBadge } from '../../components/ui/Badges';
import { api } from '../../services/api';
import type { Device, RecommendationAnalysis, RepairHistoryItem } from '../../types';

interface EvaluatedDevice {
  device: Device;
  recommendation: RecommendationAnalysis;
  recentRepairs: RepairHistoryItem[];
}

export function RepairOrReplacePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [items, setItems] = useState<EvaluatedDevice[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ items: EvaluatedDevice[] }>('/analytics/recommendations')
      .then((res) => {
        setItems(res.items);
        const qId = Number(searchParams.get('deviceId'));
        const matched = res.items.find((i) => i.device.id === qId) || res.items[0];
        if (matched) setSelectedId(matched.device.id);
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  const current = items.find((i) => i.device.id === selectedId) || items[0];

  const adviceBannerStyle = (decision: string) => {
    if (decision === 'Replace') return 'border-[#F5DFB0] bg-[#FEF7E6] text-[#B4690E]';
    if (decision === 'Repair') return 'border-[#BFE5D9] bg-[#E8F6F2] text-[#087E78]';
    return 'border-[#E2E5E1] bg-[#F4F5F3] text-[#52605E]';
  };

  return (
    <AppShell>
      <PageHeader
        title="Repair or replace"
        subtitle="Should you repair this device or buy a new one?"
      />

      {loading ? (
        <div className="py-12 text-center text-sm text-[#7B8786]">Analyzing equipment maintenance history...</div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Device Selector List */}
          <Card className="p-4 lg:col-span-4">
            <CardHeader title="Device List" subtitle="Choose a device" className="px-1 pb-3" />
            <div className="space-y-1.5">
              {items.map((entry) => {
                const active = entry.device.id === current?.device.id;
                return (
                  <button
                    key={entry.device.id}
                    type="button"
                    onClick={() => setSelectedId(entry.device.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border border-[#BFE5D9] bg-[#E8F5F3]'
                        : 'border border-transparent hover:bg-[#FAFBF9]'
                    }`}
                  >
                    <div>
                      <p className="text-[13px] font-semibold text-[#172524]">{entry.device.name}</p>
                      <p className="text-[11px] text-[#7B8786]">{entry.device.device_code}</p>
                    </div>
                    <StatusBadge status={entry.recommendation.decision} />
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right Analysis Panel */}
          {current && (
            <div className="space-y-5 lg:col-span-8">
              {/* Advice Banner */}
              <div className={`rounded-2xl border px-6 py-5 ${adviceBannerStyle(current.recommendation.decision)}`}>
                <p className="text-[10px] font-extrabold tracking-widest uppercase">ADVICE</p>
                <h2 className="mt-1 font-display text-[22px] font-bold">{current.recommendation.decision}</h2>
                <p className="mt-1 text-xs opacity-90">{current.recommendation.summary}</p>
              </div>

              {/* Specs Card */}
              <Card className="p-6">
                <h3 className="font-display text-[14px] font-bold text-[#172524]">
                  {current.device.name} · {current.device.device_code}
                </h3>
                <div className="mt-5 grid grid-cols-2 gap-y-5 gap-x-6 sm:grid-cols-3 text-xs">
                  <div>
                    <p className="text-[#7B8786]">Condition</p>
                    <p className="mt-1 text-[13px] font-semibold text-[#172524]">{current.device.condition}</p>
                  </div>
                  <div>
                    <p className="text-[#7B8786]">Age</p>
                    <p className="mt-1 text-[13px] font-semibold text-[#172524]">
                      {current.recommendation.ageYears} years
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7B8786]">Number of repairs</p>
                    <p className="mt-1 text-[13px] font-semibold text-[#172524]">
                      {current.recommendation.repairCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7B8786]">Total repair cost</p>
                    <p className="mt-1 text-[13px] font-semibold text-[#172524]">
                      ${current.recommendation.totalRepairCost.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7B8786]">Purchase price</p>
                    <p className="mt-1 text-[13px] font-semibold text-[#172524]">
                      ${Number(current.device.purchase_price || 0).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7B8786]">Repair estimate</p>
                    <p className="mt-1 text-[13px] font-semibold text-[#172524]">
                      {current.recommendation.repairEstimateNow > 0
                        ? `$${current.recommendation.repairEstimateNow.toLocaleString()}`
                        : '—'}
                    </p>
                  </div>
                </div>
              </Card>

              {/* Why? & 3-Year Comparison */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Card className="p-6">
                  <CardHeader title="Why?" />
                  <ul className="mt-4 space-y-2.5 text-xs text-[#43504F]">
                    {current.recommendation.reasons.map((reason) => (
                      <li key={reason} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#11958F]" />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-6">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="text-[#7B8786]">Repair cost compared to price</span>
                      <span className="font-semibold text-[#172524]">{current.recommendation.costRatioPct}%</span>
                    </div>
                    <ProgressBar
                      pct={current.recommendation.costRatioPct}
                      color={current.recommendation.costRatioPct >= 50 ? '#E59A24' : '#E59A24'}
                      limitPct={50}
                      height="h-2"
                    />
                  </div>
                </Card>

                <Card className="p-6">
                  <CardHeader title="Repair or replace" subtitle="Cost over 3 years" />
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div
                      className={`rounded-xl border p-4 ${
                        current.recommendation.decision === 'Repair'
                          ? 'border-[#8AD1C7] bg-[#F5FBF9]'
                          : 'border-[#EAECE8] bg-white'
                      }`}
                    >
                      <p className="text-xs font-medium text-[#52605E]">Repair</p>
                      <p className="mt-2 font-display text-[22px] font-bold text-[#172524]">
                        {current.recommendation.threeYearRepairCost > 0
                          ? `$${current.recommendation.threeYearRepairCost.toLocaleString()}`
                          : 'N/A'}
                      </p>
                      <p className="mt-1 text-[10px] text-[#7B8786]">
                        ${current.recommendation.repairEstimateNow.toLocaleString()} now + future repairs
                      </p>
                    </div>

                    <div
                      className={`rounded-xl border p-4 ${
                        current.recommendation.decision === 'Replace'
                          ? 'border-[#E59A24] bg-[#FEF9EC]'
                          : 'border-[#EAECE8] bg-white'
                      }`}
                    >
                      <p className="text-xs font-medium text-[#52605E]">Replace</p>
                      <p className="mt-2 font-display text-[22px] font-bold text-[#172524]">
                        {current.recommendation.threeYearReplaceCost > 0
                          ? `$${current.recommendation.threeYearReplaceCost.toLocaleString()}`
                          : 'N/A'}
                      </p>
                      <p className="mt-1 text-[10px] text-[#7B8786]">New device + service</p>
                    </div>
                  </div>
                  <p className="mt-4 text-[11px] text-[#909B99]">
                    Based on recent repairs. These are only estimates.
                  </p>
                </Card>
              </div>

              {/* Recent repairs list */}
              <Card className="p-6">
                <CardHeader
                  title="Recent repairs"
                  action={
                    <button
                      type="button"
                      onClick={() => navigate(`/repair-history?deviceId=${current.device.id}`)}
                      className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
                    >
                      Full history <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  }
                />
                <div className="mt-3 divide-y divide-[#F0F2EF]">
                  {current.recentRepairs.length === 0 ? (
                    <p className="py-4 text-xs text-[#7B8786]">No repairs logged yet for this device.</p>
                  ) : (
                    current.recentRepairs.map((r) => (
                      <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2 sm:gap-5 min-w-0">
                          <span className="sm:w-24 text-[#7B8786]">{r.maintenance_date}</span>
                          <span className="font-semibold text-[#172524]">{r.repair_done}</span>
                        </div>
                        <span className="shrink-0 font-semibold text-[#172524]">${Number(r.repair_cost).toLocaleString()}</span>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
