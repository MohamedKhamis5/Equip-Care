import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Monitor, Pencil, Check, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import {
  Button,
  Card,
  CardHeader,
  Modal,
  PageHeader,
  SearchInput,
  SegmentedControl,
} from '../../components/ui/Primitives';
import { Avatar, RolePill, StatusBadge } from '../../components/ui/Badges';
import { DataTable, type TableColumn } from '../../components/ui/DataTable';
import { FormField, SelectInput, TextInput } from '../../components/ui/FormFields';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { UserRole } from '../../types';

interface AdminUserRow {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  specialization: string;
  status: 'Active' | 'Inactive';
  registered_at: string;
  device_count: number;
}

const ROLE_CAPABILITIES: Record<UserRole, string[]> = {
  User: [
    'Add and manage devices & passports',
    'Upload documents and scan receipts via OCR',
    'Submit and track repair requests',
  ],
  'Maintenance Staff': [
    'See and update assigned requests',
    'Write repair notes and costs',
    'See repair history',
  ],
  Admin: [
    'Manage user accounts and role permissions',
    'Assign technicians and monitor workload',
    'View system reports and resolve issues',
  ],
};

export function ManageUsersPage() {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All roles' | UserRole>('All roles');
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  // Add user modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('User');
  const [newSpec, setNewSpec] = useState('');

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ search, role: roleFilter });
      const res = await api.get<{ items: AdminUserRow[] }>(`/admin/users?${qs}`);
      setUsers(res.items);
      if (res.items.length > 0 && !res.items.some((u) => u.id === selectedId)) {
        const defaultUser = res.items.find((u) => u.full_name === 'Omar Khalil') || res.items[0];
        setSelectedId(defaultUser.id);
      }
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, selectedId]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const selectedUser = users.find((u) => u.id === selectedId) || users[0] || null;

  const handleRoleChange = async (nextRole: UserRole) => {
    if (!selectedUser || selectedUser.role === nextRole) return;
    try {
      const res = await api.patch<{ user: AdminUserRow }>(`/admin/users/${selectedUser.id}`, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? res.user : u)));
      showToast(`Updated ${selectedUser.full_name} to ${nextRole}.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update role', 'error');
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedUser) return;
    const nextStatus = selectedUser.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await api.patch<{ user: AdminUserRow }>(`/admin/users/${selectedUser.id}`, { status: nextStatus });
      setUsers((prev) => prev.map((u) => (u.id === selectedUser.id ? res.user : u)));
      showToast(`Account ${nextStatus === 'Active' ? 'activated' : 'deactivated'}.`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ user: AdminUserRow }>('/admin/users', {
        fullName: newName,
        email: newEmail,
        role: newRole,
        specialization: newSpec,
      });
      setAddOpen(false);
      setNewName('');
      setNewEmail('');
      setNewSpec('');
      showToast(`User ${res.user.full_name} added.`);
      fetchUsers();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to add user', 'error');
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await api.delete<{ message: string }>(`/admin/users/${deleteTarget.id}`);
      const remaining = users.filter((u) => u.id !== deleteTarget.id);
      setUsers(remaining);
      if (selectedId === deleteTarget.id) {
        setSelectedId(remaining[0]?.id ?? null);
      }
      setDeleteTarget(null);
      showToast(res.message || 'User deleted.');
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Failed to delete user', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const columns: TableColumn<AdminUserRow>[] = [
    {
      key: 'user',
      header: 'User',
      render: (u) => (
        <div className="flex items-center gap-3">
          <Avatar name={u.full_name} size="md" />
          <div>
            <p className="text-[13px] font-semibold text-[#172524]">{u.full_name}</p>
            <p className="text-[11px] text-[#909B99]">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (u) => <RolePill role={u.role} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (u) => <StatusBadge status={u.status} />,
    },
    {
      key: 'registered',
      header: 'Registered',
      render: (u) => <span className="text-xs text-[#52605E]">{u.registered_at}</span>,
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (u) => (
        <div className="inline-flex items-center gap-2.5 text-xs text-[#7B8786]">
          {u.role === 'User' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/admin/users/${u.id}/devices`);
              }}
              className="inline-flex items-center gap-1 font-medium hover:text-[#087E78] cursor-pointer"
            >
              <Monitor className="h-3.5 w-3.5" />
              Devices
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedId(u.id);
            }}
            className="rounded p-1 hover:bg-[#E8F5F3] hover:text-[#087E78] cursor-pointer"
            title="Edit user"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <AppShell>
      <PageHeader
        title="Users"
        subtitle="Manage users and their roles."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            Add user
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by name or email.."
          className="w-full sm:w-64"
        />

        <SegmentedControl
          size="sm"
          value={roleFilter}
          onChange={setRoleFilter}
          options={[
            { label: 'All roles', value: 'All roles' },
            { label: 'User', value: 'User' },
            { label: 'Maintenance Staff', value: 'Maintenance Staff' },
            { label: 'Admin', value: 'Admin' },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left Users Table */}
        <div className="lg:col-span-8">
          <DataTable
            columns={columns}
            data={users}
            rowKey={(u) => u.id}
            loading={loading}
            selectedRowKey={selectedUser?.id}
            onRowClick={(u) => setSelectedId(u.id)}
          />
        </div>

        {/* Right User Details Panel */}
        {selectedUser && (
          <Card className="p-6 lg:col-span-4">
            <CardHeader title="User details" />

            <div className="mt-5 flex flex-col items-center text-center">
              <Avatar name={selectedUser.full_name} size="lg" />
              <h3 className="mt-3 font-display text-base font-bold text-[#172524]">{selectedUser.full_name}</h3>
              <p className="text-xs text-[#7B8786]">{selectedUser.email}</p>
              <div className="mt-2.5">
                <StatusBadge status={selectedUser.status} />
              </div>
            </div>

            <div className="mt-6 border-t border-[#F0F2EF] pt-5">
              <p className="mb-2 text-xs font-semibold text-[#172524]">Role</p>
              <div className="grid grid-cols-3 rounded-xl border border-[#EAECE8] bg-[#F5F6F3] p-1 text-center">
                {(['User', 'Maintenance Staff', 'Admin'] as UserRole[]).map((r) => {
                  const active = selectedUser.role === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleRoleChange(r)}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition-all cursor-pointer ${
                        active
                          ? 'bg-white text-[#172524] shadow-2xs font-semibold'
                          : 'text-[#52605E] hover:text-[#172524]'
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5">
              <p className="mb-2.5 text-xs font-semibold text-[#172524]">Can do</p>
              <ul className="space-y-2 text-xs text-[#43504F]">
                {ROLE_CAPABILITIES[selectedUser.role].map((cap) => (
                  <li key={cap} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#11958F]" />
                    <span>{cap}</span>
                  </li>
                ))}
              </ul>
            </div>

            {selectedUser.role === 'User' && (
              <Button
                type="button"
                variant="outline"
                className="mt-5 w-full"
                onClick={() => navigate(`/admin/users/${selectedUser.id}/devices`)}
              >
                <Monitor className="h-3.5 w-3.5" />
                View user devices ({selectedUser.device_count})
              </Button>
            )}

            <Button
              type="button"
              variant="dangerOutline"
              className="mt-3 w-full"
              onClick={handleToggleStatus}
            >
              {selectedUser.status === 'Active' ? 'Deactivate account' : 'Activate account'}
            </Button>

            {selectedUser.id !== currentUser?.id && (
              <Button
                type="button"
                variant="dangerOutline"
                className="mt-2.5 w-full"
                onClick={() => setDeleteTarget(selectedUser)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete user
              </Button>
            )}
          </Card>
        )}
      </div>

      {/* Delete User Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete user account"
        subtitle={
          deleteTarget
            ? `Permanently delete ${deleteTarget.full_name} (${deleteTarget.email})?`
            : undefined
        }
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[#52605E]">
            This action cannot be undone. All devices, documents, and requests owned by this user will also be removed.
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button type="button" variant="dangerOutline" disabled={deleting} onClick={handleDeleteUser}>
              {deleting ? 'Deleting...' : 'Confirm delete'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add User Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add new user" subtitle="Create an account and assign a role.">
        <form onSubmit={handleCreateUser} className="space-y-4">
          <FormField label="Full name" required>
            <TextInput required placeholder="e.g. Tariq Adel" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </FormField>
          <FormField label="Email" required>
            <TextInput type="email" required placeholder="name@northfield.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
          </FormField>
          <FormField label="Role" required>
            <SelectInput
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              options={[
                { label: 'User', value: 'User' },
                { label: 'Maintenance Staff', value: 'Maintenance Staff' },
                { label: 'Admin', value: 'Admin' },
              ]}
            />
          </FormField>
          {newRole === 'Maintenance Staff' && (
            <FormField label="Specialization">
              <TextInput placeholder="e.g. Cooling systems, printers" value={newSpec} onChange={(e) => setNewSpec(e.target.value)} />
            </FormField>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create user</Button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
