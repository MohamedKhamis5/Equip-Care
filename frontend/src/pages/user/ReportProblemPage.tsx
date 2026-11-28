import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Monitor, ChevronDown } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, CardHeader, PageHeader } from '../../components/ui/Primitives';
import { StatusBadge } from '../../components/ui/Badges';
import { FileDropzone, FormField, SelectInput, TextArea, TextInput } from '../../components/ui/FormFields';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { Device, RequestPriority } from '../../types';

const PROBLEM_TYPES = [
  'Hardware',
  'Display / Electrical',
  'Cooling / Mechanical',
  'Heating Element',
  'Feed Assembly',
  'Preventive Maintenance',
  'Software / Firmware',
].map((t) => ({ label: t, value: t }));

export function ReportProblemPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { refreshSession } = useAuth();
  const { showToast } = useToast();

  const [devices, setDevices] = useState<Device[]>([]);
  const [deviceId, setDeviceId] = useState(searchParams.get('deviceId') || '');
  const [problemTitle, setProblemTitle] = useState('');
  const [problemType, setProblemType] = useState('');
  const [priority, setPriority] = useState<RequestPriority>('Medium');
  const [problemDescription, setProblemDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get<{ items: Device[] }>('/devices?limit=100').then((r) => {
      setDevices(r.items);
      if (!deviceId && r.items.length > 0) {
        setDeviceId(String(r.items[0].id));
      }
    });
  }, [deviceId]);

  const selectedDevice = devices.find((d) => String(d.id) === String(deviceId));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deviceId || !problemTitle.trim() || !problemDescription.trim()) {
      showToast('Please select a device and fill in the required problem fields.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('deviceId', deviceId);
      formData.append('problemTitle', problemTitle);
      formData.append('problemType', problemType || 'Hardware');
      formData.append('priority', priority);
      formData.append('problemDescription', problemDescription);
      if (selectedDevice) formData.append('location', selectedDevice.location);
      for (const f of files) {
        formData.append('attachments', f);
      }

      const res = await api.post<{ request: { id: number; request_code: string } }>('/requests', formData);
      await refreshSession();
      showToast(`Request ${res.request.request_code} submitted!`);
      navigate(`/requests/${res.request.id}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to submit request', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <form onSubmit={handleSubmit}>
        <PageHeader
          title="Report a problem"
          subtitle="Tell us what is wrong with the device."
          actions={
            <>
              <Button type="button" variant="outline" onClick={() => navigate('/requests')}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit request'}
              </Button>
            </>
          }
        />

        <div className="space-y-5">
          {/* Card 1: Device Selection */}
          <Card className="p-6">
            <CardHeader title="Device" subtitle="Choose the device." />
            <div className="mt-4">
              <FormField label="Select device" required>
                <div className="relative flex items-center justify-between rounded-xl border border-[#E2E5E1] bg-white px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8F5F3] text-[#11958F]">
                      <Monitor className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-[#172524]">
                        {selectedDevice ? selectedDevice.name : 'Choose a device'}
                      </p>
                      <p className="text-[11px] text-[#7B8786]">
                        {selectedDevice ? `${selectedDevice.device_code} · ${selectedDevice.location}` : 'Select from your devices'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {selectedDevice && <StatusBadge status={selectedDevice.status} />}
                    <ChevronDown className="h-4 w-4 text-[#7B8786]" />
                  </div>
                  <select
                    value={deviceId}
                    onChange={(e) => setDeviceId(e.target.value)}
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  >
                    {devices.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.device_code} · {d.location})
                      </option>
                    ))}
                  </select>
                </div>
              </FormField>
            </div>
          </Card>

          {/* Card 2: Problem Details */}
          <Card className="p-6">
            <CardHeader title="Problem details" subtitle="Describe the problem." />
            <div className="mt-5 space-y-4">
              <FormField label="Problem title" required>
                <TextInput
                  placeholder="Short title"
                  value={problemTitle}
                  onChange={(e) => setProblemTitle(e.target.value)}
                  required
                />
              </FormField>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Type of problem" required>
                  <SelectInput
                    placeholder="Select category"
                    options={PROBLEM_TYPES}
                    value={problemType}
                    onChange={(e) => setProblemType(e.target.value)}
                  />
                </FormField>

                <FormField label="Priority" required>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        { value: 'Low', dot: 'bg-[#138A5B]', activeCls: 'border-[#138A5B] bg-[#F2FBF7]' },
                        { value: 'Medium', dot: 'bg-[#E59A24]', activeCls: 'border-[#E59A24] bg-[#FEF9EC]' },
                        { value: 'High', dot: 'bg-[#E04F44]', activeCls: 'border-[#E04F44] bg-[#FEF2F2]' },
                      ] as const
                    ).map((opt) => {
                      const active = priority === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setPriority(opt.value)}
                          className={`flex h-10 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? `${opt.activeCls} text-[#172524]`
                              : 'border-[#E2E5E1] bg-white text-[#52605E] hover:bg-[#FAFBF9]'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${opt.dot}`} />
                          {opt.value}
                        </button>
                      );
                    })}
                  </div>
                </FormField>
              </div>

              <FormField label="Problem description" required>
                <TextArea
                  rows={4}
                  placeholder="What is wrong? When did it start?"
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                  required
                />
              </FormField>
            </div>
          </Card>

          {/* Card 3: Attachments */}
          <Card className="p-6">
            <CardHeader title="Attachments" subtitle="Add photos or files." />
            <div className="mt-4">
              <FileDropzone
                multiple
                onFilesSelected={setFiles}
                selectedNames={files.map((f) => f.name)}
                helperText="Photos or PDF files, up to 10 MB"
              />
            </div>
          </Card>
        </div>
      </form>
    </AppShell>
  );
}
