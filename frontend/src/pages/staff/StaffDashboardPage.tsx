import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { History, Eye } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  Button,
  PageHeader,
  SearchInput,
  SegmentedControl,
  SegmentedStatStrip,
  SelectFilter,
} from '../../components/ui/Primitives';
import { PriorityBadge, StatusBadge } from '../../components/ui/Badges';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import type { MaintenanceRequest } from '../../types';

interface SummaryCounts {
  assigned: number;
  waiting: number;
  inProgress: number;
  completed: number;
  urgent: number;
}

export function StaffDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [summary, setSummary] = useState<SummaryCounts>({
    assigned: 0,
    waiting: 0,
    inProgress: 0,
    completed: 0,
    urgent: 0,
  });
  const [locations, setLocations] = useState<string[]>([]);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [location, setLocation] = useState('');
  const [priority, setPriority] = useState('');
  const [statusTab, setStatusTab] = useState('All');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<MaintenanceRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<SummaryCounts>('/requests/summary').then(setSummary).catch(() => {});
    api.get<{ locations: string[] }>('/requests/filters').then((r) => setLocations(r.locations)).catch(() => {});
  }, []);

  const fetchAssigned = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search,
        location,
        priority,
        status: statusTab === 'All' ? '' : statusTab,
        page: String(page),
        limit: '6',
      });
      const res = await api.get<{ items: MaintenanceRequest[]; total: number; totalPages: number }>(`/requests?${qs}`);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } finally {
      setLoading(false);
    }
  }, [search, location, priority, statusTab, page]);

  useEffect(() => {
    fetchAssigned();
  }, [fetchAssigned]);

  const firstName = user?.fullName?.split(' ')[0] || 'Technician';

  const columns: TableColumn<MaintenanceRequest>[] = [
    {
      key: 'code',
      header: 'Request ID',
      render: (r) => <span className="text-xs font-semibold text-[#11958F]">{r.request_code}</span>,
    },
    {
      key: 'device',
      header: 'Device',
      render: (r) => <span className="text-xs text-[#43504F]">{r.device_name}</span>,
    },
    {
      key: 'problem',
      header: 'Problem',
      render: (r) => <span className="font-semibold text-[#172524]">{r.problem_title}</span>,
    },
    {
      key: 'location',
      header: 'Location',
      render: (r) => <span className="text-xs text-[#52605E]">{r.location}</span>,
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (r) => <PriorityBadge priority={r.priority} />,
    },
    {
      key: 'date',
      header: 'Date',
      render: (r) => <span className="text-xs text-[#52605E]">{r.submitted_at}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'open',
      header: '',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/requests/${r.id}`);
          }}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#7B8786] hover:text-[#087E78] cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          Open
        </button>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title={`Good morning, ${firstName}`}
        subtitle="Your assigned requests."
        actions={
          <Button variant="outline" onClick={() => navigate('/repair-history')}>
            <History className="h-3.5 w-3.5" />
            View history
          </Button>
        }
      />

      <SegmentedStatStrip
        items={[
          { label: 'Assigned', value: summary.assigned, subtext: 'Open' },
          { label: 'Waiting', value: summary.waiting, subtext: 'Not started' },
          { label: 'In progress', value: summary.inProgress, subtext: 'Working now' },
          { label: 'Completed', value: summary.completed, subtext: 'This month' },
          { label: 'Urgent', value: summary.urgent, subtext: 'High priority' },
        ]}
      />

      {/* Filter Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search requests.."
            className="w-full sm:w-56"
          />
          <SelectFilter
            value={location}
            onChange={(v) => {
              setLocation(v);
              setPage(1);
            }}
            placeholder="All locations"
            options={locations.map((l) => ({ label: l, value: l }))}
          />
          <SelectFilter
            value={priority}
            onChange={(v) => {
              setPriority(v);
              setPage(1);
            }}
            placeholder="All priorities"
            options={['High', 'Medium', 'Low'].map((p) => ({ label: p, value: p }))}
          />
        </div>

        <SegmentedControl
          size="sm"
          value={statusTab}
          onChange={(v) => {
            setStatusTab(v);
            setPage(1);
          }}
          options={[
            { label: 'All', value: 'All' },
            { label: 'Assigned', value: 'Assigned' },
            { label: 'In progress', value: 'In progress' },
            { label: 'Waiting', value: 'Waiting' },
            { label: 'Completed', value: 'Completed' },
            { label: 'Urgent', value: 'Urgent' },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(r) => r.id}
        loading={loading}
        headerLeft={
          <span>
            <strong className="text-[#172524]">{total}</strong> requests
          </span>
        }
        headerRight="Highest priority first"
        onRowClick={(r) => navigate(`/requests/${r.id}`)}
        pagination={{
          page,
          totalPages,
          totalItems: total,
          pageSize: 6,
          onPageChange: setPage,
        }}
      />
    </AppShell>
  );
}
