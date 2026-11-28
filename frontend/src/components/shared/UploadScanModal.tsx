import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ScanLine } from 'lucide-react';
import { Button, Modal } from '../ui/Primitives';
import { FileDropzone } from '../ui/FormFields';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';

/**
 * Reusable modal that uploads a receipt/warranty/document, triggers Tesseract.js OCR,
 * and navigates to P8 Check Scanned Document review screen.
 */
export function UploadScanModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [files, setFiles] = useState<File[]>([]);
  const [scanning, setScanning] = useState(false);

  const handleScan = async () => {
    if (files.length === 0) {
      showToast('Please select a receipt or warranty image/PDF first.', 'error');
      return;
    }
    setScanning(true);
    try {
      const formData = new FormData();
      formData.append('file', files[0]);
      const res = await api.post<{ document: { id: number }; ocr: unknown }>('/documents/scan', formData);
      onClose();
      setFiles([]);
      navigate(`/documents/scan/${res.document.id}`, { state: { ocr: res.ocr, document: res.document } });
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'OCR scan failed', 'error');
    } finally {
      setScanning(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Upload & scan document"
      subtitle="Upload a receipt, warranty card, or manual. EquipCare OCR extracts device details automatically."
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        <FileDropzone
          onFilesSelected={(selected) => setFiles(selected.slice(0, 1))}
          selectedNames={files.map((f) => f.name)}
          helperText="PNG, JPG, or PDF files, up to 10 MB"
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose} disabled={scanning}>
            Cancel
          </Button>
          <Button type="button" onClick={handleScan} disabled={scanning || files.length === 0}>
            <ScanLine className="h-4 w-4" />
            {scanning ? 'Scanning with OCR...' : 'Scan & extract'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
