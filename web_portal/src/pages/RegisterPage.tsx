import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import { GoogleSignInButton, googleEnabled, OrDivider } from '../components/GoogleSignInButton';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MIN_PASSWORD = 8; // must match the backend rule

export const RegisterPage: React.FC = () => {
  const { user, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) return setError('Please enter your name.');
    if (!EMAIL_RE.test(form.email.trim())) return setError('Please enter a valid email address.');
    if (form.password.length < MIN_PASSWORD) return setError(`Password must be at least ${MIN_PASSWORD} characters.`);
    if (form.password !== form.confirm) return setError('Passwords do not match.');

    setLoading(true);
    try {
      const u = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        password: form.password,
      });
      navigate(homeFor(u.role), { replace: true });
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          (err.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : err.message) ||
          'Could not create your account'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async (credential: string) => {
    setError('');
    setLoading(true);
    try {
      const u = await loginWithGoogle(credential);
      navigate(homeFor(u.role), { replace: true });
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          (err.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : err.message) ||
          'Google sign-up failed'
      );
    } finally {
      setLoading(false);
    }
  };

  const input = 'w-full px-4 py-2.5 rounded-xl border border-black/15 focus:outline-none focus:border-[#B89B72]';
  const label = 'block text-xs font-semibold uppercase tracking-wider text-[#777777] mb-1';

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F4EF] px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-black/5 p-8">
        <div className="text-center mb-8">
          <Link to="/" className="text-3xl font-serif text-[#242424]">
            Interio<span className="text-[#B89B72]">X</span>
          </Link>
          <h1 className="text-lg font-medium mt-4">Create your account</h1>
          <p className="text-sm text-[#777777] mt-1">Track your projects, quotations and bookings in one place</p>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className={label}>Full name</label>
            <input className={input} required autoComplete="name" value={form.name} onChange={set('name')} />
          </div>
          <div>
            <label className={label}>Email</label>
            <input className={input} type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
          </div>
          <div>
            <label className={label}>Phone <span className="normal-case font-normal">(optional)</span></label>
            <input className={input} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
          </div>
          <div>
            <label className={label}>Password</label>
            <input className={input} type="password" required autoComplete="new-password" value={form.password} onChange={set('password')} />
            <p className="text-[11px] text-[#999] mt-1">At least {MIN_PASSWORD} characters.</p>
          </div>
          <div>
            <label className={label}>Confirm password</label>
            <input className={input} type="password" required autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#242424] text-white font-medium hover:bg-[#363636] transition disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        {googleEnabled && (
          <>
            <OrDivider />
            <div className={loading ? 'pointer-events-none opacity-60' : ''}>
              <GoogleSignInButton text="signup_with" onCredential={handleGoogle} onError={setError} />
            </div>
          </>
        )}

        <p className="text-sm text-center text-[#777777] mt-6">
          Already have an account?{' '}
          <Link to="/login" className="text-[#242424] font-medium underline underline-offset-2 hover:text-[#B89B72]">
            Sign in
          </Link>
        </p>
        <p className="text-xs text-center mt-4">
          <Link to="/" className="text-[#777777] hover:text-[#242424]">&larr; Back to home</Link>
        </p>
      </div>
    </div>
  );
};
