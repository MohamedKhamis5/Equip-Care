import React, { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Monitor, Upload } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button, Card, CardHeader, PageHeader } from '../../components/ui/Primitives';
import { FormField, SelectInput, TextArea, TextInput } from '../../components/ui/FormFields';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import type { Device } from '../../types';

const CATEGORY_OPTIONS = [
  'Office devices',
  'Kitchen devices',
  'Home appliances',
  'Cooling systems',
  'Electronics',
  'Medical equipment',
].map((c) => ({ label: c, value: c }));

const CONDITION_OPTIONS = ['New', 'Excellent', 'Good', 'Fair', 'Poor'].map((c) => ({ label: c, value: c }));

const SUPPLIER_OPTIONS = [
  'Metro Office Supply',
  'Arctic Systems Ltd',
  'EuroAppliance Co.',
  'Hospitality Gear',
  'CoolAir Distributors',
  'VisionTech Supply',
].map((s) => ({ label: s, value: s }));

export function AddEditDevicePage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [deviceCode, setDeviceCode] = useState('');
  const [category, setCategory] = useState('');
  const [condition, setCondition] = useState('New');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [location, setLocation] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [warrantyEnds, setWarrantyEnds] = useState('');
  const [supplier, setSupplier] = useState('');
  const [description, setDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isEdit || !id) return;
    api.get<{ device: Device }>(`/devices/${id}`).then(({ device }) => {
      setName(device.name);
      setDeviceCode(device.device_code);
      setCategory(device.category);
      setCondition(device.condition || 'Good');
      setBrand(device.brand || '');
      setModel(device.model || '');
      setSerialNumber(device.serial_number || '');
      setLocation(device.location);
      setPurchaseDate(device.purchase_date || '');
      setPurchasePrice(device.purchase_price ? String(device.purchase_price) : '');
      setWarrantyEnds(device.warranty_ends || '');
      setSupplier(device.supplier || '');
      setDescription(device.description || '');
      if (device.photo_url) setPhotoPreview(device.photo_url);
    });
  }, [id, isEdit]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !category || !location.trim()) {
      showToast('Please fill in required fields (Device name, Category, Location).', 'error');
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name);
      if (deviceCode) formData.append('deviceCode', deviceCode);
      formData.append('category', category);
      formData.append('condition', condition);
      formData.append('brand', brand);
      formData.append('model', model);
      formData.append('serialNumber', serialNumber);
      formData.append('location', location);
      formData.append('purchaseDate', purchaseDate);
      formData.append('purchasePrice', purchasePrice || '0');
      formData.append('warrantyEnds', warrantyEnds);
      formData.append('supplier', supplier);
      formData.append('description', description);
      if (photoFile) formData.append('photo', photoFile);

      if (isEdit && id) {
        await api.put(`/devices/${id}`, formData);
        showToast('Device updated successfully.');
        navigate(`/devices/${id}`);
      } else {
        const res = await api.post<{ device: Device }>('/devices', formData);
        showToast('Device added successfully.');
        navigate(`/devices/${res.device.id}`);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to save device', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <form onSubmit={handleSave}>
        <PageHeader
          title={isEdit ? 'Edit device' : 'Add device'}
          subtitle="Fill in the details of the device."
          actions={
            <>
              <Button type="button" variant="outline" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </>
          }
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
          {/* Left Form Stack */}
          <div className="space-y-5 lg:col-span-9">
            <Card className="p-6">
              <CardHeader title="Basic information" subtitle="Name and type of the device." />
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Device name" required>
                  <TextInput value={name} onChange={(e) => setName(e.target.value)} required />
                </FormField>
                <FormField label="Device ID" required>
                  <TextInput
                    placeholder="Auto-generated if empty (e.g. ID 008)"
                    value={deviceCode}
                    onChange={(e) => setDeviceCode(e.target.value)}
                    disabled={isEdit}
                  />
                </FormField>
                <FormField label="Category" required>
                  <SelectInput
                    placeholder="Select category"
                    options={CATEGORY_OPTIONS}
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                  />
                </FormField>
                <FormField label="Condition" required>
                  <SelectInput
                    options={CONDITION_OPTIONS}
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                  />
                </FormField>
                <FormField label="Brand">
                  <TextInput value={brand} onChange={(e) => setBrand(e.target.value)} />
                </FormField>
                <FormField label="Model">
                  <TextInput value={model} onChange={(e) => setModel(e.target.value)} />
                </FormField>
                <FormField label="Serial number">
                  <TextInput value={serialNumber} onChange={(e) => setSerialNumber(e.target.value)} />
                </FormField>
                <FormField label="Location" required>
                  <TextInput value={location} onChange={(e) => setLocation(e.target.value)} required />
                </FormField>
              </div>
            </Card>

            <Card className="p-6">
              <CardHeader title="Purchase and warranty" subtitle="Purchase date and warranty." />
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Purchase date">
                  <TextInput type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
                </FormField>
                <FormField label="Purchase price">
                  <TextInput
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                  />
                </FormField>
                <FormField label="Warranty ends">
                  <TextInput type="date" value={warrantyEnds} onChange={(e) => setWarrantyEnds(e.target.value)} />
                </FormField>
                <FormField label="Supplier">
                  <SelectInput
                    placeholder="Select supplier"
                    options={SUPPLIER_OPTIONS}
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                  />
                </FormField>
              </div>
            </Card>

            <Card className="p-6">
              <CardHeader title="Description" subtitle="Add any notes." />
              <div className="mt-4">
                <FormField label="Description">
                  <TextArea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Write additional device notes..."
                  />
                </FormField>
              </div>
            </Card>
          </div>

          {/* Right Photo Upload Card */}
          <Card className="p-6 text-center lg:col-span-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-[#E8F5F3] text-[#11958F]">
              {photoPreview ? (
                <img src={photoPreview} alt="Device preview" className="h-full w-full object-cover" />
              ) : (
                <Monitor className="h-6 w-6" />
              )}
            </div>
            <h3 className="mt-3 font-display text-sm font-semibold text-[#172524]">Photo</h3>
            <p className="mt-1 text-xs text-[#7B8786]">Add a clear photo of the device.</p>
            <input
              ref={photoInputRef}
              type="file"
              accept=".png,.jpg,.jpeg"
              className="hidden"
              onChange={handlePhotoChange}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-4 w-full"
              onClick={() => photoInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload photo
            </Button>
            <p className="mt-2.5 text-[10px] text-[#909B99]">PNG or JPG · max 5 MB</p>
          </Card>
        </div>
      </form>
    </AppShell>
  );
}
