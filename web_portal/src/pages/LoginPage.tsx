import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import { GoogleSignInButton, googleEnabled, OrDivider } from '../components/GoogleSignInButton';

export const LoginPage: React.FC = () => {
  const { user, login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const u = await login(email.trim(), password);
      navigate(homeFor(u.role), { replace: true });
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          (err.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : err.message) ||
          'Authentication failed'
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
          'Google sign-in failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F4EF] px-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-black/5 p-8">
        <div className="text-center mb-8">
          <Link to="/" className="text-3xl font-serif text-[#242424]">
            Interio<span className="text-[#B89B72]">X</span>
          </Link>
          <h1 className="text-lg font-medium mt-4">Welcome back</h1>
          <p className="text-sm text-[#777777] mt-1">Sign in to your InterioX account</p>
        </div>

        {error && (
          <div role="alert" className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#777777] mb-1">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-black/15 focus:outline-none focus:border-[#B89B72]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#777777] mb-1">Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-black/15 focus:outline-none focus:border-[#B89B72]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#242424] text-white font-medium hover:bg-[#363636] transition disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        {googleEnabled && (
          <>
            <OrDivider />
            <div className={loading ? 'pointer-events-none opacity-60' : ''}>
              <GoogleSignInButton text="signin_with" onCredential={handleGoogle} onError={setError} />
            </div>
          </>
        )}

        <p className="text-sm text-center text-[#777777] mt-6">
          New to InterioX?{' '}
          <Link to="/register" className="text-[#242424] font-medium underline underline-offset-2 hover:text-[#B89B72]">
            Create an account
          </Link>
        </p>
        <p className="text-xs text-center mt-4">
          <Link to="/" className="text-[#777777] hover:text-[#242424]">&larr; Back to home</Link>
        </p>
        <p className="text-[11px] text-center text-[#999] mt-4">
          Staff accounts are created by your Super Admin and sign in here too.
        </p>
      </div>
    </div>
  );
};
