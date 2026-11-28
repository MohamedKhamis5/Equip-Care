import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Monitor } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Card, PageHeader, ProgressBar, SearchInput, SelectFilter } from '../../components/ui/Primitives';
import { Avatar, StatusBadge } from '../../components/ui/Badges';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { api } from '../../services/api';
import type { RepairHistoryItem } from '../../types';

interface HistoryDevice {
  id: number;
  device_code: string;
  name: string;
  location: string;
  category: string;
  status: string;
  purchase_price: number;
}

interface HistoryResponse {
  devices: HistoryDevice[];
  selectedDevice: HistoryDevice | null;
  stats: {
    repairCount: number;
    ageMonths: number;
    monthsPerRepair: number;
    totalCost: number;
    purchasePrice: number;
    costRatioPct: number;
    shownTotal: number;
  };
  filters: { technicians: string[]; years: string[]; statuses: string[] };
  items: RepairHistoryItem[];
  total: number;
  page: number;
  totalPages: number;
}

export function RepairHistoryPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [deviceId, setDeviceId] = useState(searchParams.get('deviceId') || '');
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('');
  const [technician, setTechnician] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        deviceId,
        search,
        year,
        technician,
        status,
        page: String(page),
        limit: '6',
      });
      const res = await api.get<HistoryResponse>(`/analytics/repair-history?${qs}`);
      setData(res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [deviceId, search, year, technician, status, page]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const selected = data?.selectedDevice;

  const columns: TableColumn<RepairHistoryItem>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (r) => <span className="font-semibold text-[#172524]">{r.maintenance_date}</span>,
    },
    {
      key: 'problem',
      header: 'Problem',
      render: (r) => <span className="text-[#43504F]">{r.problem}</span>,
    },
    {
      key: 'cause',
      header: 'Cause',
      render: (r) => <span className="text-[#52605E]">{r.cause}</span>,
    },
    {
      key: 'repair_done',
      header: 'Repair done',
      render: (r) => <span className="text-[#43504F]">{r.repair_done}</span>,
    },
    {
      key: 'cost',
      header: 'Cost',
      render: (r) => <span className="font-semibold text-[#172524]">${Number(r.repair_cost).toLocaleString()}</span>,
    },
    {
      key: 'tech',
      header: 'Technician',
      render: (r) => (
        <div className="flex items-center gap-2">
          <Avatar name={r.technician_name} size="xs" />
          <span className="text-xs font-medium text-[#172524]">{r.technician_name}</span>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <AppShell>
      <PageHeader title="Repair history" subtitle="All repairs for this device, newest first." />

      {/* Device Header Strip */}
      {selected && (
        <Card className="mb-5 flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5F3] text-[#11958F]">
              <Monitor className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-[15px] font-bold text-[#172524]">{selected.name}</p>
              <p className="text-xs text-[#7B8786]">
                {selected.device_code} · {selected.location} · {selected.category}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <StatusBadge status={selected.status} />
            <select
              value={String(selected.id)}
              onChange={(e) => {
                const nextId = e.target.value;
                setDeviceId(nextId);
                setSearchParams({ deviceId: nextId });
                setPage(1);
              }}
              className="h-8 max-w-full rounded-lg border border-[#EAECE8] bg-white px-3 text-xs font-medium text-[#172524] focus:border-[#11958F] focus:outline-none cursor-pointer"
            >
              {(data?.devices || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.device_code})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => navigate(`/devices/${selected.id}`)}
              className="rounded-lg border border-[#EAECE8] bg-white px-3 py-1.5 text-xs font-medium text-[#52605E] hover:bg-[#F7F8F5] cursor-pointer"
            >
              Back to device
            </button>
          </div>
        </Card>
      )}

      {/* 2 Summary KPI Cards */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="text-xs font-semibold text-[#172524]">Number of repairs</h3>
          <p className="mt-0.5 text-xs text-[#7B8786]">
            {data?.stats.monthsPerRepair
              ? `About one repair every ${data.stats.monthsPerRepair} months`
              : 'No recurring repair cadence yet'}
          </p>
          <div className="mt-5 flex items-baseline gap-2.5">
            <span className="font-display text-[30px] font-bold text-[#172524]">{data?.stats.repairCount ?? 0}</span>
            <span className="text-xs text-[#7B8786]">repairs in {data?.stats.ageMonths ?? 12} months</span>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-xs font-semibold text-[#172524]">Total repair cost</h3>
          <p className="mt-0.5 text-xs text-[#7B8786]">{data?.stats.costRatioPct ?? 0}% of the purchase price</p>
          <div className="mt-4 flex items-baseline gap-2.5">
            <span className="font-display text-[30px] font-bold text-[#172524]">
              ${Number(data?.stats.totalCost || 0).toLocaleString()}
            </span>
            <span className="text-xs text-[#7B8786]">
              of ${Number(data?.stats.purchasePrice || 0).toLocaleString()} purchase price
            </span>
          </div>
          <div className="mt-4 pb-3">
            <ProgressBar
              pct={data?.stats.costRatioPct || 0}
              color={(data?.stats.costRatioPct || 0) >= 50 ? '#E59A24' : '#11958F'}
              limitPct={50}
              limitLabel="50% limit"
              height="h-2"
            />
            <div className="mt-2 flex justify-between text-[11px] text-[#909B99]">
              <span>$0</span>
              <span>${Number(data?.stats.purchasePrice || 0).toLocaleString()}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search repairs.."
          className="w-full sm:w-64"
        />
        <SelectFilter
          value={year}
          onChange={(v) => {
            setYear(v);
            setPage(1);
          }}
          placeholder="All years"
          options={(data?.filters.years || []).map((y) => ({ label: y, value: y }))}
        />
        <SelectFilter
          value={technician}
          onChange={(v) => {
            setTechnician(v);
            setPage(1);
          }}
          placeholder="All technicians"
          options={(data?.filters.technicians || []).map((t) => ({ label: t, value: t }))}
        />
        <SelectFilter
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          placeholder="All statuses"
          options={(data?.filters.statuses || []).map((s) => ({ label: s, value: s }))}
        />
      </div>

      <DataTable
        columns={columns}
        data={data?.items || []}
        rowKey={(r) => r.id}
        loading={loading}
        headerLeft={
          <span>
            <strong className="text-[#172524]">{data?.total ?? 0}</strong> repairs
          </span>
        }
        headerRight={
          <span>
            Total shown: <strong className="text-[#172524]">${Number(data?.stats.shownTotal || 0).toLocaleString()}</strong>
          </span>
        }
        pagination={{
          page,
          totalPages: data?.totalPages || 1,
          totalItems: data?.total || 0,
          pageSize: 6,
          onPageChange: setPage,
        }}
      />
    </AppShell>
  );
}
