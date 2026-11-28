import { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Upload, Eye, Download, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Modal, PageHeader, SearchInput, SelectFilter } from '../../components/ui/Primitives';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { UploadScanModal } from '../../components/shared/UploadScanModal';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Device, DeviceDocument } from '../../types';

const DOC_TYPES = ['Manual', 'Warranty', 'Invoice', 'Check', 'Repair record'];

export function DocumentsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [docType, setDocType] = useState('');
  const [deviceId, setDeviceId] = useState(searchParams.get('deviceId') || '');
  const [dateFilter, setDateFilter] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<DeviceDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [devices, setDevices] = useState<Device[]>([]);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DeviceDocument | null>(null);

  useEffect(() => {
    api.get<{ items: Device[] }>('/devices?limit=100').then((r) => setDevices(r.items)).catch(() => {});
  }, []);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        search,
        docType,
        deviceId,
        date: dateFilter,
        page: String(page),
        limit: '6',
      });
      const res = await api.get<{ items: DeviceDocument[]; total: number; totalPages: number }>(`/documents?${qs}`);
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [search, docType, deviceId, dateFilter, page]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const handleDelete = async (doc: DeviceDocument) => {
    if (!window.confirm(`Delete "${doc.file_name}"?`)) return;
    try {
      await api.delete(`/documents/${doc.id}`);
      showToast('Document deleted.');
      fetchDocuments();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete', 'error');
    }
  };

  const columns: TableColumn<DeviceDocument>[] = [
    {
      key: 'fileName',
      header: 'File name',
      render: (doc) => {
        const isWarranty = doc.doc_type === 'Warranty';
        return (
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${
                isWarranty ? 'bg-[#E6F6EE] text-[#138A5B]' : 'bg-[#FDECEB] text-[#C93B32]'
              }`}
            >
              PDF
            </span>
            <span className="font-semibold text-[#172524]">{doc.file_name}</span>
          </div>
        );
      },
    },
    {
      key: 'docType',
      header: 'Type',
      render: (doc) => (
        <span className="inline-flex rounded-md bg-[#F1F3F2] px-2.5 py-0.5 text-[11px] font-medium text-[#52605E]">
          {doc.doc_type}
        </span>
      ),
    },
    {
      key: 'uploaded',
      header: 'Uploaded',
      render: (doc) => <span className="text-xs text-[#52605E]">{doc.uploaded_at}</span>,
    },
    {
      key: 'device',
      header: 'Device',
      render: (doc) =>
        doc.device_id && doc.device_name ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/devices/${doc.device_id}`);
            }}
            className="text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
          >
            {doc.device_name}
          </button>
        ) : (
          <span className="text-xs text-[#909B99]">Unlinked</span>
        ),
    },
    {
      key: 'size',
      header: 'Size',
      render: (doc) => <span className="text-xs text-[#52605E]">{doc.file_size_label}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (doc) => (
        <div className="inline-flex items-center gap-1.5 text-[#7B8786]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewDoc(doc);
            }}
            className="rounded-md p-1.5 hover:bg-[#F1F3F2] hover:text-[#172524] cursor-pointer"
            title="Preview"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <a
            href={api.downloadUrl(`/documents/${doc.id}/download`)}
            onClick={(e) => e.stopPropagation()}
            className="rounded-md p-1.5 hover:bg-[#F1F3F2] hover:text-[#172524]"
            title="Download"
          >
            <Download className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleDelete(doc);
            }}
            className="rounded-md p-1.5 hover:bg-[#FEF2F2] hover:text-[#C93B32] cursor-pointer"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Documents"
        subtitle="All files for your devices."
        actions={
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="h-4 w-4" />
            Upload document
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search documents.."
          className="w-full sm:w-64"
        />
        <SelectFilter
          value={docType}
          onChange={(v) => {
            setDocType(v);
            setPage(1);
          }}
          placeholder="All file types"
          options={DOC_TYPES.map((t) => ({ label: t, value: t }))}
        />
        <SelectFilter
          value={deviceId}
          onChange={(v) => {
            setDeviceId(v);
            setPage(1);
          }}
          placeholder="All devices"
          options={devices.map((d) => ({ label: d.name, value: String(d.id) }))}
        />
        <SelectFilter
          value={dateFilter}
          onChange={(v) => {
            setDateFilter(v);
            setPage(1);
          }}
          placeholder="Date uploaded"
          options={[
            { label: '2025', value: '2025' },
            { label: '2023', value: '2023' },
            { label: 'Apr 2025', value: 'Apr' },
            { label: 'Mar 2025', value: 'Mar' },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(d) => d.id}
        loading={loading}
        headerLeft={
          <span>
            <strong className="text-[#172524]">{total}</strong> files
          </span>
        }
        onRowClick={(d) => setPreviewDoc(d)}
        pagination={{
          page,
          totalPages,
          totalItems: total,
          pageSize: 6,
          onPageChange: setPage,
        }}
      />

      <UploadScanModal open={uploadOpen} onClose={() => setUploadOpen(false)} />

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.file_name || 'Document preview'}
        subtitle={`${previewDoc?.doc_type || ''} · ${previewDoc?.file_size_label || ''}`}
        maxWidth="max-w-2xl"
      >
        {previewDoc && (
          <div className="space-y-4">
            <div className="h-[60vh] max-h-[420px] w-full overflow-hidden rounded-xl border border-[#EAECE8] bg-[#F7F8F5]">
              {previewDoc.mime_type?.startsWith('image/') ? (
                <img src={previewDoc.file_path} alt={previewDoc.file_name} className="h-full w-full object-contain" />
              ) : (
                <iframe src={previewDoc.file_path} title={previewDoc.file_name} className="h-full w-full" />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setPreviewDoc(null)}>
                Close
              </Button>
              <a
                href={api.downloadUrl(`/documents/${previewDoc.id}/download`)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#11958F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0D7F7A]"
              >
                <Download className="h-3.5 w-3.5" />
                Download file
              </a>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
