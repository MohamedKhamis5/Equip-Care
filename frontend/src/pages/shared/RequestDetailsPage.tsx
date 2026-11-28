import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Pencil, FileText, Download, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, CardHeader, ConfirmModal, Modal, PageHeader, SegmentedControl } from '../../components/ui/Primitives';
import { Avatar, PriorityBadge, StatusBadge } from '../../components/ui/Badges';
import { FormField, TextArea, TextInput } from '../../components/ui/FormFields';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { MaintenanceRequest, RequestAttachment, RequestUpdate } from '../../types';

interface RequestDetailsPayload {
  request: MaintenanceRequest;
  attachments: RequestAttachment[];
  updates: RequestUpdate[];
}

export function RequestDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, refreshSession } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState<RequestDetailsPayload | null>(null);
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Maintenance Staff Repair Update form state (P16)
  const [staffStatus, setStaffStatus] = useState<'Assigned' | 'In progress' | 'Completed'>('In progress');
  const [cause, setCause] = useState('');
  const [workDone, setWorkDone] = useState('');
  const [notes, setNotes] = useState('');
  const [repairCost, setRepairCost] = useState('');
  const [timeSpent, setTimeSpent] = useState('');
  const [finishDate, setFinishDate] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(() => {
    if (!id) return;
    api
      .get<RequestDetailsPayload>(`/requests/${id}`)
      .then((res) => {
        setData(res);
        const r = res.request;
        setStaffStatus(
          r.status === 'Completed' ? 'Completed' : r.status === 'Assigned' ? 'Assigned' : 'In progress'
        );
        setCause(r.cause || '');
        setWorkDone(r.work_done || '');
        setNotes(r.notes || '');
        setRepairCost(r.repair_cost ? String(r.repair_cost) : '');
        setTimeSpent(r.time_spent_hours ? String(r.time_spent_hours) : '');
        setFinishDate(r.finish_date || '');
      })
      .catch((err) => showToast(err.message, 'error'));
  }, [id, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !commentText.trim()) return;
    try {
      const res = await api.post<{ updates: RequestUpdate[] }>(`/requests/${id}/comments`, {
        message: commentText,
      });
      setData((prev) => (prev ? { ...prev, updates: res.updates } : prev));
      setCommentText('');
      setCommentOpen(false);
      showToast('Comment added.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to add comment', 'error');
    }
  };

  const handleStaffSave = async (nextStatusOverride?: 'Assigned' | 'In progress' | 'Completed') => {
    if (!id) return;
    setSaving(true);
    try {
      const statusToSave = nextStatusOverride || staffStatus;
      const res = await api.patch<{ message: string }>(`/requests/${id}/staff-update`, {
        status: statusToSave,
        cause,
        workDone,
        notes,
        repairCost: Number(repairCost) || 0,
        timeSpentHours: Number(timeSpent) || 0,
        finishDate,
      });
      await refreshSession();
      showToast(res.message);
      loadData();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save update', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRequest = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      const res = await api.delete<{ message: string }>(`/requests/${id}`);
      await refreshSession();
      showToast(res.message || 'Request deleted.');
      navigate('/requests');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete request', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (!data) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm text-[#7B8786]">Loading request details...</div>
      </AppShell>
    );
  }

  const { request: req, attachments, updates } = data;

  // --- MAINTENANCE STAFF VIEW (P16_REQ DETAILS&REPAIR UPDATE) ---
  if (user?.role === 'Maintenance Staff') {
    return (
      <AppShell>
        <PageHeader
          title={`${req.request_code} · ${req.problem_title}`}
          subtitle="Read the request and write your repair update."
          actions={
            <Button variant="outline" onClick={() => navigate('/staff/requests')}>
              Back to my requests
            </Button>
          }
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Column: Request Details & Attachments */}
          <div className="space-y-5 lg:col-span-5">
            <Card className="p-6">
              <CardHeader title="Request details" />
              <div className="mt-5 grid grid-cols-2 gap-y-4 gap-x-4 text-xs">
                <div>
                  <p className="text-[#7B8786]">Device</p>
                  <p className="mt-1 font-semibold text-[#172524]">{req.device_name}</p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Serial number</p>
                  <p className="mt-1 font-semibold text-[#172524]">{req.device_serial || '—'}</p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Location</p>
                  <p className="mt-1 font-semibold text-[#172524]">{req.location}</p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Submitted by</p>
                  <p className="mt-1 font-semibold text-[#172524]">
                    {req.requester_name} · {req.submitted_at}
                  </p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Priority</p>
                  <div className="mt-1">
                    <PriorityBadge priority={req.priority} />
                  </div>
                </div>
                <div>
                  <p className="text-[#7B8786]">Current status</p>
                  <div className="mt-1">
                    <StatusBadge status={req.status} />
                  </div>
                </div>
              </div>

              <div className="mt-5 border-t border-[#F0F2EF] pt-4">
                <p className="text-xs text-[#7B8786]">Problem</p>
                <p className="mt-1 text-[13px] leading-relaxed text-[#172524]">{req.problem_description}</p>
              </div>
            </Card>

            <Card className="p-6">
              <CardHeader title="Attachments" />
              <div className="mt-4 space-y-2">
                {attachments.length === 0 ? (
                  <p className="text-xs text-[#7B8786]">No files attached.</p>
                ) : (
                  attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between rounded-xl border border-[#EAECE8] px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F5F3] text-[#11958F]">
                          <FileText className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#172524]">{att.file_name}</p>
                          <p className="text-[11px] text-[#909B99]">{att.file_size_label}</p>
                        </div>
                      </div>
                      <a
                        href={att.file_path}
                        download={att.file_name}
                        className="rounded-lg p-1.5 text-[#7B8786] hover:bg-[#F1F3F2]"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>

          {/* Right Column: Repair Update Form */}
          <Card className="p-6 lg:col-span-7">
            <CardHeader title="Repair update" subtitle="The user and admin can see this." />

            <div className="mt-5 space-y-4">
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#172524]">Status</p>
                <SegmentedControl
                  value={staffStatus}
                  onChange={setStaffStatus}
                  options={[
                    { label: 'Assigned', value: 'Assigned' },
                    { label: 'In progress', value: 'In progress' },
                    { label: 'Completed', value: 'Completed' },
                  ]}
                />
              </div>

              <FormField label="Cause">
                <TextArea
                  rows={3}
                  placeholder="Root cause diagnosed..."
                  value={cause}
                  onChange={(e) => setCause(e.target.value)}
                />
              </FormField>

              <FormField label="Work done">
                <TextArea
                  rows={3}
                  placeholder="What did you do?"
                  value={workDone}
                  onChange={(e) => setWorkDone(e.target.value)}
                />
              </FormField>

              <FormField label="Notes">
                <TextArea
                  rows={2}
                  placeholder="Parts used or other notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </FormField>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField label="Repair cost">
                  <TextInput
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="$ 0.00"
                    value={repairCost}
                    onChange={(e) => setRepairCost(e.target.value)}
                  />
                </FormField>
                <FormField label="Time spent">
                  <TextInput
                    type="number"
                    min="0"
                    step="0.5"
                    placeholder="e.g. 2.5 hours"
                    value={timeSpent}
                    onChange={(e) => setTimeSpent(e.target.value)}
                  />
                </FormField>
                <FormField label="Finish date">
                  <TextInput
                    type="date"
                    value={finishDate}
                    onChange={(e) => setFinishDate(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#F0F2EF] pt-4">
                <Button type="button" variant="outline" disabled={saving} onClick={() => handleStaffSave()}>
                  Save update
                </Button>
                <Button
                  type="button"
                  disabled={saving}
                  onClick={() => handleStaffSave('Completed')}
                >
                  <Check className="h-4 w-4" />
                  Complete request
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </AppShell>
    );
  }

  // --- USER / ADMIN VIEW (P11_MY REQ DETAILS) ---
  const stepIndex =
    req.status === 'Completed' || req.status === 'Closed'
      ? 4
      : req.status === 'In progress'
        ? 3
        : req.status === 'Assigned'
          ? 2
          : 1;

  const steps = [
    { num: 1, title: 'Submitted', sub: `${req.submitted_at} · ${req.submitted_time}` },
    { num: 2, title: 'Assigned', sub: req.assigned_at || 'Pending technician' },
    { num: 3, title: 'In progress', sub: req.started_at || 'Pending start' },
    { num: 4, title: 'Completed', sub: req.completed_at || req.expected_date || 'Pending completion' },
  ];

  return (
    <AppShell>
      <PageHeader
        title="My Request Details"
        subtitle="See the progress of your request."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/requests')}>
              Back to requests
            </Button>
            <Button variant="outline" onClick={() => setCommentOpen(true)}>
              <Pencil className="h-3.5 w-3.5" />
              Add comment
            </Button>
            {user?.role === 'Admin' && (
              <Button variant="dangerOutline" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Delete request
              </Button>
            )}
          </>
        }
      />

      {/* Horizontal Stepper Card */}
      <Card className="mb-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-bold text-[#172524]">{req.problem_title}</h2>
            <p className="text-xs text-[#7B8786]">
              {req.device_name} · {req.location}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <PriorityBadge priority={req.priority} />
            <StatusBadge status={req.status} />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {steps.map((step, i) => {
            const done = step.num < stepIndex || (step.num === 4 && stepIndex === 4);
            const current = step.num === stepIndex && stepIndex < 4;
            return (
              <div key={step.num} className="relative">
                <div className="flex items-center">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      done
                        ? 'bg-[#11958F] text-white'
                        : current
                          ? 'border-2 border-[#11958F] bg-white text-[#11958F]'
                          : 'bg-[#ECEEEB] text-[#909B99]'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : step.num}
                  </span>
                  {i < steps.length - 1 && (
                    <div className={`ml-2 h-[2px] flex-1 ${step.num < stepIndex ? 'bg-[#11958F]' : 'bg-[#ECEEEB]'}`} />
                  )}
                </div>
                <p className={`mt-2.5 text-xs font-semibold ${done || current ? 'text-[#172524]' : 'text-[#909B99]'}`}>
                  {step.title}
                </p>
                <p className="mt-0.5 text-[11px] text-[#909B99]">{step.sub}</p>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Bottom 2 Columns */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="space-y-5 lg:col-span-7">
          <Card className="p-6">
            <CardHeader title="Request details" />
            <div className="mt-5 grid grid-cols-2 gap-y-4 gap-x-6 sm:grid-cols-3 text-xs">
              <div>
                <p className="text-[#7B8786]">Request ID</p>
                <p className="mt-1 font-semibold text-[#172524]">{req.request_code}</p>
              </div>
              <div>
                <p className="text-[#7B8786]">Submitted</p>
                <p className="mt-1 font-semibold text-[#172524]">{req.submitted_at}</p>
              </div>
              <div>
                <p className="text-[#7B8786]">Priority</p>
                <div className="mt-1">
                  <PriorityBadge priority={req.priority} />
                </div>
              </div>
              <div>
                <p className="text-[#7B8786]">Device</p>
                <p className="mt-1 font-semibold text-[#172524]">{req.device_name}</p>
              </div>
              <div>
                <p className="text-[#7B8786]">Location</p>
                <p className="mt-1 font-semibold text-[#172524]">{req.location}</p>
              </div>
              <div>
                <p className="text-[#7B8786]">Technician</p>
                {req.technician_name ? (
                  <div className="mt-1 flex items-center gap-2">
                    <Avatar name={req.technician_name} size="xs" />
                    <span className="font-semibold text-[#172524]">{req.technician_name}</span>
                  </div>
                ) : (
                  <p className="mt-1 text-[#909B99]">Unassigned</p>
                )}
              </div>
            </div>

            <div className="mt-5 border-t border-[#F0F2EF] pt-4">
              <p className="text-xs text-[#7B8786]">Problem</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#172524]">{req.problem_description}</p>
            </div>

            {req.status === 'Completed' && (req.work_done || req.repair_cost > 0) && (
              <div className="mt-4 rounded-xl border border-[#BFE5D9] bg-[#F2FBF7] p-4 text-xs">
                <p className="font-semibold text-[#087E78]">Recorded Repair Summary</p>
                {req.cause && <p className="mt-1 text-[#172524]">Cause: {req.cause}</p>}
                {req.work_done && <p className="mt-1 text-[#172524]">Work performed: {req.work_done}</p>}
                <p className="mt-1 text-[#52605E]">
                  Cost: ${Number(req.repair_cost).toLocaleString()} · Duration: {req.time_spent_hours} hrs
                </p>
              </div>
            )}
          </Card>

          <Card className="p-6">
            <CardHeader title="Attachments" />
            <div className="mt-4 space-y-2">
              {attachments.length === 0 ? (
                <p className="text-xs text-[#7B8786]">No files attached.</p>
              ) : (
                attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between rounded-xl border border-[#EAECE8] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#E8F5F3] text-[#11958F]">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#172524]">{att.file_name}</p>
                        <p className="text-[11px] text-[#909B99]">{att.file_size_label}</p>
                      </div>
                    </div>
                    <a
                      href={att.file_path}
                      download={att.file_name}
                      className="rounded-lg p-1.5 text-[#7B8786] hover:bg-[#F1F3F2]"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right Updates Timeline */}
        <Card className="p-6 lg:col-span-5">
          <CardHeader title="Updates" subtitle="Latest updates" />
          <div className="mt-5 space-y-5">
            {updates.map((u, idx) => (
              <div key={u.id} className="relative flex gap-3.5 pl-1">
                <div className="flex flex-col items-center">
                  <span
                    className={`mt-1 h-2.5 w-2.5 rounded-full ${
                      idx === 0 ? 'bg-[#11958F]' : 'bg-[#D5DBD8]'
                    }`}
                  />
                  {idx < updates.length - 1 && <span className="mt-1 w-px flex-1 bg-[#EAECE8]" />}
                </div>
                <div className="pb-2">
                  <p className="text-[11px] text-[#909B99]">{u.timestamp_label}</p>
                  <p className="mt-0.5 text-xs font-semibold text-[#172524]">{u.author_name}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#52605E]">{u.message}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Modal open={commentOpen} onClose={() => setCommentOpen(false)} title="Add comment">
        <form onSubmit={handleAddComment} className="space-y-4">
          <FormField label="Comment" required>
            <TextArea
              rows={3}
              required
              placeholder="Write a note or follow-up message..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCommentOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Post comment</Button>
          </div>
        </form>
      </Modal>
      <ConfirmModal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteRequest}
        title="Delete repair request"
        subtitle={`${req.request_code} · ${req.problem_title}`}
        description="This request, along with its comments and attachments, will be permanently removed."
        loading={deleting}
      />
    </AppShell>
  );
}
