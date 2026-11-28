import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ShieldCheck, FileText } from 'lucide-react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Card } from '../../components/ui/Primitives';
import { CodeBadge, StatusBadge } from '../../components/ui/Badges';
import { api } from '../../services/api';
import type { Device, DeviceDocument, DevicePassport, RecommendationAnalysis, RepairHistoryItem } from '../../types';

interface SharedPayload {
  device: Device;
  passport: DevicePassport;
  documents: DeviceDocument[];
  history: RepairHistoryItem[];
  recommendation: RecommendationAnalysis;
}

export function SharedPassportPage() {
  const { token } = useParams();
  const [data, setData] = useState<SharedPayload | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    api
      .get<SharedPayload>(`/devices/shared/${token}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [token]);

  return (
    <div className="min-h-screen bg-[#F7F8F5] px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BrandLogo size="md" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F5F3] px-3 py-1 text-xs font-semibold text-[#087E78]">
            <ShieldCheck className="h-3.5 w-3.5" /> Verified Device Passport
          </span>
        </div>

        {error ? (
          <Card className="p-8 text-center">
            <h2 className="font-display text-lg font-bold text-[#C93B32]">Link Unavailable</h2>
            <p className="mt-1 text-sm text-[#52605E]">{error}</p>
          </Card>
        ) : !data ? (
          <Card className="p-8 text-center text-sm text-[#7B8786]">Verifying passport token...</Card>
        ) : (
          <>
            <Card className="p-6">
              <div className="flex items-center gap-2">
                <StatusBadge status={data.device.status} />
                <CodeBadge code={data.device.device_code} />
                <CodeBadge code={data.passport.passport_code} />
              </div>
              <h1 className="mt-3 font-display text-2xl font-bold text-[#172524]">{data.device.name}</h1>
              <p className="text-xs text-[#7B8786]">{data.device.subtitle}</p>

              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-[#EAECE8] pt-4 text-xs sm:grid-cols-3">
                <div>
                  <p className="text-[#7B8786]">Manufacturer</p>
                  <p className="mt-1 font-semibold">{data.device.brand || '—'}</p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Model</p>
                  <p className="mt-1 font-semibold">{data.device.model || '—'}</p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Serial</p>
                  <p className="mt-1 font-semibold">{data.device.serial_number || '—'}</p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Location</p>
                  <p className="mt-1 font-semibold">{data.device.location}</p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Warranty Ends</p>
                  <p className="mt-1 font-semibold">{data.device.warranty_ends || '—'}</p>
                </div>
                <div>
                  <p className="text-[#7B8786]">Recommendation</p>
                  <div className="mt-1">
                    <StatusBadge status={data.recommendation.decision} />
                  </div>
                </div>
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="font-display text-sm font-bold text-[#172524]">
                Maintenance History ({data.history.length})
              </h3>
              <div className="mt-3 divide-y divide-[#F0F2EF] text-xs">
                {data.history.map((h) => (
                  <div key={h.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-[#172524]">{h.repair_done}</p>
                      <p className="text-[#7B8786]">
                        {h.maintenance_date} · {h.technician_name}
                      </p>
                    </div>
                    <span className="font-semibold text-[#172524]">${Number(h.repair_cost).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <h3 className="font-display text-sm font-bold text-[#172524]">
                Documents ({data.documents.length})
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                {data.documents.map((d) => (
                  <div key={d.id} className="flex items-center gap-2 text-[#43504F]">
                    <FileText className="h-3.5 w-3.5 text-[#11958F]" />
                    <span className="font-medium">{d.file_name}</span>
                    <span className="text-[#909B99]">({d.doc_type})</span>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
