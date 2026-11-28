import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

export function FormField({
  label,
  required = false,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-[#172524]">
        {label}
        {required && <span className="ml-0.5 text-[#172524]">*</span>}
      </label>
      {children}
      {error && <p className="text-[11px] font-medium text-[#C93B32]">{error}</p>}
      {!error && hint && <p className="text-[11px] text-[#B4690E]">{hint}</p>}
    </div>
  );
}

interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  highlighted?: boolean;
}

export function TextInput({ icon, highlighted = false, className = '', ...props }: TextInputProps) {
  return (
    <div className="relative flex items-center">
      {icon && <span className="pointer-events-none absolute left-3 text-[#7B8786]">{icon}</span>}
      <input
        className={`h-10 w-full rounded-lg border bg-white text-[13px] text-[#172524] placeholder:text-[#909B99] focus:border-[#11958F] focus:outline-none ${
          icon ? 'pl-9 pr-3.5' : 'px-3.5'
        } ${highlighted ? 'border-[#E59A24] bg-[#FFFDF7]' : 'border-[#E2E5E1]'} ${className}`}
        {...props}
      />
    </div>
  );
}

interface SelectInputProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  icon?: React.ReactNode;
  options: { label: string; value: string }[];
  placeholder?: string;
}

export function SelectInput({ icon, options, placeholder, className = '', ...props }: SelectInputProps) {
  return (
    <div className="relative flex items-center">
      {icon && <span className="pointer-events-none absolute left-3 text-[#7B8786]">{icon}</span>}
      <select
        className={`h-10 w-full rounded-lg border border-[#E2E5E1] bg-white text-[13px] text-[#172524] focus:border-[#11958F] focus:outline-none cursor-pointer ${
          icon ? 'pl-9 pr-8' : 'px-3.5'
        } ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function TextArea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-lg border border-[#E2E5E1] bg-white px-3.5 py-2.5 text-[13px] text-[#172524] placeholder:text-[#909B99] focus:border-[#11958F] focus:outline-none ${className}`}
      {...props}
    />
  );
}

export function FileDropzone({
  onFilesSelected,
  accept = '.png,.jpg,.jpeg,.pdf',
  multiple = false,
  selectedNames = [],
  helperText = 'Photos or PDF files, up to 10 MB',
}: {
  onFilesSelected: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  selectedNames?: string[];
  helperText?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onFilesSelected(Array.from(list));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      onClick={() => inputRef.current?.click()}
      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-9 text-center transition-colors ${
        dragging ? 'border-[#11958F] bg-[#EEF7F5]' : 'border-[#D5DBD8] bg-[#FAFBF9] hover:border-[#11958F]'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-[#E8F5F3] text-[#11958F]">
        <Upload className="h-4 w-4" />
      </div>
      <p className="text-[13px] font-medium text-[#172524]">
        Drag files here or <span className="font-semibold text-[#11958F]">browse</span>
      </p>
      <p className="mt-1 text-[11px] text-[#909B99]">{helperText}</p>
      {selectedNames.length > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {selectedNames.map((n) => (
            <span key={n} className="rounded-md bg-[#E6F6EE] px-2.5 py-1 text-[11px] font-medium text-[#138A5B]">
              {n}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
