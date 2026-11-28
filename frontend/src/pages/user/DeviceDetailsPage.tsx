import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Pencil,
  History,
  Wrench,
  MapPin,
  Monitor,
  Clock,
  CheckCircle2,
  FileText,
  Download,
  ChevronRight,
  Share2,
  Copy,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, CardHeader, Modal, PageHeader, ProgressBar } from '../../components/ui/Primitives';
import { CodeBadge, StatusBadge } from '../../components/ui/Badges';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Device, DeviceDocument, DevicePassport, RecommendationAnalysis, RepairHistoryItem } from '../../types';

interface DeviceDetailsResponse {
  device: Device;
  passport: DevicePassport;
  documents: DeviceDocument[];
  history: RepairHistoryItem[];
  recommendation: RecommendationAnalysis;
}

function formatMonthDay(dateStr: string) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) {
    const parts = dateStr.replace(',', '').split(' ');
    return { month: (parts[0] || '').toUpperCase(), day: parts[1] || '' };
  }
  return {
    month: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    day: d.toLocaleDateString('en-US', { day: '2-digit' }),
  };
}

export function DeviceDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [data, setData] = useState<DeviceDetailsResponse | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareExpires, setShareExpires] = useState('');

  useEffect(() => {
    if (!id) return;
    api
      .get<DeviceDetailsResponse>(`/devices/${id}`)
      .then(setData)
      .catch((err) => showToast(err.message, 'error'));
  }, [id, showToast]);

  const handleGenerateShareLink = async () => {
    if (!id) return;
    try {
      const res = await api.post<{ sharePath: string; expiresAt: string }>(`/devices/${id}/passport/share`, {
        ttlHours: 48,
      });
      setShareUrl(`${window.location.origin}${res.sharePath}`);
      setShareExpires(new Date(res.expiresAt).toLocaleString());
      setShareOpen(true);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Unable to generate share link', 'error');
    }
  };

  if (!data) {
    return (
      <AppShell>
        <div className="py-12 text-center text-sm text-[#7B8786]">Loading device details...</div>
      </AppShell>
    );
  }

  const { device, documents, history, recommendation } = data;
  const formattedPurchase = device.purchase_date
    ? new Date(device.purchase_date).toLocaleDateString('en-US', { month: 'long', day: '2-digit', year: 'numeric' })
    : '—';
  const formattedWarranty = device.warranty_ends
    ? new Date(device.warranty_ends).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
    : 'Not recorded';

  return (
    <AppShell>
      <PageHeader
        title="Device Details"
        subtitle="All information about this device."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate(`/devices/${device.id}/edit`)}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button variant="outline" onClick={() => navigate(`/repair-history?deviceId=${device.id}`)}>
              <History className="h-3.5 w-3.5" />
              Repair History
            </Button>
            <Button variant="outline" onClick={() => navigate(`/repair-or-replace?deviceId=${device.id}`)}>
              <Wrench className="h-3.5 w-3.5" />
              Repair or Replace
            </Button>
            <Button onClick={() => navigate(`/requests/new?deviceId=${device.id}`)}>
              <Wrench className="h-3.5 w-3.5" />
              Report a problem
            </Button>
          </>
        }
      />

      {/* Device Top Summary Banner */}
      <Card className="mb-5 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={device.status} />
              <CodeBadge code={device.device_code} />
            </div>
            <h2 className="mt-3 font-display text-[22px] font-bold text-[#172524]">{device.name}</h2>
            <p className="mt-0.5 text-xs text-[#7B8786]">{device.subtitle}</p>
            <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-[#7B8786]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" /> {device.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Monitor className="h-3.5 w-3.5" /> {device.category}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> Added {formattedPurchase}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={api.downloadUrl(`/devices/${device.id}/passport/pdf`)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAECE8] bg-white px-3 py-1.5 text-xs font-semibold text-[#087E78] hover:bg-[#F7F8F5]"
            >
              <Download className="h-3.5 w-3.5" />
              Device Passport PDF
            </a>
            <Button type="button" variant="outline" size="sm" onClick={handleGenerateShareLink}>
              <Share2 className="h-3.5 w-3.5" />
              Share
            </Button>
          </div>
        </div>
      </Card>

      {/* Middle Row: Device Information + Warranty */}
      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-8">
          <CardHeader title="Device information" />
          <div className="mt-5 grid grid-cols-2 gap-y-5 gap-x-6 sm:grid-cols-3">
            <div>
              <p className="text-[11px] text-[#7B8786]">Manufacturer</p>
              <p className="mt-1 text-[13px] font-semibold text-[#172524]">{device.brand || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#7B8786]">Model</p>
              <p className="mt-1 text-[13px] font-semibold text-[#172524]">{device.model || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#7B8786]">Serial number</p>
              <p className="mt-1 text-[13px] font-semibold text-[#172524]">{device.serial_number || '—'}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#7B8786]">Condition</p>
              <p className="mt-1 text-[13px] font-semibold text-[#172524]">{device.condition}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#7B8786]">Purchase date</p>
              <p className="mt-1 text-[13px] font-semibold text-[#172524]">{formattedPurchase}</p>
            </div>
            <div>
              <p className="text-[11px] text-[#7B8786]">Purchase price</p>
              <p className="mt-1 text-[13px] font-semibold text-[#172524]">
                ${Number(device.purchase_price || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-4">
          <CardHeader title="Warranty" />
          <div className="mt-5">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className={`mt-0.5 h-4 w-4 shrink-0 ${recommendation.warrantyActive ? 'text-[#138A5B]' : 'text-[#909B99]'}`} />
              <div>
                <p className={`text-[13px] font-semibold ${recommendation.warrantyActive ? 'text-[#138A5B]' : 'text-[#52605E]'}`}>
                  {recommendation.warrantyActive ? 'Warranty active' : 'Warranty expired'}
                </p>
                <p className="text-xs text-[#7B8786]">Valid until {formattedWarranty}</p>
              </div>
            </div>

            <div className="mt-5">
              <ProgressBar pct={recommendation.warrantyElapsedPct} color="#11958F" height="h-1.5" />
              <div className="mt-2 flex items-center justify-between text-[11px] text-[#909B99]">
                <span>{recommendation.warrantyDaysRemaining} days remaining</span>
                <span>{recommendation.warrantyElapsedPct}% elapsed</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate(`/documents?deviceId=${device.id}`)}
              className="mt-5 inline-flex items-center gap-0.5 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
            >
              View certificate <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </Card>
      </div>

      {/* Bottom Row: Documents + Recent repairs */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-6">
          <CardHeader
            title="Documents"
            subtitle={`${documents.length} files`}
            action={
              <button
                type="button"
                onClick={() => navigate(`/documents?deviceId=${device.id}`)}
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
              >
                View all <ChevronRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="mt-4 divide-y divide-[#F0F2EF]">
            {documents.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#7B8786]">No documents linked to this device.</p>
            ) : (
              documents.slice(0, 4).map((doc) => (
                <div key={doc.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F1F5F3] text-[#11958F]">
                      {doc.doc_type === 'Warranty' ? <CheckCircle2 className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-[#172524]">{doc.file_name}</p>
                      <p className="text-[11px] text-[#909B99]">
                        PDF · {doc.file_size_label}
                      </p>
                    </div>
                  </div>
                  <a
                    href={api.downloadUrl(`/documents/${doc.id}/download`)}
                    className="rounded-lg p-1.5 text-[#7B8786] hover:bg-[#F1F3F2] hover:text-[#172524]"
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="p-6">
          <CardHeader
            title="Recent repairs"
            subtitle="Latest repairs"
            action={
              <button
                type="button"
                onClick={() => navigate(`/repair-history?deviceId=${device.id}`)}
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
              >
                Full history <ChevronRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="mt-4 divide-y divide-[#F0F2EF]">
            {history.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#7B8786]">No repairs recorded yet.</p>
            ) : (
              history.slice(0, 3).map((item) => {
                const { month, day } = formatMonthDay(item.maintenance_date);
                return (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-4">
                      <div className="w-10 text-[10px] font-semibold uppercase leading-tight text-[#909B99]">
                        <div>{month}</div>
                        <div className="text-xs text-[#7B8786]">{day}</div>
                      </div>
                      <div>
                        <p className="text-[13px] font-semibold text-[#172524]">{item.repair_done}</p>
                        <p className="text-[11px] text-[#909B99]">Completed by {item.technician_name}</p>
                      </div>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Expirable Share Link Modal (REQ-35) */}
      <Modal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Share Device Passport"
        subtitle={`Protected by an expirable HMAC token hash (valid until ${shareExpires})`}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-[#EAECE8] bg-[#F7F8F5] px-3 py-2 text-xs text-[#172524]">
            <span className="flex-1 truncate font-mono">{shareUrl}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(shareUrl);
                showToast('Share link copied to clipboard.');
              }}
              className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-[#087E78] border border-[#EAECE8] hover:bg-[#E8F5F3] cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 inline mr-1" />
              Copy
            </button>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShareOpen(false)}>
              Close
            </Button>
            <Button onClick={() => window.open(shareUrl, '_blank')}>Open Shared Passport</Button>
          </div>
        </div>
      </Modal>
    </AppShell>
  );
}
