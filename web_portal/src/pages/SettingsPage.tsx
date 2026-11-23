import React, { useCallback, useEffect, useState } from 'react';
import { Server, Database, Zap, User as UserIcon, KeyRound } from 'lucide-react';
import { api, API_BASE_URL, errMsg } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { btnPrimary, Card, Field, inputCls } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const [ai, setAi] = useState<any>(null);
  const [checking, setChecking] = useState(false);
  const [profile, setProfile] = useState({ name: user?.name || '', phone: '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');

  const checkAI = useCallback(async () => {
    setChecking(true);
    try { setAi((await api.get('/ai/health')).data.data); } catch (e) { setAi({ online: false, error: errMsg(e) }); } finally { setChecking(false); }
  }, []);
  useEffect(() => { if (isAdmin) checkAI(); }, [isAdmin, checkAI]);
  useEffect(() => { api.get('/auth/me').then((r) => setProfile({ name: r.data.data.name, phone: r.data.data.phone || '' })).catch(() => {}); }, []);

  const saveProfile = async () => {
    try { const r = await api.patch('/auth/me', profile); localStorage.setItem('interiox_user', JSON.stringify({ ...user, name: r.data.data.name })); setMsg('Profile saved.'); } catch (e) { setMsg(errMsg(e)); }
  };
  const changePw = async () => {
    try { await api.post('/auth/change-password', pw); setPw({ currentPassword: '', newPassword: '' }); setMsg('Password changed.'); } catch (e) { setMsg(errMsg(e)); }
  };
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex items-center justify-between py-3 border-b border-black/5 last:border-0"><span className="text-sm text-[#777777]">{label}</span><span className="text-sm font-medium">{value}</span></div>
  );

  return (
    <div className="space-y-6 max-w-3xl">
      <div><h1 className="text-2xl font-serif text-[#242424]">Settings</h1><p className="text-sm text-[#777777]">Your account{isAdmin && ' and platform status'}.</p></div>
      {msg && <div className="p-3 rounded-xl bg-[#F7F4EF] border border-[#B89B72]/30 text-sm">{msg}</div>}

      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4 font-semibold"><UserIcon className="w-4 h-4" />My profile</div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name"><input className={inputCls} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></Field>
          <Field label="Phone"><input className={inputCls} value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></Field>
        </div>
        <button className={`${btnPrimary} mt-4`} onClick={saveProfile}>Save profile</button>
      </Card>

      <Card className="p-6">
        <div className="flex items-center gap-2 mb-4 font-semibold"><KeyRound className="w-4 h-4" />Change password</div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Current password"><input type="password" className={inputCls} value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
          <Field label="New password (min 8)"><input type="password" className={inputCls} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
        </div>
        <button disabled={!pw.currentPassword || pw.newPassword.length < 8} className={`${btnPrimary} mt-4`} onClick={changePw}>Update password</button>
      </Card>

      {isAdmin && (
        <>
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-2 font-semibold"><Server className="w-4 h-4" />Services</div>
            {row('API base URL', <code className="text-xs">{API_BASE_URL}</code>)}
            {row('AI engine', checking ? 'Checking…' : ai?.online ? <span className="text-emerald-600">● Online</span> : <span className="text-red-500">● Offline</span>)}
            {ai?.online && row('Image generation mode', `Gemini AI image generation (${ai.model || 'configured model'})`)}
            {ai?.online && row('Object recognition', ai.object_recognition ? 'Enabled (YOLO)' : 'Not configured — objects are located but not named')}
            {ai && !ai.online && <p className="text-xs text-red-500 mt-2">{ai.error}</p>}
            <button className="text-xs underline text-[#B89B72] mt-3" onClick={checkAI}>Re-check</button>
          </Card>
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-2 font-semibold"><Database className="w-4 h-4" />Notes</div>
            <p className="text-sm text-[#777777] flex gap-2"><Zap className="w-4 h-4 shrink-0 mt-0.5" />Create staff accounts under “Users & Staff”. Seed data and default passwords are set by <code>npm run seed</code> — change them before going live.</p>
          </Card>
        </>
      )}
    </div>
  );
};
