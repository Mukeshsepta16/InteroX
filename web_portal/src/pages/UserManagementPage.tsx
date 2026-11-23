
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  ShieldCheck,
  Plus,
  Search,
  Pencil,
  KeyRound,
  RefreshCw
} from 'lucide-react';

import { api, errMsg } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import {
  btnGhost,
  btnPrimary,
  Card,
  Empty,
  ErrorBox,
  Field,
  fmtDate,
  inputCls,
  Loading,
  PageHeader,
  Td,
  Th
} from '../components/ui';

interface U {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
  authProvider?: string;
}

const ALL_ROLES = [
  'super_admin',
  'admin',
  'interior_designer',
  'technician',
  'customer_support',
  'customer'
];

const ADMIN_MANAGED = [
  'interior_designer',
  'technician',
  'customer_support',
  'customer'
];

const roleLabel = (role: string) =>
  role.replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());

const StatCard = ({
  title,
  value,
  icon: Icon
}: {
  title: string;
  value: number;
  icon: React.ElementType;
}) => (
  <div className="bg-white border border-black/5 rounded-2xl p-5 shadow-sm">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-xs text-[#777777] uppercase tracking-wider">
          {title}
        </p>
        <p className="text-2xl font-semibold text-[#242424] mt-2">
          {value}
        </p>
      </div>

      <div className="w-11 h-11 rounded-xl bg-[#F7F4EF] flex items-center justify-center">
        <Icon className="w-5 h-5 text-[#B89B72]" />
      </div>
    </div>
  </div>
);

export const UserManagementPage: React.FC = () => {
  const { user: me } = useAuth();

  const canManage =
    me?.role === 'admin' || me?.role === 'super_admin';

  const assignable =
    me?.role === 'super_admin' ? ALL_ROLES : ADMIN_MANAGED;

  const [users, setUsers] = useState<U[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [showAdd, setShowAdd] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [selectedUser, setSelectedUser] = useState<U | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'interior_designer'
  });

  const [editForm, setEditForm] = useState({
    name: '',
    phone: '',
    role: ''
  });

  const [newPassword, setNewPassword] = useState('');

  // Load users
  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get('/users');
      setUsers(response.data.data || []);
    } catch (err) {
      setError(errMsg(err, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Permission checks
  const isSelf = (u: U) => u._id === me?.id;

  const canEdit = (u: U) =>
    canManage &&
    !isSelf(u) &&
    (
      me?.role === 'super_admin' ||
      ADMIN_MANAGED.includes(u.role)
    );

  // Search and filters
  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return users.filter(u => {
      const matchesSearch =
        !term ||
        u.name.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        (u.phone || '').toLowerCase().includes(term);

      const matchesRole =
        roleFilter === 'all' || u.role === roleFilter;

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && u.isActive) ||
        (statusFilter === 'suspended' && !u.isActive);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, search, roleFilter, statusFilter]);

  // Dashboard statistics
  const stats = useMemo(() => ({
    total: users.length,
    staff: users.filter(u => u.role !== 'customer').length,
    customers: users.filter(u => u.role === 'customer').length,
    active: users.filter(u => u.isActive).length,
    suspended: users.filter(u => !u.isActive).length
  }), [users]);

  // Create user
  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);

    try {
      await api.post('/users', form);

      setShowAdd(false);

      setForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: 'interior_designer'
      });

      await load();
    } catch (err) {
      alert(errMsg(err, 'Could not create user.'));
    } finally {
      setSaving(false);
    }
  };

  // Open edit modal
  const openEdit = (u: U) => {
    setSelectedUser(u);

    setEditForm({
      name: u.name,
      phone: u.phone || '',
      role: u.role
    });

    setShowEdit(true);
  };

  // Save user changes
  const saveEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedUser) return;

    setSaving(true);

    try {
      await api.patch(`/users/${selectedUser._id}`, editForm);

      setShowEdit(false);
      setSelectedUser(null);

      await load();
    } catch (err) {
      alert(errMsg(err, 'Could not update user.'));
    } finally {
      setSaving(false);
    }
  };

  // Suspend or reactivate account
  const toggleStatus = async (u: U) => {
    const action = u.isActive ? 'suspend' : 'reactivate';

    if (!window.confirm(
      `Are you sure you want to ${action} ${u.name}'s account?`
    )) {
      return;
    }

    try {
      await api.patch(`/users/${u._id}`, {
        isActive: !u.isActive
      });

      await load();
    } catch (err) {
      alert(errMsg(err, 'Could not update account status.'));
    }
  };

  // Open password reset modal
  const openPasswordReset = (u: U) => {
    setSelectedUser(u);
    setNewPassword('');
    setShowPassword(true);
  };

  // Reset password
  const resetPassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedUser) return;

    if (newPassword.length < 8) {
      alert('Password must contain at least 8 characters.');
      return;
    }

    setSaving(true);

    try {
      await api.post(
        `/users/${selectedUser._id}/reset-password`,
        { password: newPassword }
      );

      setShowPassword(false);
      setSelectedUser(null);
      setNewPassword('');

      alert('Password reset successfully.');
    } catch (err) {
      alert(errMsg(err, 'Could not reset password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">

      {/* Page heading */}
      <PageHeader
        title="Users & Staff"
        subtitle="Manage platform users, staff accounts, permissions and account status."
        action={
          canManage && (
            <button
              className={btnPrimary}
              onClick={() => setShowAdd(true)}
            >
              <Plus className="w-4 h-4" />
              Add user
            </button>
          )
        }
      />

      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          title="Total Users"
          value={stats.total}
          icon={Users}
        />

        <StatCard
          title="Staff Members"
          value={stats.staff}
          icon={ShieldCheck}
        />

        <StatCard
          title="Customers"
          value={stats.customers}
          icon={Users}
        />

        <StatCard
          title="Active Accounts"
          value={stats.active}
          icon={UserCheck}
        />

        <StatCard
          title="Suspended"
          value={stats.suspended}
          icon={UserX}
        />
      </div>

      {/* Search and filters */}
      <Card className="p-4">
        <div className="flex flex-col lg:flex-row gap-3">

          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#999999]" />

            <input
              className={`${inputCls} pl-10`}
              placeholder="Search name, email or phone..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <select
            className={`${inputCls} lg:!w-52`}
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
          >
            <option value="all">All roles</option>

            {ALL_ROLES.map(r => (
              <option key={r} value={r}>
                {roleLabel(r)}
              </option>
            ))}
          </select>

          <select
            className={`${inputCls} lg:!w-48`}
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>

          <button
            className={btnGhost}
            onClick={() => {
              setSearch('');
              setRoleFilter('all');
              setStatusFilter('all');
            }}
          >
            Clear filters
          </button>

          <button
            className={btnGhost}
            onClick={load}
            title="Refresh users"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

        </div>

        <p className="text-xs text-[#999999] mt-3">
          Showing {filteredUsers.length} of {users.length} users
        </p>
      </Card>

      {/* User directory */}
      {loading ? (
        <Loading what="users" />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : (
        <Card className="overflow-x-auto">
          {filteredUsers.length === 0 ? (
            <Empty
              icon="👥"
              title="No users found"
              hint="Try changing your search or filters."
            />
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b bg-[#F7F4EF]">
                  <Th>User</Th>
                  <Th>Role</Th>
                  <Th>Status</Th>
                  <Th>Authentication</Th>
                  <Th>Joined</Th>
                  <Th>Last login</Th>
                  {canManage && <Th>Actions</Th>}
                </tr>
              </thead>

              <tbody>
                {filteredUsers.map(u => (
                  <tr
                    key={u._id}
                    className="border-b border-black/5 hover:bg-[#F7F4EF]/50"
                  >
                    <Td>
                      <div className="font-medium text-[#242424]">
                        {u.name}

                        {isSelf(u) && (
                          <span className="ml-2 text-[10px] text-[#B89B72]">
                            YOU
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-[#777777] mt-1">
                        {u.email}
                      </div>

                      {u.phone && (
                        <div className="text-[11px] text-[#999999] mt-1">
                          {u.phone}
                        </div>
                      )}
                    </Td>

                    <Td>
                      <span className="text-xs font-medium capitalize">
                        {roleLabel(u.role)}
                      </span>
                    </Td>

                    <Td>
                      <StatusBadge
                        status={u.isActive ? 'active' : 'suspended'}
                      />
                    </Td>

                    <Td>
                      <span className="text-xs capitalize text-[#777777]">
                        {u.authProvider || 'local'}
                      </span>
                    </Td>

                    <Td>{fmtDate(u.createdAt)}</Td>
                    <Td>{fmtDate(u.lastLoginAt)}</Td>

                    {canManage && (
                      <Td>
                        {canEdit(u) ? (
                          <div className="flex flex-wrap gap-2">

                            <button
                              className={btnGhost}
                              title="Edit user"
                              onClick={() => openEdit(u)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>

                            <button
                              className={btnGhost}
                              title="Reset password"
                              onClick={() => openPasswordReset(u)}
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>

                            <button
                              className={btnGhost}
                              onClick={() => toggleStatus(u)}
                            >
                              {u.isActive ? 'Suspend' : 'Reactivate'}
                            </button>

                          </div>
                        ) : (
                          <span className="text-xs text-[#999999]">
                            Restricted
                          </span>
                        )}
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {/* Create user modal */}
      {showAdd && (
        <Modal
          title="Create user account"
          onClose={() => setShowAdd(false)}
        >
          <form onSubmit={create} className="space-y-4">

            <Field label="Full name *">
              <input
                required
                className={inputCls}
                value={form.name}
                onChange={e =>
                  setForm({ ...form, name: e.target.value })
                }
                placeholder="Enter full name"
              />
            </Field>

            <Field label="Email address *">
              <input
                required
                type="email"
                className={inputCls}
                value={form.email}
                onChange={e =>
                  setForm({ ...form, email: e.target.value })
                }
                placeholder="user@example.com"
              />
            </Field>

            <Field label="Phone number">
              <input
                className={inputCls}
                value={form.phone}
                onChange={e =>
                  setForm({ ...form, phone: e.target.value })
                }
                placeholder="Enter phone number"
              />
            </Field>

            <Field label="Assign role *">
              <select
                className={inputCls}
                value={form.role}
                onChange={e =>
                  setForm({ ...form, role: e.target.value })
                }
              >
                {assignable.map(r => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Temporary password *"
              hint="Minimum 8 characters. Share this securely with the new user."
            >
              <input
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
                className={inputCls}
                value={form.password}
                onChange={e =>
                  setForm({ ...form, password: e.target.value })
                }
                placeholder="Enter temporary password"
              />
            </Field>

            <button
              type="submit"
              disabled={saving}
              className={`${btnPrimary} w-full disabled:opacity-50`}
            >
              {saving ? 'Creating account...' : 'Create account'}
            </button>

          </form>
        </Modal>
      )}

      {/* Edit user modal */}
      {showEdit && selectedUser && (
        <Modal
          title={`Edit ${selectedUser.name}`}
          onClose={() => setShowEdit(false)}
        >
          <form onSubmit={saveEdit} className="space-y-4">

            <Field label="Full name *">
              <input
                required
                className={inputCls}
                value={editForm.name}
                onChange={e =>
                  setEditForm({ ...editForm, name: e.target.value })
                }
              />
            </Field>

            <Field label="Phone number">
              <input
                className={inputCls}
                value={editForm.phone}
                onChange={e =>
                  setEditForm({ ...editForm, phone: e.target.value })
                }
              />
            </Field>

            <Field label="Role">
              <select
                className={inputCls}
                value={editForm.role}
                onChange={e =>
                  setEditForm({ ...editForm, role: e.target.value })
                }
              >
                {(assignable.includes(selectedUser.role)
                  ? assignable
                  : [selectedUser.role, ...assignable]
                ).map(r => (
                  <option key={r} value={r}>
                    {roleLabel(r)}
                  </option>
                ))}
              </select>
            </Field>

            <button
              type="submit"
              disabled={saving}
              className={`${btnPrimary} w-full disabled:opacity-50`}
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>

          </form>
        </Modal>
      )}

      {/* Reset password modal */}
      {showPassword && selectedUser && (
        <Modal
          title={`Reset password for ${selectedUser.name}`}
          onClose={() => setShowPassword(false)}
        >
          <form onSubmit={resetPassword} className="space-y-4">

            <p className="text-sm text-[#777777]">
              Enter a new password for this account. The existing password
              will no longer work.
            </p>

            <Field
              label="New password *"
              hint="At least 8 characters."
            >
              <input
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
                className={inputCls}
                value={newPassword}
                onChange={e => setNewPassword(e.target.value)}
                placeholder="Enter new password"
              />
            </Field>

            <button
              type="submit"
              disabled={saving || newPassword.length < 8}
              className={`${btnPrimary} w-full disabled:opacity-50`}
            >
              {saving ? 'Resetting...' : 'Reset password'}
            </button>

          </form>
        </Modal>
      )}

    </div>
  );
};

export default UserManagementPage;
 