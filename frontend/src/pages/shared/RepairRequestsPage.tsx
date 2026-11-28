import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Eye } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, PageHeader, SearchInput, SelectFilter } from '../../components/ui/Primitives';
import { Avatar, PriorityBadge, StatusBadge } from '../../components/ui/Badges';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import type { MaintenanceRequest } from '../../types';

export function RepairRequestsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');
  const [technicianId, setTechnicianId] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<MaintenanceRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [technicians, setTechnicians] = useState<{ id: number; full_name: string }[]>([]);

  useEffect(() => {
    api.get<{ technicians: { id: number; full_name: string }[] }>('/requests/filters').then((r) => setTechnicians(r.technicians)).catch(() => {});
  }, []);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search,
        priority,
        status,
        technicianId,
        page: String(page),
        limit: '6',
      });
      const res = await api.get<{ items: MaintenanceRequest[]; total: number; totalPages: number }>(`/requests?${qs}`);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [search, priority, status, technicianId, page]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const columns: TableColumn<MaintenanceRequest>[] = [
    {
      key: 'code',
      header: 'Request ID',
      render: (r) => <span className="text-xs font-semibold text-[#11958F]">{r.request_code}</span>,
    },
    {
      key: 'problem',
      header: 'Problem',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#172524]">{r.problem_title}</p>
          <p className="text-[11px] text-[#909B99]">{r.device_name}</p>
        </div>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (r) => <PriorityBadge priority={r.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'submitted',
      header: 'Submitted',
      render: (r) => <span className="text-xs text-[#52605E]">{r.submitted_at}</span>,
    },
    {
      key: 'technician',
      header: 'Technician',
      render: (r) =>
        r.technician_name ? (
          <div className="flex items-center gap-2">
            <Avatar name={r.technician_name} size="xs" />
            <span className="text-xs font-medium text-[#172524]">{r.technician_name}</span>
          </div>
        ) : (
          <span className="text-xs text-[#909B99]">Unassigned</span>
        ),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/requests/${r.id}`);
          }}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7B8786] hover:text-[#087E78] cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          View details
        </button>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Repair requests"
        subtitle="See and follow all repair requests."
        actions={
          user?.role === 'User' ? (
            <Button onClick={() => navigate('/requests/new')}>
              <Plus className="h-4 w-4" />
              Report a problem
            </Button>
          ) : (
            <Button onClick={() => navigate('/admin/assign')}>Assign technician</Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search requests.."
          className="w-full sm:w-64"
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
        <SelectFilter
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          placeholder="All statuses"
          options={['Waiting', 'Assigned', 'In progress', 'Planned', 'Completed'].map((s) => ({ label: s, value: s }))}
        />
        <SelectFilter
          value={technicianId}
          onChange={(v) => {
            setTechnicianId(v);
            setPage(1);
          }}
          placeholder="All technicians"
          options={technicians.map((t) => ({ label: t.full_name, value: String(t.id) }))}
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
