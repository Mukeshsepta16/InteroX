import React from 'react';

interface StatusBadgeProps {
  status: string;
}

type Tone = 'blue' | 'indigo' | 'purple' | 'yellow' | 'orange' | 'cyan' | 'green' | 'gray' | 'red' | 'teal';
const TONES: Record<Tone, string> = {
  blue: 'bg-blue-100 text-blue-700', indigo: 'bg-indigo-100 text-indigo-700', purple: 'bg-purple-100 text-purple-700',
  yellow: 'bg-yellow-100 text-yellow-700', orange: 'bg-orange-100 text-orange-700', cyan: 'bg-cyan-100 text-cyan-700',
  green: 'bg-green-100 text-green-700', gray: 'bg-gray-100 text-gray-600', red: 'bg-red-100 text-red-700', teal: 'bg-teal-100 text-teal-700',
};

// Keys are normalised (lower-case, no spaces/underscores) so "In Progress", "in_progress" and "inprogress" all match.
const TONE_BY_STATUS: Record<string, Tone> = {
  // projects
  newenquiry: 'blue', underreview: 'indigo', inspection: 'purple', quotation: 'yellow', approval: 'yellow', scheduled: 'teal',
  inprogress: 'orange', qualitycheck: 'cyan', completed: 'green', onhold: 'gray', cancelled: 'red',
  // bookings
  pending: 'yellow', confirmed: 'blue', rescheduled: 'purple',
  // quotations
  draft: 'gray', sent: 'blue', approved: 'green', rejected: 'red', revised: 'yellow', expired: 'gray',
  // invoices / payments
  issued: 'blue', partiallypaid: 'yellow', paid: 'green', overdue: 'red', created: 'blue', verified: 'green', failed: 'red', refunded: 'gray',
  // tickets
  open: 'red', escalated: 'orange', resolved: 'green', closed: 'gray',
  // priority
  low: 'blue', medium: 'yellow', high: 'orange', urgent: 'red',
  // users
  active: 'green', inactive: 'gray', suspended: 'red',
};

const norm = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, '');
const pretty = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const tone = TONE_BY_STATUS[norm(status || '')] || 'gray';
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${TONES[tone]}`}>
      {pretty(status || '—')}
    </span>
  );
};
