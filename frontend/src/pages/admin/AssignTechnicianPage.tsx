import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  Button,
  Card,
  CardHeader,
  ConfirmModal,
  PageHeader,
  ProgressBar,
  SearchInput,
  SegmentedControl,
  SelectFilter,
} from '../../components/ui/Primitives';
import { Avatar, PriorityBadge, StatusBadge } from '../../components/ui/Badges';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { MaintenanceRequest } from '../../types';

interface TechnicianOption {
  id: number;
  full_name: string;
  specialization: string;
  openCount: number;
  capacity: number;
}

export function AssignTechnicianPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshSession } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [priority, setPriority] = useState('');
  const [assignTab, setAssignTab] = useState<'all' | 'unassigned' | 'assigned'>('all');

  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [technicians, setTechnicians] = useState<TechnicianOption[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [pickedTechId, setPickedTechId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MaintenanceRequest | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAll = useCallback(async () => {
    const qs = new URLSearchParams({
      search,
      priority,
      limit: '25',
      unassignedOnly: assignTab === 'unassigned' ? 'true' : assignTab === 'assigned' ? 'false' : '',
    });
    const [reqRes, techRes] = await Promise.all([
      api.get<{ items: MaintenanceRequest[] }>(`/requests?${qs}`),
      api.get<{ items: TechnicianOption[] }>('/admin/technicians'),
    ]);

    setRequests(reqRes.items);
    setTechnicians(techRes.items);

    const paramReqId = Number(searchParams.get('requestId'));
    const nextSelected =
      reqRes.items.find((r) => r.id === paramReqId) ||
      reqRes.items.find((r) => r.id === selectedRequestId) ||
      reqRes.items.find((r) => r.status === 'Waiting') ||
      reqRes.items[0] ||
      null;

    if (nextSelected) {
      setSelectedRequestId(nextSelected.id);
      setPickedTechId(nextSelected.assigned_staff_id || techRes.items[0]?.id || null);
    }
  }, [search, priority, assignTab, searchParams, selectedRequestId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedRequest = requests.find((r) => r.id === selectedRequestId) || null;

  const handleSelectRequest = (r: MaintenanceRequest) => {
    setSelectedRequestId(r.id);
    setPickedTechId(r.assigned_staff_id || technicians[0]?.id || null);
  };

  const handleConfirmAssign = async () => {
    if (!selectedRequest || !pickedTechId) return;
    setSaving(true);
    try {
      const res = await api.post<{ message: string }>(`/admin/requests/${selectedRequest.id}/assign`, {
        technicianId: pickedTechId,
      });
      await Promise.all([loadAll(), refreshSession()]);
      showToast(res.message);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Assignment failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRequest = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete<{ message: string }>(`/requests/${deleteTarget.id}`);
      setDeleteTarget(null);
      setSelectedRequestId(null);
      await Promise.all([loadAll(), refreshSession()]);
      showToast(res.message || 'Request deleted.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete request', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns: TableColumn<MaintenanceRequest>[] = [
    {
      key: 'radio',
      header: '',
      className: 'w-9',
      render: (r) => {
        const active = r.id === selectedRequestId;
        return (
          <span
            className={`inline-flex h-4 w-4 items-center justify-center rounded-full border ${
              active ? 'border-[#11958F] bg-white' : 'border-[#D5DBD8]'
            }`}
          >
            {active && <span className="h-2 w-2 rounded-full bg-[#11958F]" />}
          </span>
        );
      },
    },
    {
      key: 'req',
      header: 'Request',
      render: (r) => (
        <div>
          <p className="font-semibold text-[#172524]">{r.problem_title}</p>
          <p className="text-[11px] text-[#909B99]">
            {r.request_code} · {r.device_name}
          </p>
        </div>
      ),
    },
    {
      key: 'loc',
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
      key: 'tech',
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
  ];

  return (
    <AppShell>
      <PageHeader
        title="Assign technician"
        subtitle="Choose a technician for each request."
        actions={
          <Button variant="outline" onClick={() => navigate('/requests')}>
            All requests
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full sm:w-auto flex-wrap items-center gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search requests.."
            className="w-full sm:w-60"
          />
          <SelectFilter
            value={priority}
            onChange={setPriority}
            placeholder="All priorities"
            options={['High', 'Medium', 'Low'].map((p) => ({ label: p, value: p }))}
          />
        </div>

        <SegmentedControl
          size="sm"
          value={assignTab}
          onChange={setAssignTab}
          options={[
            { label: 'Unassigned', value: 'unassigned' },
            { label: 'Assigned', value: 'assigned' },
            { label: 'All', value: 'all' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8">
          <DataTable
            columns={columns}
            data={requests}
            rowKey={(r) => r.id}
            selectedRowKey={selectedRequestId}
            onRowClick={handleSelectRequest}
          />
        </div>

        {/* Right Technician Selector Panel */}
        {selectedRequest && (
          <Card className="p-6 lg:col-span-4">
            <CardHeader
              title="Choose technician"
              subtitle={`${selectedRequest.request_code} · ${selectedRequest.problem_title}`}
            />

            <div className="mt-4 space-y-1 border-b border-[#F0F2EF] pb-4 text-xs">
              <PriorityBadge priority={selectedRequest.priority} />
              <p className="pt-1 font-semibold text-[#172524]">{selectedRequest.device_name}</p>
              <p className="text-[#7B8786]">{selectedRequest.location}</p>
              <p className="pt-0.5 text-[#7B8786]">
                Currently:{' '}
                <strong className="text-[#172524]">
                  {selectedRequest.technician_name || 'Unassigned'}
                </strong>
              </p>
            </div>

            <div className="mt-4">
              <p className="mb-2.5 text-[10px] font-bold tracking-wider text-[#909B99] uppercase">
                TECHNICIAN WORKLOAD
              </p>

              <div className="space-y-2.5">
                {technicians.map((tech) => {
                  const active = tech.id === pickedTechId;
                  const pct = Math.min(100, (tech.openCount / tech.capacity) * 100);
                  const busy = tech.openCount >= 6;
                  return (
                    <button
                      key={tech.id}
                      type="button"
                      onClick={() => setPickedTechId(tech.id)}
                      className={`w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[#73C7BD] bg-[#EFF9F7]'
                          : 'border-[#EAECE8] bg-white hover:border-[#D5DBD8]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar name={tech.full_name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-[#172524]">{tech.full_name}</p>
                          <p className="truncate text-[11px] text-[#7B8786]">{tech.specialization}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="flex-1">
                          <ProgressBar pct={pct} color={busy ? '#E59A24' : '#11958F'} height="h-1.5" />
                        </div>
                        <span className="text-[11px] font-bold text-[#172524]">
                          {tech.openCount}/{tech.capacity}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <Button
              type="button"
              className="mt-5 w-full"
              disabled={saving || !pickedTechId}
              onClick={handleConfirmAssign}
            >
              <Check className="h-4 w-4" />
              {saving ? 'Assigning...' : 'Confirm change'}
            </Button>
            <Button
              type="button"
              variant="dangerOutline"
              className="mt-2.5 w-full"
              onClick={() => setDeleteTarget(selectedRequest)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete request
            </Button>
          </Card>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteRequest}
        title="Delete repair request"
        subtitle={deleteTarget ? `${deleteTarget.request_code} · ${deleteTarget.problem_title}` : undefined}
        description="This request, along with its comments and attachments, will be permanently removed."
        loading={deleting}
      />
    </AppShell>
  );
}
