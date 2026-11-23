import React, { useEffect, useState } from 'react';
import { api } from '../api/client';

interface DashboardMetrics {
  totalCustomers: number;
  activeCustomers: number;
  totalStaff: number;
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  pendingBookings: number;
  pendingEnquiries: number;
  pendingQuotations: number;
  openComplaints: number;
  totalRevenue: number;
  monthlyRevenue: number;
  pendingPayments: number;
  customerRatings: number;
}

export const DashboardPage: React.FC = () => {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/reports/dashboard')
      .then((res) => setMetrics(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Unable to load live database metrics'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="text-sm text-[#777777]">Loading studio metrics…</div>;
  }

  if (error || !metrics) {
    return (
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
        {error || 'No metrics available yet.'}
      </div>
    );
  }

  const cards = [
    { label: 'Total Revenue', value: `₹${metrics.totalRevenue.toLocaleString('en-IN')}`, sub: `₹${metrics.monthlyRevenue.toLocaleString('en-IN')} this month` },
    { label: 'Pending Payments', value: `₹${metrics.pendingPayments.toLocaleString('en-IN')}`, sub: `${metrics.pendingQuotations} pending quotations` },
    { label: 'Active Projects', value: metrics.activeProjects, sub: `${metrics.completedProjects} completed / ${metrics.totalProjects} total` },
    { label: 'Customers', value: metrics.totalCustomers, sub: `${metrics.activeCustomers} active accounts` },
    { label: 'Pending Bookings', value: metrics.pendingBookings, sub: `${metrics.pendingEnquiries} new enquiries awaiting review` },
    { label: 'Employees', value: metrics.totalStaff, sub: 'Admins, designers, technicians & support' },
    { label: 'Client Satisfaction', value: `${metrics.customerRatings || '—'} / 5`, sub: `${metrics.openComplaints} open tickets` },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-serif text-[#242424]">Executive Studio Overview</h1>
        <p className="text-sm text-[#777777]">Real-time operational & financial metrics aggregated from MongoDB.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-2xl p-6 border border-black/5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">{c.label}</p>
            <p className="text-3xl font-semibold text-[#242424] mt-2">{c.value}</p>
            <p className="text-xs text-[#B89B72] mt-2 font-medium">{c.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
