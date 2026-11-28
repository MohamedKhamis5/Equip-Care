import React from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';

// --- Button ---
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'outline' | 'ghost' | 'dangerOutline';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({ variant = 'primary', size = 'md', className = '', children, ...props }: ButtonProps) {
  const variants = {
    primary: 'bg-[#11958F] text-white hover:bg-[#0D7F7A] border border-transparent shadow-xs',
    outline: 'bg-white text-[#172524] border border-[#E2E5E1] hover:bg-[#F7F8F5]',
    ghost: 'bg-transparent text-[#52605E] hover:bg-[#F1F3F2]',
    dangerOutline: 'bg-white text-[#C93B32] border border-[#F2C7C4] hover:bg-[#FEF2F2]',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs rounded-lg',
    md: 'px-4 py-2 text-[13px] rounded-lg',
    lg: 'px-5 py-2.5 text-sm rounded-lg',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

// --- Card ---
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`card-surface ${className}`}>{children}</div>;
}

export function CardHeader({
  title,
  subtitle,
  action,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex items-start justify-between gap-3 ${className}`}>
      <div>
        <h3 className="font-display text-[15px] font-semibold text-[#172524]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-[#7B8786]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

// --- PageHeader ---
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="font-display text-[24px] font-semibold tracking-tight text-[#172524]">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[13px] text-[#7B8786]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

// --- StatCard & SegmentedStatStrip ---
export function StatCard({
  label,
  value,
  subtext,
  className = '',
}: {
  label: string;
  value: React.ReactNode;
  subtext?: string;
  className?: string;
}) {
  return (
    <Card className={`px-5 py-4 ${className}`}>
      <p className="text-xs font-medium text-[#7B8786]">{label}</p>
      <div className="mt-2 font-display text-[28px] font-bold leading-none text-[#172524]">{value}</div>
      {subtext && <p className="mt-2 text-[11px] text-[#909B99]">{subtext}</p>}
    </Card>
  );
}

export interface StripStatItem {
  label: string;
  value: React.ReactNode;
  subtext?: string;
}

export function SegmentedStatStrip({ items, layout = 'inline' }: { items: StripStatItem[]; layout?: 'inline' | 'stacked' }) {
  const gridColsClass =
    items.length >= 6
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
      : items.length === 5
        ? 'grid-cols-2 lg:grid-cols-5'
        : items.length === 4
          ? 'grid-cols-2 md:grid-cols-4'
          : items.length === 2
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-3';

  return (
    <Card className="mb-5 overflow-hidden">
      <div className={`grid gap-px bg-[#EAECE8] ${gridColsClass}`}>
        {items.map((item, idx) => {
          const spanLastOdd = items.length === 5 && idx === items.length - 1 ? 'col-span-2 lg:col-span-1' : '';
          return (
            <div key={item.label} className={`bg-white px-4 py-3.5 sm:px-5 sm:py-4 min-w-0 ${spanLastOdd}`}>
              {layout === 'inline' ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[#7B8786]">{item.label}</p>
                    {item.subtext && <p className="mt-1 truncate text-[11px] text-[#909B99]">{item.subtext}</p>}
                  </div>
                  <span className="shrink-0 font-display text-[22px] sm:text-[24px] font-bold text-[#172524]">
                    {item.value}
                  </span>
                </div>
              ) : (
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#7B8786]">{item.label}</p>
                  <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    {item.subtext && <span className="text-[11px] text-[#909B99]">{item.subtext}</span>}
                    <span className="font-display text-[20px] sm:text-[22px] font-bold text-[#172524]">
                      {item.value}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// --- SegmentedControl ---
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (val: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto items-center rounded-xl border border-[#EAECE8] bg-[#F5F6F3] p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`cursor-pointer rounded-lg font-medium transition-all whitespace-nowrap shrink-0 ${
              size === 'sm' ? 'px-3 py-1 text-xs' : 'px-3.5 py-1.5 text-xs'
            } ${
              active
                ? 'bg-[#E2F2EF] text-[#087E78] shadow-2xs font-semibold'
                : 'text-[#52605E] hover:text-[#172524]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

// --- ProgressBar ---
export function ProgressBar({
  pct,
  color = '#11958F',
  limitPct,
  limitLabel,
  height = 'h-1.5',
}: {
  pct: number;
  color?: string;
  limitPct?: number;
  limitLabel?: string;
  height?: string;
}) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="relative w-full">
      <div className={`w-full overflow-hidden rounded-full bg-[#ECEEEB] ${height}`}>
        <div
          className={`${height} rounded-full transition-all duration-300`}
          style={{ width: `${clamped}%`, backgroundColor: color }}
        />
      </div>
      {limitPct !== undefined && (
        <div
          className="absolute -top-1 flex flex-col items-center"
          style={{ left: `${limitPct}%`, transform: 'translateX(-50%)' }}
        >
          <span className="h-3.5 w-0.5 bg-[#E59A24]" />
          {limitLabel && <span className="mt-1 text-[10px] text-[#909B99] whitespace-nowrap">{limitLabel}</span>}
        </div>
      )}
    </div>
  );
}

// --- FilterBar ---
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search..',
  className = '',
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#909B99]" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-[#EAECE8] bg-white pl-8 pr-3 text-xs text-[#172524] placeholder:text-[#909B99] focus:border-[#11958F] focus:outline-none"
      />
    </div>
  );
}

export function SelectFilter({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { label: string; value: string }[];
  placeholder: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-9 w-full sm:w-auto rounded-lg border border-[#EAECE8] bg-white px-3 text-xs font-medium text-[#43504F] focus:border-[#11958F] focus:outline-none cursor-pointer"
    >
      <option value="">{placeholder}</option>
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

// --- Pagination ---
export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (p: number) => void;
}) {
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).slice(0, 5);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAECE8] px-5 py-3 text-xs text-[#7B8786]">
      <span>
        Showing {start}–{end} of {totalItems}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#EAECE8] bg-white text-[#52605E] hover:bg-[#F7F8F5] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {pages.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onPageChange(p)}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md border text-xs font-medium cursor-pointer ${
              p === page
                ? 'border-[#BFE5D9] bg-[#E8F5F3] text-[#087E78] font-semibold'
                : 'border-[#EAECE8] bg-white text-[#52605E] hover:bg-[#F7F8F5]'
            }`}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#EAECE8] bg-white text-[#52605E] hover:bg-[#F7F8F5] disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// --- Modal ---
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[1px]">
      <div className={`my-auto max-h-[90vh] overflow-y-auto w-full ${maxWidth} rounded-2xl border border-[#EAECE8] bg-white p-5 sm:p-6 shadow-xl`}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-[#172524]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-[#7B8786]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1 text-[#7B8786] hover:bg-[#F1F3F2] hover:text-[#172524] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// --- ConfirmModal ---
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  subtitle,
  description,
  confirmLabel = 'Confirm delete',
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  subtitle?: string;
  description: string;
  confirmLabel?: string;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={() => !loading && onClose()} title={title} subtitle={subtitle}>
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-[#52605E]">{description}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={loading} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant="dangerOutline" disabled={loading} onClick={onConfirm}>
            {loading ? 'Deleting...' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
