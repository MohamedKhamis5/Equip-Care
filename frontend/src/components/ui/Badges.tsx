import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  Working: 'bg-[#E6F6EE] text-[#138A5B]',
  Completed: 'bg-[#E6F6EE] text-[#138A5B]',
  Fixed: 'bg-[#E6F6EE] text-[#138A5B]',
  Active: 'bg-[#E6F6EE] text-[#138A5B]',
  Repair: 'bg-[#E6F6EE] text-[#138A5B]',
  Update: 'bg-[#E6F6EE] text-[#138A5B]',
  Confirmation: 'bg-[#E6F6EE] text-[#138A5B]',
  Assignment: 'bg-[#E6F6EE] text-[#138A5B]',

  'Under repair': 'bg-[#FEF3D9] text-[#B4690E]',
  Waiting: 'bg-[#FEF3D9] text-[#B4690E]',
  Warranty: 'bg-[#FEF3D9] text-[#B4690E]',
  Replace: 'bg-[#FEF3D9] text-[#B4690E]',
  Checking: 'bg-[#FEF3D9] text-[#B4690E]',

  'Needs repair': 'bg-[#FDECEB] text-[#C93B32]',
  Open: 'bg-[#FDECEB] text-[#C93B32]',

  'In progress': 'bg-[#E8F3FC] text-[#1E73BE]',
  Reminder: 'bg-[#E8F3FC] text-[#1E73BE]',
  'Working on it': 'bg-[#E8F3FC] text-[#1E73BE]',

  Assigned: 'bg-[#F1F3F2] text-[#5D6866]',
  Planned: 'bg-[#F1F3F2] text-[#5D6866]',
  Inactive: 'bg-[#F1F3F2] text-[#5D6866]',
  Closed: 'bg-[#F1F3F2] text-[#5D6866]',
  'Not enough data': 'bg-[#F1F3F2] text-[#5D6866]',
};

export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const style = STATUS_STYLES[status] || 'bg-[#F1F3F2] text-[#5D6866]';
  return (
    <span className={`inline-flex items-center rounded-md px-2.5 py-0.5 text-[11px] font-semibold leading-5 whitespace-nowrap ${style} ${className}`}>
      {status}
    </span>
  );
}

const PRIORITY_MAP: Record<string, { dot: string; text: string }> = {
  High: { dot: 'bg-[#E04F44]', text: 'text-[#C93B32]' },
  Medium: { dot: 'bg-[#E59A24]', text: 'text-[#B4690E]' },
  Low: { dot: 'bg-[#138A5B]', text: 'text-[#138A5B]' },
};

export function PriorityBadge({ priority }: { priority: string }) {
  const cfg = PRIORITY_MAP[priority] || PRIORITY_MAP.Medium;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cfg.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {priority}
    </span>
  );
}

export function CodeBadge({ code }: { code: string }) {
  return (
    <span className="inline-flex items-center rounded bg-[#F1F3F2] px-2 py-0.5 text-[11px] font-medium text-[#52605E] whitespace-nowrap">
      {code}
    </span>
  );
}

export function RolePill({ role }: { role: string }) {
  return (
    <span className="inline-flex items-center rounded-md bg-[#F1F3F2] px-2.5 py-0.5 text-[11px] font-medium text-[#43504F] whitespace-nowrap">
      {role}
    </span>
  );
}

export function Avatar({ name, size = 'sm' }: { name: string; size?: 'xs' | 'sm' | 'md' | 'lg' }) {
  const initials = (name || 'EC')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const sizeMap = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-7 w-7 text-[11px]',
    md: 'h-9 w-9 text-xs',
    lg: 'h-14 w-14 text-base',
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#E2F2EF] font-semibold text-[#087E78] ${sizeMap[size]}`}
    >
      {initials}
    </span>
  );
}
