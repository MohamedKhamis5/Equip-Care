import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Monitor } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, PageHeader } from '../../components/ui/Primitives';
import { Avatar, StatusBadge } from '../../components/ui/Badges';
import { api } from '../../services/api';
import type { Device } from '../../types';

interface UserDevicesPayload {
  user: { id: number; full_name: string; email: string; role: string };
  devices: Device[];
}

export function UserDevicesPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<UserDevicesPayload | null>(null);

  useEffect(() => {
    if (!id) return;
    api.get<UserDevicesPayload>(`/admin/users/${id}/devices`).then(setData).catch(() => {});
  }, [id]);

  return (
    <AppShell>
      <PageHeader
        title="Devices"
        subtitle={data ? `All devices registered by ${data.user.full_name}.` : 'User registered devices'}
        actions={
          <Button variant="outline" onClick={() => navigate('/admin/users')}>
            Back
          </Button>
        }
      />

      {data && (
        <>
          <Card className="mb-5 flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3.5 min-w-0">
              <Avatar name={data.user.full_name} size="md" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-[#172524]">{data.user.full_name}</p>
                <p className="truncate text-xs text-[#7B8786]">
                  {data.user.email} · {data.user.role}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-lg bg-[#F1F3F2] px-3 py-1 text-xs font-semibold text-[#52605E]">
              {data.devices.length} device{data.devices.length === 1 ? '' : 's'}
            </span>
          </Card>

          {data.devices.length === 0 ? (
            <Card className="p-8 text-center text-xs text-[#7B8786]">
              No devices registered by this user yet.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {data.devices.map((dev) => (
                <Card
                  key={dev.id}
                  className="p-5 transition-colors hover:border-[#BFE5D9] cursor-pointer"
                >
                  <div onClick={() => navigate(`/devices/${dev.id}`)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8F5F3] text-[#11958F]">
                          <Monitor className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="font-display text-sm font-bold text-[#172524]">{dev.name}</h3>
                          <p className="text-[11px] text-[#7B8786]">{dev.device_code}</p>
                        </div>
                      </div>
                      <StatusBadge status={dev.status} />
                    </div>

                    <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <p className="text-[11px] text-[#909B99]">Category</p>
                        <p className="mt-1 font-semibold text-[#172524]">{dev.category}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#909B99]">Location</p>
                        <p className="mt-1 font-semibold text-[#172524]">{dev.location}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-[#909B99]">Condition</p>
                        <p className="mt-1 font-semibold text-[#172524]">{dev.condition}</p>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-[#F0F2EF] pt-3 text-xs">
                      <p className="text-[11px] text-[#909B99]">Repairs</p>
                      <p className="mt-0.5 font-bold text-[#172524]">{dev.repair_count ?? 0}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
