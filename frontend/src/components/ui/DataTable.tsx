import React from 'react';
import { Pagination } from './Primitives';

export interface TableColumn<T> {
  key: string;
  header: React.ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string | number;
  headerLeft?: React.ReactNode;
  headerRight?: React.ReactNode;
  onRowClick?: (row: T) => void;
  selectedRowKey?: string | number | null;
  rowClassName?: (row: T) => string;
  emptyMessage?: string;
  loading?: boolean;
  pagination?: {
    page: number;
    totalPages: number;
    totalItems: number;
    pageSize: number;
    onPageChange: (p: number) => void;
  };
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  headerLeft,
  headerRight,
  onRowClick,
  selectedRowKey,
  rowClassName,
  emptyMessage = 'No matching records found.',
  loading = false,
  pagination,
}: DataTableProps<T>) {
  return (
    <div className="card-surface overflow-hidden">
      {(headerLeft || headerRight) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAECE8] px-4 py-3 sm:px-5 text-xs">
          <div className="text-[#52605E]">{headerLeft}</div>
          <div className="text-[#7B8786]">{headerRight}</div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-[#EAECE8] bg-[#F9FAF8] text-[11px] font-medium text-[#7B8786]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-3.5 py-3 sm:px-5 font-medium whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2EF] text-[13px]">
            {loading ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 sm:px-5 text-center text-xs text-[#7B8786]">
                  Loading records...
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 sm:px-5 text-center text-xs text-[#7B8786]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              data.map((row) => {
                const key = rowKey(row);
                const isSelected = selectedRowKey !== undefined && selectedRowKey !== null && key === selectedRowKey;
                const customCls = rowClassName ? rowClassName(row) : '';
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`transition-colors ${
                      onRowClick ? 'cursor-pointer' : ''
                    } ${
                      isSelected ? 'bg-[#EEF7F5]' : customCls || 'hover:bg-[#FAFBF9]'
                    }`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-3.5 py-3 sm:px-5 sm:py-3.5 align-middle ${
                          col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                        } ${col.className || ''}`}
                      >
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pagination && (
        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          pageSize={pagination.pageSize}
          onPageChange={pagination.onPageChange}
        />
      )}
    </div>
  );
}
