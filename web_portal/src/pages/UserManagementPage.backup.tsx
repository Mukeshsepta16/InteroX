import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, errMsg } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { btnGhost, btnPrimary, Card, Empty, ErrorBox, Field, fmtDate, inputCls, Loading, PageHeader, Td, Th } from '../components/ui';

interface U { _id: string; name: string; email: string; phone?: string; role: string; isActive: boolean; createdAt: string; lastLoginAt?: string }
const ALL_ROLES = ['super_admin', 'admin', 'interior_designer', 'technician', 'customer_support', 'customer'];
const ADMIN_MANAGED = ['interior_designer', 'technician', 'customer_support', 'customer'];

export const UserManagementPage: React.FC = () => {
  const { user: me } = useAuth();
  const canManage = me?.role === 'admin' || me?.role === 'super_admin';
  const assignable = me?.role === 'super_admin' ? ALL_ROLES : ADMIN_MANAGED;
  const [users, setUsers] = useState<U[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'interior_designer' });

  const load = useCallback(() => {
    setLoading(true); setError('');
    api.get('/users', { params: { q: q || undefined, role: role || undefined } }).then((r) => setUsers(r.data.data)).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
  }, [q, role]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const patch = async (id: string, body: Record<string, unknown>) => { try { await api.patch(`/users/${id}`, body); load(); } catch (e) { alert(errMsg(e)); } };
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await api.post('/users', form); setShowAdd(false); setForm({ name: '', email: '', phone: '', password: '', role: 'interior_designer' }); load(); } catch (err) { alert(errMsg(err, 'Could not create user')); }
  };
  const resetPw = async (u: U) => {
    const password = prompt(`New password for ${u.name} (min 8 characters):`);
    if (!password) return;
    try { await api.post(`/users/${u._id}/reset-password`, { password }); alert('Password reset.'); } catch (e) { alert(errMsg(e)); }
  };
  const canEdit = (u: U) => canManage && (me?.role === 'super_admin' || ADMIN_MANAGED.includes(u.role)) && u._id !== me?.id;

  return (
    <div className="space-y-6">
      <PageHeader title="Users & Staff" subtitle="Staff accounts are created here — they can never self-register."
        action={canManage && <button className={btnPrimary} onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> Add user</button>} />
      <div className="flex gap-3">
        <input className={`${inputCls} max-w-xs`} placeholder="Search name or email…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={`${inputCls} !w-auto`} value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option>{ALL_ROLES.map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}</select>
      </div>
      {loading ? <Loading what="users" /> : error ? <ErrorBox message={error} onRetry={load} /> : (
        <Card className="overflow-x-auto">
          {users.length === 0 ? <Empty icon="👥" title="No users match" /> : (
            <table className="w-full"><thead><tr className="border-b bg-[#F7F4EF]"><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th>Status</Th><Th>Joined</Th><Th>Last login</Th><Th /></tr></thead>
              <tbody>{users.map((u) => (
                <tr key={u._id} className="border-b border-black/5">
                  <Td className="font-medium">{u.name}<div className="text-[11px] text-[#777777]">{u.phone}</div></Td><Td>{u.email}</Td>
                  <Td>{canEdit(u) ? (
                    <select className={`${inputCls} !w-auto !py-1`} value={u.role} onChange={(e) => patch(u._id, { role: e.target.value })}>
                      {(assignable.includes(u.role) ? assignable : [u.role, ...assignable]).map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}</select>
                  ) : <span className="capitalize">{u.role.replace(/_/g, ' ')}</span>}</Td>
                  <Td><StatusBadge status={u.isActive ? 'active' : 'suspended'} /></Td><Td>{fmtDate(u.createdAt)}</Td><Td>{fmtDate(u.lastLoginAt)}</Td>
                  <Td>{canEdit(u) && <div className="flex gap-2">
                    <button className={btnGhost} onClick={() => patch(u._id, { isActive: !u.isActive })}>{u.isActive ? 'Suspend' : 'Reactivate'}</button>
                    <button className={btnGhost} onClick={() => resetPw(u)}>Reset password</button></div>}</Td>
                </tr>))}</tbody></table>)}
        </Card>
      )}
      {showAdd && (
        <Modal title="Add user" onClose={() => setShowAdd(false)}>
          <form onSubmit={create} className="space-y-3">
            <Field label="Full name *"><input required className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Email *"><input required type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Phone"><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
              <Field label="Role *"><select className={inputCls} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{assignable.map((r) => <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>)}</select></Field>
            </div>
            <Field label="Temporary password *" hint="At least 8 characters. Ask the person to change it after first login."><input required minLength={8} className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
            <button className={`${btnPrimary} w-full`}>Create account</button>
          </form>
        </Modal>
      )}
    </div>
  );
};
