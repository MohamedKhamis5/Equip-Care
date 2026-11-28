import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Check, Pencil, AlertTriangle } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, PageHeader } from '../../components/ui/Primitives';
import { FormField, SelectInput, TextInput } from '../../components/ui/FormFields';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Device, DeviceDocument } from '../../types';

export function CheckScannedDocPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [doc, setDoc] = useState<DeviceDocument | null>((location.state as { document?: DeviceDocument })?.document || null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [editable, setEditable] = useState(true);
  const [saving, setSaving] = useState(false);

  // Extracted form fields matching P8_CHECK SCANNED DOCUMENT
  const [docType, setDocType] = useState('Invoice');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [supplier, setSupplier] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [warrantyEnds, setWarrantyEnds] = useState('');

  useEffect(() => {
    api.get<{ items: Device[] }>('/devices?limit=100').then((r) => setDevices(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    api.get<{ document: DeviceDocument }>(`/documents/${id}`).then(({ document }) => {
      setDoc(document);
      setDocType(document.doc_type || 'Invoice');
      setInvoiceNumber(document.invoice_number || '');
      setSupplier(document.supplier || '');
      setInvoiceDate(document.invoice_date || '');
      setTotalAmount(document.total_amount || '');
      setSerialNumber(document.extracted_serial || '');
      setDeviceId(document.device_id ? String(document.device_id) : '');
      setWarrantyEnds(document.extracted_warranty_ends || '');
    });
  }, [id]);

  const missingCount = [
    invoiceNumber,
    supplier,
    invoiceDate,
    totalAmount,
    serialNumber,
    deviceId,
    warrantyEnds,
  ].filter((v) => !v || v.trim() === '').length;

  const foundFieldsCount = 8 - missingCount;

  const handleConfirm = async () => {
    if (!id) return;
    setSaving(true);
    try {
      await api.post(`/documents/${id}/confirm`, {
        docType,
        invoiceNumber,
        supplier,
        invoiceDate,
        totalAmount,
        serialNumber,
        deviceId: deviceId || null,
        warrantyEnds,
      });
      showToast('Document information confirmed and saved!');
      navigate('/documents');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save document', 'error');
    } finally {
      setSaving(false);
    }
  };

  const isImage = doc?.mime_type?.startsWith('image/');

  return (
    <AppShell>
      <PageHeader
        title="Check scanned document"
        subtitle="Check the information below, then save."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/documents')}>
              Cancel
            </Button>
            <Button onClick={handleConfirm} disabled={saving}>
              <Check className="h-4 w-4" />
              {saving ? 'Saving...' : 'Confirm & save'}
            </Button>
          </>
        }
      />

      {/* Green Scan Finished Banner */}
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-[#BFE5D9] bg-[#E8F6EE] px-4 py-3 text-xs text-[#138A5B]">
        <Check className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">Scan finished</p>
          <p className="mt-0.5 text-[#3B7C61]">
            We found {foundFieldsCount} fields. Please check the highlighted ones.
          </p>
        </div>
      </div>

      {/* 2-Column Preview + Extracted Form */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left Document Preview */}
        <Card className="overflow-hidden lg:col-span-6">
          <div className="border-b border-[#EAECE8] px-5 py-3.5">
            <p className="text-[13px] font-semibold text-[#172524]">{doc?.file_name || 'Document'}</p>
            <p className="text-[11px] text-[#7B8786]">Page 1 of 1</p>
          </div>
          <div className="flex min-h-[280px] sm:min-h-[420px] items-center justify-center bg-[#ECEEEB] p-3 sm:p-6">
            {doc?.file_path ? (
              isImage ? (
                <img
                  src={doc.file_path}
                  alt={doc.file_name}
                  className="max-h-[300px] sm:max-h-[400px] w-auto max-w-full rounded-md bg-white shadow-sm"
                />
              ) : (
                <iframe
                  src={doc.file_path}
                  title={doc.file_name}
                  className="h-[300px] sm:h-[400px] w-full rounded-md bg-white shadow-sm"
                />
              )
            ) : (
              <div className="text-xs text-[#7B8786]">Preview loading...</div>
            )}
          </div>
        </Card>

        {/* Right Extracted Information Form */}
        <Card className="p-6 lg:col-span-6">
          <div className="mb-5 flex items-start justify-between">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-[#172524]">Information found</h3>
              <p className="mt-0.5 text-xs text-[#7B8786]">Fix anything that is wrong.</p>
            </div>
            <button
              type="button"
              onClick={() => setEditable((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#11958F] hover:underline cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              {editable ? 'Lock' : 'Edit'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Document type">
              <SelectInput
                disabled={!editable}
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                options={[
                  { label: 'Purchase invoice', value: 'Invoice' },
                  { label: 'Warranty certificate', value: 'Warranty' },
                  { label: 'User manual', value: 'Manual' },
                  { label: 'Safety check', value: 'Check' },
                  { label: 'Repair record', value: 'Repair record' },
                ]}
              />
            </FormField>

            <FormField label="Invoice number">
              <TextInput
                disabled={!editable}
                highlighted={!invoiceNumber}
                placeholder="Not found"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
              />
            </FormField>

            <FormField label="Supplier">
              <TextInput
                disabled={!editable}
                highlighted={!supplier}
                placeholder="Not found"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
              />
            </FormField>

            <FormField label="Invoice date">
              <TextInput
                disabled={!editable}
                highlighted={!invoiceDate}
                placeholder="Not found"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
              />
            </FormField>

            <FormField label="Total amount">
              <TextInput
                disabled={!editable}
                highlighted={!totalAmount}
                placeholder="Not found"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
              />
            </FormField>

            <FormField label="Serial number">
              <TextInput
                disabled={!editable}
                highlighted={!serialNumber}
                placeholder="Not found"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
              />
            </FormField>

            <FormField label="Device">
              <SelectInput
                disabled={!editable}
                placeholder="Select matching device"
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                options={devices.map((d) => ({ label: `${d.name} (${d.device_code})`, value: String(d.id) }))}
              />
            </FormField>

            <FormField
              label="Warranty ends"
              hint={!warrantyEnds ? '⚠ Missing. Please add it.' : undefined}
            >
              <TextInput
                disabled={!editable}
                highlighted={!warrantyEnds}
                placeholder="Not found"
                value={warrantyEnds}
                onChange={(e) => setWarrantyEnds(e.target.value)}
              />
            </FormField>
          </div>

          {missingCount > 0 && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#F5DFB0] bg-[#FEF7E6] px-4 py-3 text-xs text-[#9C5C0E]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#D98218]" />
              <div>
                <p className="font-semibold">Please check</p>
                <p className="mt-0.5">Highlighted fields are unclear or missing.</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
