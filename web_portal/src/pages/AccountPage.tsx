import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { api, errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';
import { btnGhost, btnPrimary, Card, Empty, ErrorBox, Field, fmtDate, fmtINR, inputCls, Loading, Td, Th } from '../components/ui';

type TabKey = 'bookings' | 'quotations' | 'projects' | 'support';
const TABS: { key: TabKey; label: string; path: string }[] = [
  { key: 'bookings', label: 'Bookings', path: '/bookings' },
  { key: 'quotations', label: 'Quotations', path: '/quotations' },
  { key: 'projects', label: 'Projects', path: '/projects' },
  { key: 'support', label: 'Support', path: '/support' },
];

interface Summary { activeProjects: number; pendingBookings: number; pendingQuotations: number; openTickets: number; savedDesigns: number }

const Tile: React.FC<{ label: string; value?: number }> = ({ label, value }) => (
  <Card className="p-4">
    <p className="text-xs uppercase tracking-wider text-[#777777]">{label}</p>
    <p className="text-2xl font-serif mt-1">{value ?? '–'}</p>
  </Card>
);

const RecordList: React.FC<{ tab: TabKey }> = ({ tab }) => {
  const [rows, setRows] = useState<any[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setRows(null);
    setError('');
    try {
      const res = await api.get(TABS.find((t) => t.key === tab)!.path);
      setRows(res.data?.data || []);
    } catch (e) {
      setError(errMsg(e));
    }
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!rows) return <Loading what={tab} />;
  if (rows.length === 0) {
    return <Empty title={`No ${tab} yet`} hint="Anything you request or receive from the InterioX team will show up here." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-black/5">
          {tab === 'bookings' && <tr><Th>Ref</Th><Th>Service</Th><Th>Date</Th><Th>Status</Th></tr>}
          {tab === 'quotations' && <tr><Th>Ref</Th><Th>Title</Th><Th>Total</Th><Th>Status</Th></tr>}
          {tab === 'projects' && <tr><Th>Project</Th><Th>Progress</Th><Th>Status</Th></tr>}
          {tab === 'support' && <tr><Th>Ref</Th><Th>Subject</Th><Th>Raised</Th><Th>Status</Th></tr>}
        </thead>
        <tbody className="divide-y divide-black/5">
          {rows.map((r) => (
            <tr key={r._id || r.id}>
              {tab === 'bookings' && <><Td>{r.bookingNumber}</Td><Td>{r.serviceCategory}</Td><Td>{fmtDate(r.scheduledDate)}</Td><Td><StatusBadge status={r.status} /></Td></>}
              {tab === 'quotations' && <><Td>{r.quotationNumber}</Td><Td>{r.title}</Td><Td>{fmtINR(r.totalAmount)}</Td><Td><StatusBadge status={r.status} /></Td></>}
              {tab === 'projects' && <><Td>{r.title}</Td><Td>{Math.round(r.progressPercentage ?? 0)}%</Td><Td><StatusBadge status={r.status} /></Td></>}
              {tab === 'support' && <><Td>{r.ticketNumber}</Td><Td>{r.subject}</Td><Td>{fmtDate(r.createdAt)}</Td><Td><StatusBadge status={r.status} /></Td></>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const ProfileCard: React.FC = () => {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!name.trim()) return setMsg({ ok: false, text: 'Name cannot be empty.' });
    setSaving(true);
    try {
      await api.patch('/auth/me', { name: name.trim(), phone: phone.trim() });
      updateUser({ name: name.trim(), phone: phone.trim() || undefined });
      setMsg({ ok: true, text: 'Profile updated.' });
    } catch (err) {
      setMsg({ ok: false, text: errMsg(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <h2 className="font-serif text-lg">Profile</h2>
      <form onSubmit={save} className="mt-4 space-y-4">
        <Field label="Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Email" hint="Your sign-in email can't be changed here."><input className={`${inputCls} bg-[#F7F4EF]`} value={user?.email || ''} disabled /></Field>
        <Field label="Phone"><input className={inputCls} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
        {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.text}</p>}
        <button className={btnPrimary} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button>
      </form>
    </Card>
  );
};

const PasswordCard: React.FC<{ googleLinked?: boolean }> = ({ googleLinked }) => {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (next.length < 8) return setMsg({ ok: false, text: 'New password must be at least 8 characters.' });
    if (next !== confirm) return setMsg({ ok: false, text: 'New passwords do not match.' });
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword: current, newPassword: next });
      setCurrent(''); setNext(''); setConfirm('');
      setMsg({ ok: true, text: 'Password updated.' });
    } catch (err) {
      setMsg({ ok: false, text: errMsg(err) });
    } finally {
      setSaving(false);
    }
  };

  if (!open) {
    return (
      <Card className="p-6">
        <h2 className="font-serif text-lg">Password</h2>
        <p className="mt-3 text-sm text-[#777777]">
          {googleLinked
            ? 'You can sign in with Google (no password needed) or with your InterioX password.'
            : 'Update the password you use to sign in.'}
        </p>
        <button type="button" className={`${btnGhost} mt-4`} onClick={() => setOpen(true)}>Change password</button>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <h2 className="font-serif text-lg">Change password</h2>
      <form onSubmit={save} className="mt-4 space-y-4">
        <Field label="Current password"><input className={inputCls} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
        <Field label="New password"><input className={inputCls} type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
        <Field label="Confirm new password"><input className={inputCls} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
        {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.text}</p>}
        <button className={btnPrimary} disabled={saving || !current || !next}>{saving ? 'Updating…' : 'Update password'}</button>
      </form>
    </Card>
  );
};

export const AccountPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>('bookings');
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    api.get('/me/summary').then((r) => setSummary(r.data?.data || null)).catch(() => setSummary(null));
  }, []);

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#242424]">
      <header className="bg-white border-b border-black/5">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link to="/" className="text-2xl font-serif">Interio<span className="text-[#B89B72]">X</span></Link>
          <div className="flex items-center gap-4">
            <span className="hidden sm:block text-sm text-[#777777]">{user?.email}</span>
            <button className={btnGhost} onClick={() => { logout(); navigate('/'); }}>
              <LogOut className="w-3.5 h-3.5" /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 py-10 space-y-8">
        <div>
          <h1 className="text-3xl font-serif">Hello, {user?.name?.split(' ')[0] || 'there'}</h1>
          <p className="text-sm text-[#777777] mt-1">Here is what is happening with your InterioX projects.</p>
          {(user?.authProvider === 'google' || user?.googleLinked) && (
            <p className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-white border border-black/10 text-xs text-[#555]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> Google sign-in is on for this account
            </p>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Tile label="Active projects" value={summary?.activeProjects} />
          <Tile label="Upcoming bookings" value={summary?.pendingBookings} />
          <Tile label="Quotations to review" value={summary?.pendingQuotations} />
          <Tile label="Open tickets" value={summary?.openTickets} />
        </div>

        <Card>
          <div className="flex gap-1 px-4 pt-3 border-b border-black/5 overflow-x-auto">
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-4 py-2.5 text-sm whitespace-nowrap border-b-2 -mb-px transition ${
                  tab === t.key ? 'border-[#B89B72] text-[#242424] font-medium' : 'border-transparent text-[#777777] hover:text-[#242424]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="p-2"><RecordList tab={tab} key={tab} /></div>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <ProfileCard />
          {user?.authProvider === 'google' ? (
            <Card className="p-6">
              <h2 className="font-serif text-lg">Password</h2>
              <p className="mt-3 text-sm text-[#777777]">You sign in with Google, so there is no InterioX password to manage. Your Google account settings control how you sign in.</p>
            </Card>
          ) : (
            <PasswordCard googleLinked={user?.googleLinked} />
          )}
        </div>

        <p className="text-xs text-[#999] text-center">
          To scan a room, preview designs or request a new booking, use the InterioX mobile app with this same account.
        </p>
      </main>
    </div>
  );
};

export default AccountPage;
