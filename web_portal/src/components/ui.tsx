import React from 'react';

// ── Primitives ──────────────────────────────────────────────────────────────
export const inputCls =
  'w-full border border-black/10 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#B89B72]/40 placeholder:text-[#aaa]';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#242424] text-white hover:bg-[#333] transition disabled:opacity-40 disabled:cursor-not-allowed';

export const btnGhost =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border border-black/10 bg-white hover:bg-[#F7F4EF] transition disabled:opacity-40 disabled:cursor-not-allowed';

export const fmtINR = (n?: number | null) =>
  `₹${Number(n || 0).toLocaleString('en-IN')}`;
export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
export const toInputDate = (d?: string | null) =>
  d ? new Date(d).toISOString().slice(0, 10) : '';

// ── Field ───────────────────────────────────────────────────────────────────
export const Field: React.FC<{ label: string; children: React.ReactNode; hint?: string }> = ({ label, children, hint }) => (
  <label className="block space-y-1.5">
    <span className="block text-xs font-semibold uppercase tracking-wider text-[#555]">
      {label}
    </span>
    {children}
    {hint && <span className="block text-[11px] text-[#999] mt-1">{hint}</span>}
  </label>
);

// ── PageHeader ───────────────────────────────────────────────────────────────
export const PageHeader: React.FC<{
  title: string; subtitle?: string; action?: React.ReactNode; badge?: string;
}> = ({ title, subtitle, action }) => (
  <div className="flex items-start justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl font-serif text-[#242424]">{title}</h1>
      {subtitle && <p className="text-sm text-[#777777] mt-1">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

// ── Loading ──────────────────────────────────────────────────────────────────
export const Loading: React.FC<{ what?: string }> = ({ what = 'data' }) => (
  <div className="text-sm text-[#777777]">Loading {what}…</div>
);

// ── ErrorBox ─────────────────────────────────────────────────────────────────
export const ErrorBox: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-start justify-between gap-3">
    <div className="flex items-start gap-2">
      <span className="text-red-500 mt-0.5">⚠</span>
      <span>{message}</span>
    </div>
    {onRetry && (
      <button onClick={onRetry} className="shrink-0 text-xs font-semibold text-red-600 hover:text-red-700 underline">
        Retry
      </button>
    )}
  </div>
);

// ── Card ─────────────────────────────────────────────────────────────────────
export const Card: React.FC<{ children: React.ReactNode; className?: string; hover?: boolean }> = ({
  children, className = '', hover = false,
}) => (
  <div className={`bg-white rounded-2xl border border-black/5 shadow-sm ${hover ? 'hover:shadow-md transition-shadow cursor-pointer' : ''} ${className}`}>
    {children}
  </div>
);

// ── MetricCard ───────────────────────────────────────────────────────────────
export const MetricCard: React.FC<{
  label: string; value: React.ReactNode; sub?: string; icon?: React.ReactNode; accent?: string;
}> = ({ label, value, sub }) => (
  <div className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm">
    <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">{label}</p>
    <p className="text-3xl font-semibold text-[#242424] mt-2">{value}</p>
    {sub && <p className="text-xs text-[#B89B72] mt-2 font-medium">{sub}</p>}
  </div>
);

// ── Table primitives ──────────────────────────────────────────────────────────
export const Th: React.FC<{ children?: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <th className={`text-left text-xs font-semibold uppercase tracking-wider text-[#777777] px-4 py-3 ${className}`}>
    {children}
  </th>
);
export const Td: React.FC<{ children?: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <td className={`px-4 py-3 text-sm text-[#333] align-top border-b border-black/5 ${className}`}>
    {children}
  </td>
);

// ── Empty state ───────────────────────────────────────────────────────────────
export const Empty: React.FC<{ icon?: string; title: string; hint?: string }> = ({ icon = '📋', title, hint }) => (
  <div className="py-16 text-center">
    <div className="text-5xl mb-4 opacity-40">{icon}</div>
    <p className="font-medium text-[#555]">{title}</p>
    {hint && <p className="text-sm mt-2 text-[#999]">{hint}</p>}
  </div>
);

// ── Tab bar ───────────────────────────────────────────────────────────────────
export const TabBar: React.FC<{
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (k: string) => void;
}> = ({ tabs, active, onChange }) => (
  <div className="flex gap-1 p-1 rounded-xl bg-[#F0EDE8] w-fit mb-6">
    {tabs.map(t => (
      <button
        key={t.key}
        onClick={() => onChange(t.key)}
        className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
          active === t.key
            ? 'bg-white text-[#242424] shadow-sm'
            : 'text-[#777777] hover:text-[#555]'
        }`}
      >
        {t.label}
      </button>
    ))}
  </div>
);

// ── Section divider ───────────────────────────────────────────────────────────
export const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#777777] mb-3">{children}</h2>
);
