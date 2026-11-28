import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  Button,
  Card,
  CardHeader,
  ConfirmModal,
  Modal,
  PageHeader,
  SearchInput,
  SegmentedStatStrip,
  SelectFilter,
} from '../../components/ui/Primitives';
import { PriorityBadge, StatusBadge } from '../../components/ui/Badges';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { FormField, SelectInput, TextArea, TextInput } from '../../components/ui/FormFields';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { RequestPriority, SystemProblem } from '../../types';

interface SystemProblemsResponse {
  kpis: {
    notFixed: number;
    highPriority: number;
    fixedThisWeek: number;
    avgFixTime: string;
  };
  items: SystemProblem[];
  categories: string[];
}

export function SystemProblemsPage() {
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [status, setStatus] = useState('');

  const [data, setData] = useState<SystemProblemsResponse>({
    kpis: { notFixed: 0, highPriority: 0, fixedThisWeek: 0, avgFixTime: '2.1 days' },
    items: [],
    categories: [],
  });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [newCategory, setNewCategory] = useState('Device');
  const [newPriority, setNewPriority] = useState<RequestPriority>('Medium');
  const [deleteTarget, setDeleteTarget] = useState<SystemProblem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchProblems = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ search, category, priority, status });
      const res = await api.get<SystemProblemsResponse>(`/admin/system-problems?${qs}`);
      setData(res);
      if (res.items.length > 0 && !res.items.some((p) => p.id === selectedId)) {
        setSelectedId(res.items[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [search, category, priority, status, selectedId]);

  useEffect(() => {
    fetchProblems();
  }, [fetchProblems]);

  const selectedProblem = data.items.find((p) => p.id === selectedId) || data.items[0] || null;

  const handleUpdateStatus = async (nextStatus: SystemProblem['status']) => {
    if (!selectedProblem) return;
    try {
      const res = await api.patch<{ problem: SystemProblem; message: string }>(
        `/admin/system-problems/${selectedProblem.id}`,
        { status: nextStatus }
      );
      showToast(res.message);
      fetchProblems();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  const handleAddProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/system-problems', {
        title,
        description,
        category: newCategory,
        priority: newPriority,
      });
      setTitle('');
      setDescription('');
      setAddOpen(false);
      showToast('System problem logged.');
      fetchProblems();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to add problem', 'error');
    }
  };

  const handleDeleteProblem = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete<{ message: string }>(`/admin/system-problems/${deleteTarget.id}`);
      setDeleteTarget(null);
      if (selectedId === deleteTarget.id) setSelectedId(null);
      showToast(res.message || 'Problem deleted.');
      fetchProblems();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete problem', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns: TableColumn<SystemProblem>[] = [
    {
      key: 'problem',
      header: 'Problem',
      render: (p) => (
        <div>
          <p className="font-semibold text-[#172524]">{p.title}</p>
          <p className="text-[11px] text-[#909B99]">{p.problem_code}</p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (p) => <span className="text-xs text-[#52605E]">{p.category}</span>,
    },
    {
      key: 'reported',
      header: 'Reported',
      render: (p) => <span className="text-xs text-[#52605E]">{p.reported_at}</span>,
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (p) => <PriorityBadge priority={p.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <StatusBadge status={p.status} />,
    },
    {
      key: 'source',
      header: 'Source',
      render: (p) => <span className="text-xs text-[#52605E]">{p.source}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) =>
        p.status === 'Fixed' || p.status === 'Closed' ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDeleteTarget(p);
            }}
            className="rounded-md p-1 text-[#909B99] hover:bg-[#FEF2F2] hover:text-[#C93B32] cursor-pointer"
            title="Delete fixed problem"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        ) : null,
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="System problems"
        subtitle="Problems found in the EquipCare website."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add problem
          </Button>
        }
      />

      <SegmentedStatStrip
        items={[
          { label: 'Not fixed', value: data.kpis.notFixed, subtext: 'Need attention' },
          { label: 'High priority', value: data.kpis.highPriority, subtext: 'Not fixed' },
          { label: 'Fixed this week', value: data.kpis.fixedThisWeek, subtext: 'Fixed or closed' },
          { label: 'Average fix time', value: data.kpis.avgFixTime, subtext: 'Last 30 days' },
        ]}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search problems.."
          className="w-full sm:w-64"
        />
        <SelectFilter
          value={category}
          onChange={setCategory}
          placeholder="All categories"
          options={data.categories.map((c) => ({ label: c, value: c }))}
        />
        <SelectFilter
          value={priority}
          onChange={setPriority}
          placeholder="All priorities"
          options={['High', 'Medium', 'Low'].map((p) => ({ label: p, value: p }))}
        />
        <SelectFilter
          value={status}
          onChange={setStatus}
          placeholder="All statuses"
          options={['Open', 'Checking', 'Working on it', 'Fixed', 'Closed'].map((s) => ({ label: s, value: s }))}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8">
          <DataTable
            columns={columns}
            data={data.items}
            rowKey={(p) => p.id}
            loading={loading}
            selectedRowKey={selectedProblem?.id}
            rowClassName={(p) =>
              p.status !== 'Fixed' && p.status !== 'Closed' ? 'bg-[#FEF9EC]/75 hover:bg-[#FEF4DB]' : 'hover:bg-[#FAFBF9]'
            }
            onRowClick={(p) => setSelectedId(p.id)}
          />
        </div>

        {/* Right Problem Details Inspector */}
        {selectedProblem && (
          <Card className="p-5 sm:p-6 lg:col-span-4">
            <CardHeader title="Problem details" subtitle={selectedProblem.problem_code} />

            <div className="mt-5">
              <h3 className="font-display text-sm font-bold text-[#172524]">{selectedProblem.title}</h3>
              <div className="mt-2 flex items-center gap-2.5">
                <PriorityBadge priority={selectedProblem.priority} />
                <StatusBadge status={selectedProblem.status} />
              </div>

              <p className="mt-4 border-t border-[#F0F2EF] pt-4 text-xs leading-relaxed text-[#52605E]">
                {selectedProblem.description}
              </p>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-[#F0F2EF] pt-4 text-xs">
                <div>
                  <p className="text-[11px] text-[#909B99]">Category</p>
                  <p className="mt-1 font-semibold text-[#172524]">{selectedProblem.category}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#909B99]">Reported</p>
                  <p className="mt-1 font-semibold text-[#172524]">{selectedProblem.reported_at}</p>
                </div>
                <div>
                  <p className="text-[11px] text-[#909B99]">Source</p>
                  <p className="mt-1 font-semibold text-[#172524]">{selectedProblem.source}</p>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-2.5">
                <Button variant="outline" size="sm" onClick={() => handleUpdateStatus('Checking')}>
                  Check
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleUpdateStatus('Working on it')}>
                  Start work
                </Button>
                <Button size="sm" onClick={() => handleUpdateStatus('Fixed')}>
                  Mark fixed
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleUpdateStatus('Closed')}>
                  Close
                </Button>
              </div>

              {(selectedProblem.status === 'Fixed' || selectedProblem.status === 'Closed') && (
                <Button
                  type="button"
                  variant="dangerOutline"
                  size="sm"
                  className="mt-3 w-full"
                  onClick={() => setDeleteTarget(selectedProblem)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete problem
                </Button>
              )}
            </div>
          </Card>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteProblem}
        title="Delete system problem"
        subtitle={deleteTarget ? `${deleteTarget.problem_code} · ${deleteTarget.title}` : undefined}
        description="This fixed problem will be permanently removed from the system problems log."
        loading={deleting}
      />

      {/* Add Problem Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add system problem">
        <form onSubmit={handleAddProblem} className="space-y-4">
          <FormField label="Problem title" required>
            <TextInput required placeholder="Short summary of the bug" value={title} onChange={(e) => setTitle(e.target.value)} />
          </FormField>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Category">
              <SelectInput
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                options={['Login', 'Scanner', 'Notifications', 'Documents', 'Reports', 'Device'].map((c) => ({
                  label: c,
                  value: c,
                }))}
              />
            </FormField>
            <FormField label="Priority">
              <SelectInput
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as RequestPriority)}
                options={['High', 'Medium', 'Low'].map((p) => ({ label: p, value: p }))}
              />
            </FormField>
          </div>
          <FormField label="Description" required>
            <TextArea required rows={3} placeholder="Details..." value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Log problem</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
