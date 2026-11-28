import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Trash2, Eye } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, PageHeader, SearchInput, SelectFilter } from '../../components/ui/Primitives';
import { CodeBadge, StatusBadge } from '../../components/ui/Badges';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Device } from '../../types';

export function DevicesListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<Device[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<{ categories: string[]; locations: string[]; statuses: string[] }>({
    categories: [],
    locations: [],
    statuses: [],
  });

  useEffect(() => {
    api.get<{ categories: string[]; locations: string[]; statuses: string[] }>('/devices/filters').then(setFilters).catch(() => {});
  }, []);

  const fetchDevices = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search,
        category,
        location,
        status,
        page: String(page),
        limit: '6',
      });
      const res = await api.get<{ items: Device[]; total: number; totalPages: number }>(`/devices?${qs}`);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, [search, category, location, status, page]);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  const handleDelete = async (e: React.MouseEvent, dev: Device) => {
    e.stopPropagation();
    if (!window.confirm(`Delete "${dev.name}" (${dev.device_code})?`)) return;
    try {
      await api.delete(`/devices/${dev.id}`);
      showToast('Device deleted.');
      fetchDevices();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete', 'error');
    }
  };

  const columns: TableColumn<Device>[] = [
    {
      key: 'delete',
      header: '',
      className: 'w-10',
      render: (dev) => (
        <button
          type="button"
          onClick={(e) => handleDelete(e, dev)}
          className="rounded-md p-1 text-[#909B99] hover:bg-[#FEF2F2] hover:text-[#C93B32] cursor-pointer"
          title="Delete device"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ),
    },
    {
      key: 'name',
      header: 'Device',
      render: (dev) => <span className="font-semibold text-[#172524]">{dev.name}</span>,
    },
    {
      key: 'code',
      header: 'Device ID',
      render: (dev) => <CodeBadge code={dev.device_code} />,
    },
    {
      key: 'category',
      header: 'Category',
      render: (dev) => <span className="text-[#52605E]">{dev.category}</span>,
    },
    {
      key: 'location',
      header: 'Location',
      render: (dev) => <span className="text-[#52605E]">{dev.location}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (dev) => <StatusBadge status={dev.status} />,
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (dev) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/devices/${dev.id}`);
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
        title="Device List"
        subtitle="See and manage all devices."
        actions={
          <Button onClick={() => navigate('/devices/new')}>
            <Plus className="h-4 w-4" />
            Add device
          </Button>
        }
      />

      {/* Filter Bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search devices.."
          className="w-full sm:w-64"
        />
        <SelectFilter
          value={category}
          onChange={(v) => {
            setCategory(v);
            setPage(1);
          }}
          placeholder="All categories"
          options={filters.categories.map((c) => ({ label: c, value: c }))}
        />
        <SelectFilter
          value={location}
          onChange={(v) => {
            setLocation(v);
            setPage(1);
          }}
          placeholder="All locations"
          options={filters.locations.map((l) => ({ label: l, value: l }))}
        />
        <SelectFilter
          value={status}
          onChange={(v) => {
            setStatus(v);
            setPage(1);
          }}
          placeholder="All statuses"
          options={filters.statuses.map((s) => ({ label: s, value: s }))}
        />
      </div>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(d) => d.id}
        loading={loading}
        headerLeft={
          <span>
            <strong className="text-[#172524]">{total}</strong> device records
          </span>
        }
        onRowClick={(d) => navigate(`/devices/${d.id}`)}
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
