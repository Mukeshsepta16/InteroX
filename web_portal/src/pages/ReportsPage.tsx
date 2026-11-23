import React, { useEffect, useState } from 'react';
import { BarChart3, TrendingUp, PieChart, Download } from 'lucide-react';
import { api } from '../api/client';

interface AnalyticsData {
  projectsByStatus: { _id: string; count: number }[];
  monthlyRevenueSeries: { _id: { year: number; month: number }; revenue: number; transactions: number }[];
  expensesByCategory: { _id: string; total: number }[];
}

const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function downloadCSV(filename: string, rows: string[][]) {
  const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export const ReportsPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/reports/analytics').then(r => setAnalytics(r.data.data)),
      api.get('/reports/dashboard').then(r => setDashboard(r.data.data)),
    ]).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-[#777777]">Loading analytics from MongoDB…</div>;

  const kpis = dashboard ? [
    { label: 'Total Revenue', value: `₹${(dashboard.totalRevenue || 0).toLocaleString('en-IN')}`, color: 'text-emerald-600' },
    { label: 'Monthly Revenue', value: `₹${(dashboard.monthlyRevenue || 0).toLocaleString('en-IN')}`, color: 'text-blue-600' },
    { label: 'Pending Payments', value: `₹${(dashboard.pendingPayments || 0).toLocaleString('en-IN')}`, color: 'text-amber-600' },
    { label: 'Net Profit', value: `₹${(dashboard.netProfit || 0).toLocaleString('en-IN')}`, color: 'text-purple-600' },
    { label: 'Total Expenses', value: `₹${(dashboard.totalExpenses || 0).toLocaleString('en-IN')}`, color: 'text-red-500' },
    { label: 'Avg Rating', value: `${dashboard.customerRatings || '—'} / 5`, color: 'text-[#B89B72]' },
  ] : [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-serif text-[#242424]">Reports & Analytics</h1>
        <p className="text-sm text-[#777777]">Live business intelligence aggregated from MongoDB.</p>
      </div>

      {kpis.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {kpis.map(k => (
            <div key={k.label} className="bg-white rounded-2xl p-4 border border-black/5 shadow-sm text-center">
              <p className="text-xs text-[#777777] uppercase tracking-wider">{k.label}</p>
              <p className={`text-lg font-bold mt-1 ${k.color}`}>{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {analytics && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Projects by Status */}
          <div className="bg-white rounded-2xl border border-black/5 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 font-semibold"><BarChart3 className="w-4 h-4 text-[#B89B72]" />Projects by Status</div>
              <button onClick={() => downloadCSV('projects_by_status.csv', [['Status', 'Count'], ...(analytics.projectsByStatus || []).map(r => [r._id || 'Unknown', String(r.count)])])}
                className="flex items-center gap-1 text-xs text-[#777777] hover:text-[#242424]"><Download className="w-3 h-3" />CSV</button>
            </div>
            {(analytics.projectsByStatus || []).length === 0 ? <p className="text-sm text-[#777777]">No project data yet.</p> : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-[#777777] uppercase"><th className="pb-2">Status</th><th className="pb-2 text-right">Count</th></tr></thead>
                <tbody className="divide-y divide-black/5">
                  {analytics.projectsByStatus.map(r => (
                    <tr key={r._id}><td className="py-2">{r._id || 'Unknown'}</td><td className="py-2 text-right font-semibold">{r.count}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Expenses by Category */}
          <div className="bg-white rounded-2xl border border-black/5 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 font-semibold"><PieChart className="w-4 h-4 text-[#B89B72]" />Expenses by Category</div>
              <button onClick={() => downloadCSV('expenses_by_category.csv', [['Category', 'Total (INR)'], ...(analytics.expensesByCategory || []).map(r => [r._id || 'Unknown', String(r.total)])])}
                className="flex items-center gap-1 text-xs text-[#777777] hover:text-[#242424]"><Download className="w-3 h-3" />CSV</button>
            </div>
            {(analytics.expensesByCategory || []).length === 0 ? <p className="text-sm text-[#777777]">No expense data yet.</p> : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-[#777777] uppercase"><th className="pb-2">Category</th><th className="pb-2 text-right">Total (INR)</th></tr></thead>
                <tbody className="divide-y divide-black/5">
                  {analytics.expensesByCategory.map(r => (
                    <tr key={r._id}><td className="py-2">{r._id || 'Unknown'}</td><td className="py-2 text-right font-semibold text-[#B89B72]">₹{(r.total || 0).toLocaleString('en-IN')}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Monthly Revenue */}
          <div className="bg-white rounded-2xl border border-black/5 shadow-sm p-6 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 font-semibold"><TrendingUp className="w-4 h-4 text-[#B89B72]" />Monthly Revenue Series</div>
              <button onClick={() => downloadCSV('monthly_revenue.csv', [['Month', 'Year', 'Revenue (INR)', 'Transactions'], ...(analytics.monthlyRevenueSeries || []).map(r => [MONTHS[r._id.month], String(r._id.year), String(r.revenue), String(r.transactions)])])}
                className="flex items-center gap-1 text-xs text-[#777777] hover:text-[#242424]"><Download className="w-3 h-3" />CSV</button>
            </div>
            {(analytics.monthlyRevenueSeries || []).length === 0 ? <p className="text-sm text-[#777777]">No payment data yet. Revenue will appear after verified payments.</p> : (
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-[#777777] uppercase">
                  <th className="pb-2">Period</th><th className="pb-2 text-right">Revenue (INR)</th><th className="pb-2 text-right">Transactions</th>
                </tr></thead>
                <tbody className="divide-y divide-black/5">
                  {analytics.monthlyRevenueSeries.map(r => (
                    <tr key={`${r._id.year}-${r._id.month}`}>
                      <td className="py-2">{MONTHS[r._id.month]} {r._id.year}</td>
                      <td className="py-2 text-right font-semibold text-emerald-600">₹{(r.revenue || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2 text-right text-[#777777]">{r.transactions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

