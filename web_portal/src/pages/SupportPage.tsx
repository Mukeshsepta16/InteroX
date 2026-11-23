
import React, { useCallback, useEffect, useState } from 'react';
import {
  Star,
  Headphones,
  Plus,
  MessageCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  Ticket,
  RefreshCw,
} from 'lucide-react';
import { api, errMsg, mediaUrl } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import {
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
  Th,
} from '../components/ui';

const STATUSES = ['open', 'in_progress', 'escalated', 'resolved', 'closed'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const CATEGORIES = [
  'General Enquiry',
  'Booking',
  'Project',
  'Payment',
  'Service',
  'Technical Issue',
  'Other',
];

const initialForm = {
  subject: '',
  category: 'General Enquiry',
  priority: 'medium',
  description: '',
};

export const SupportPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin =
    user?.role === 'admin' || user?.role === 'super_admin';

  const [tab, setTab] = useState<'tickets' | 'reviews'>('tickets');
  const [tickets, setTickets] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [desk, setDesk] = useState<{ _id: string; name: string }[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  const [open, setOpen] = useState<any | null>(null);
  const [reply, setReply] = useState('');
  const [resolution, setResolution] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError('');

    Promise.all([
      api.get('/support', {
        params: filter ? { status: filter } : {},
      }),
      api.get('/reviews'),
    ])
      .then(([t, r]) => {
        setTickets(t.data.data || []);
        setReviews(r.data.data || []);
      })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (isAdmin) {
      api
        .get('/staff')
        .then((r) => {
          setDesk(
            (r.data.data || []).filter((s: any) =>
              ['customer_support', 'admin', 'super_admin'].includes(s.role)
            )
          );
        })
        .catch(() => {});
    }
  }, [isAdmin]);

  const refreshOpen = async (id: string) => {
    const r = await api.get(`/support/${id}`);
    setOpen(r.data.data);
    setResolution(r.data.data.resolution || '');
    load();
  };

  const patch = async (body: Record<string, unknown>) => {
    if (!open?._id) return;

    try {
      await api.patch(`/support/${open._id}`, body);
      await refreshOpen(open._id);
    } catch (e) {
      alert(errMsg(e));
    }
  };

  const send = async () => {
    if (!open?._id || !reply.trim()) return;

    try {
      await api.post(`/support/${open._id}/replies`, {
        message: reply.trim(),
      });
      setReply('');
      await refreshOpen(open._id);
    } catch (e) {
      alert(errMsg(e));
    }
  };

  const publish = async (id: string, isPublished: boolean) => {
    try {
      await api.patch(`/reviews/${id}`, { isPublished });
      load();
    } catch (e) {
      alert(errMsg(e));
    }
  };

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.subject.trim() || !form.description.trim()) {
      alert('Please enter a subject and describe your issue.');
      return;
    }

    setCreating(true);

    try {
      await api.post('/support', {
        subject: form.subject.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
      });

      setForm(initialForm);
      setCreateOpen(false);
      setTab('tickets');
      setFilter('');
      load();

      alert('Your support ticket has been submitted successfully.');
    } catch (e) {
      alert(errMsg(e));
    } finally {
      setCreating(false);
    }
  };

  const openTicket = (ticket: any) => {
    setOpen(ticket);
    setResolution(ticket.resolution || '');
    setReply('');
  };

  const totalOpen = tickets.filter((t) =>
    ['open', 'in_progress', 'escalated'].includes(t.status)
  ).length;

  const totalResolved = tickets.filter((t) =>
    ['resolved', 'closed'].includes(t.status)
  ).length;

  const urgentTickets = tickets.filter(
    (t) =>
      ['high', 'urgent'].includes(t.priority) &&
      !['resolved', 'closed'].includes(t.status)
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title="Customer Support"
          subtitle="Get help, track your requests and share your experience."
        />

        <button
          onClick={() => setCreateOpen(true)}
          className={`${btnPrimary} flex items-center justify-center gap-2`}
        >
          <Plus size={17} />
          Raise a Ticket
        </button>
      </div>

      {/* Welcome banner */}
      <div className="relative overflow-hidden rounded-2xl bg-[#242424] text-white p-6 sm:p-8">
        <div className="absolute -right-10 -top-16 w-64 h-64 rounded-full bg-[#B89B72]/20 blur-3xl" />

        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center gap-2 text-[#D9C5A5] text-sm mb-3">
            <Headphones size={18} />
            INTERIOX CUSTOMER CARE
          </div>

          <h2 className="text-2xl sm:text-3xl font-semibold mb-2">
            We're here to help.
          </h2>

          <p className="text-white/65 text-sm leading-6 max-w-xl">
            Have a question about your booking, project or service?
            Raise a ticket and our support team will help you resolve it.
          </p>

          <button
            onClick={() => setCreateOpen(true)}
            className="mt-5 px-5 py-2.5 rounded-xl bg-[#B89B72] hover:bg-[#A98B62] text-white text-sm font-medium transition"
          >
            Contact Support
          </button>
        </div>

        <Headphones
          size={120}
          className="absolute right-10 bottom-5 text-white/5 hidden sm:block"
        />
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#777]">Total Tickets</p>
              <p className="text-2xl font-semibold mt-2">
                {tickets.length}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#B89B72]/10 text-[#B89B72]">
              <Ticket size={22} />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#777]">Active Tickets</p>
              <p className="text-2xl font-semibold mt-2">{totalOpen}</p>
            </div>
            <div className="p-3 rounded-xl bg-blue-50 text-blue-600">
              <Clock size={22} />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#777]">Resolved</p>
              <p className="text-2xl font-semibold mt-2">
                {totalResolved}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-green-50 text-green-600">
              <CheckCircle2 size={22} />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#777]">High Priority</p>
              <p className="text-2xl font-semibold mt-2">
                {urgentTickets}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-red-50 text-red-500">
              <AlertCircle size={22} />
            </div>
          </div>
        </Card>
      </div>

      {/* Tabs and filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['tickets', 'reviews'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-5 py-2 rounded-xl text-sm capitalize transition ${
                tab === t
                  ? 'bg-[#242424] text-white'
                  : 'bg-white border border-black/10 text-[#555] hover:bg-[#F7F4EF]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'tickets' && (
          <div className="flex items-center gap-2">
            <select
              className={`${inputCls} !w-auto`}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace('_', ' ')}
                </option>
              ))}
            </select>

            <button
              onClick={load}
              className="p-2.5 rounded-xl border border-black/10 bg-white hover:bg-[#F7F4EF]"
              title="Refresh"
            >
              <RefreshCw size={17} />
            </button>
          </div>
        )}
      </div>

      {/* Main content */}
      {loading ? (
        <Loading what="support data" />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : tab === 'tickets' ? (
        <Card className="overflow-hidden">
          {tickets.length === 0 ? (
            <div className="py-10">
              <Empty
                icon="🎧"
                title="No support tickets yet"
                hint="If you need assistance, create a ticket and our support team will get back to you."
              />

              <div className="text-center mt-4">
                <button
                  onClick={() => setCreateOpen(true)}
                  className={`${btnPrimary} inline-flex items-center gap-2`}
                >
                  <Plus size={16} />
                  Create Your First Ticket
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-[#F7F4EF]">
                    <Th>Ticket</Th>
                    <Th>Subject</Th>
                    <Th>Customer</Th>
                    <Th>Priority</Th>
                    <Th>Status</Th>
                    <Th>Opened</Th>
                    <Th />
                  </tr>
                </thead>

                <tbody>
                  {tickets.map((t) => (
                    <tr
                      key={t._id}
                      className="border-b border-black/5 hover:bg-[#FAF9F6] transition"
                    >
                      <Td className="font-mono text-xs">
                        {t.ticketNumber}
                      </Td>
                      <Td className="font-medium">{t.subject}</Td>
                      <Td>{t.customerId?.name || 'Customer'}</Td>
                      <Td>
                        <StatusBadge status={t.priority} />
                      </Td>
                      <Td>
                        <StatusBadge status={t.status} />
                      </Td>
                      <Td>{fmtDate(t.createdAt)}</Td>
                      <Td>
                        <button
                          className="text-xs font-medium text-[#B89B72] hover:underline"
                          onClick={() => openTicket(t)}
                        >
                          View Details
                        </button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card className="divide-y divide-black/5">
          {reviews.length === 0 ? (
            <div className="py-10">
              <Empty
                icon="⭐"
                title="No reviews yet"
                hint="Customer reviews will appear here."
              />
            </div>
          ) : (
            reviews.map((r) => (
              <div
                key={r._id}
                className="p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 hover:bg-[#FAF9F6] transition"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1 text-[#B89B72]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < r.rating ? 'fill-current' : 'opacity-25'
                        }`}
                      />
                    ))}
                    <span className="ml-2 text-xs text-[#777]">
                      {r.customerId?.name} · {fmtDate(r.createdAt)}
                    </span>
                  </div>

                  {r.title && (
                    <p className="font-medium mt-2">{r.title}</p>
                  )}
                  <p className="text-sm text-[#555] mt-1">{r.comment}</p>

                  {r.photos?.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {r.photos.map((p: string) => (
                        <img
                          key={p}
                          src={mediaUrl(p)}
                          alt="Customer review"
                          className="w-16 h-16 object-cover rounded-lg"
                        />
                      ))}
                    </div>
                  )}
                </div>

                {isAdmin && (
                  <button
                    className="text-xs underline text-[#B89B72] whitespace-nowrap"
                    onClick={() => publish(r._id, !r.isPublished)}
                  >
                    {r.isPublished ? 'Unpublish' : 'Publish'}
                  </button>
                )}
              </div>
            ))
          )}
        </Card>
      )}

      {/* Create ticket modal */}
      {createOpen && (
        <Modal
          title="Create Support Ticket"
          size="lg"
          onClose={() => setCreateOpen(false)}
        >
          <form onSubmit={createTicket} className="space-y-4">
            <div className="p-3 rounded-xl bg-[#F7F4EF] flex gap-3 items-start">
              <MessageCircle
                className="text-[#B89B72] shrink-0 mt-0.5"
                size={20}
              />
              <p className="text-xs text-[#666] leading-5">
                Describe your issue clearly. Our support team will review
                your request and respond through this ticket.
              </p>
            </div>

            <Field label="Subject">
              <input
                className={inputCls}
                placeholder="Example: Need help with my booking"
                value={form.subject}
                onChange={(e) =>
                  setForm({ ...form, subject: e.target.value })
                }
                required
                maxLength={120}
              />
            </Field>

            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Category">
                <select
                  className={inputCls}
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Priority">
                <select
                  className={inputCls}
                  value={form.priority}
                  onChange={(e) =>
                    setForm({ ...form, priority: e.target.value })
                  }
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Describe your issue">
              <textarea
                rows={5}
                className={inputCls}
                placeholder="Explain what happened and how we can help..."
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                required
                maxLength={3000}
              />
            </Field>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-xl border border-black/10 text-sm hover:bg-[#F7F4EF]"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  creating ||
                  !form.subject.trim() ||
                  !form.description.trim()
                }
                className={`${btnPrimary} flex items-center gap-2 disabled:opacity-50`}
              >
                <Send size={15} />
                {creating ? 'Submitting...' : 'Submit Ticket'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Ticket details modal */}
      {open && (
        <Modal
          title={`${open.ticketNumber} · ${open.subject}`}
          size="lg"
          onClose={() => setOpen(null)}
        >
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2 items-center">
              <StatusBadge status={open.status} />
              <StatusBadge status={open.priority} />
            </div>

            <p className="text-xs text-[#777]">
              {open.customerId?.name} · {open.customerId?.email} · {open.category}
            </p>

            <div className="p-4 bg-[#F7F4EF] rounded-xl">
              <p className="text-xs font-semibold text-[#777] mb-2">
                ORIGINAL MESSAGE
              </p>
              <p className="whitespace-pre-wrap leading-6">
                {open.description}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Status">
                <select
                  className={inputCls}
                  value={open.status}
                  onChange={(e) => patch({ status: e.target.value })}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Priority">
                <select
                  className={inputCls}
                  value={open.priority}
                  onChange={(e) => patch({ priority: e.target.value })}
                >
                  {PRIORITIES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>

              {isAdmin && (
                <Field label="Assigned to">
                  <select
                    className={inputCls}
                    value={open.assignedTo?._id || ''}
                    onChange={(e) =>
                      patch({ assignedTo: e.target.value })
                    }
                  >
                    <option value="">Unassigned</option>
                    {desk.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </div>

            <div>
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <MessageCircle size={17} />
                Conversation
              </h3>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {(open.replies || []).length === 0 ? (
                  <p className="text-xs text-[#888] text-center py-5">
                    No replies yet. Start the conversation below.
                  </p>
                ) : (
                  open.replies.map((r: any, i: number) => (
                    <div
                      key={i}
                      className={`p-3 rounded-xl ${
                        r.authorRole === 'customer'
                          ? 'bg-white border border-black/5'
                          : 'bg-[#B89B72]/10'
                      }`}
                    >
                      <div className="text-[11px] text-[#777] mb-1">
                        {r.authorName} (
                        {String(r.authorRole).replace('_', ' ')}) ·{' '}
                        {fmtDate(r.at)}
                      </div>
                      <p className="whitespace-pre-wrap leading-5">
                        {r.message}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                className={inputCls}
                placeholder="Write a reply..."
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
              <button
                disabled={!reply.trim()}
                onClick={send}
                className={`${btnPrimary} flex items-center justify-center gap-2 disabled:opacity-50`}
              >
                <Send size={15} />
                Reply
              </button>
            </div>

            <Field label="Resolution note">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  className={inputCls}
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                  placeholder="Add resolution details..."
                />
                <button
                  className={`${btnPrimary} whitespace-nowrap`}
                  onClick={() =>
                    patch({ resolution, status: 'resolved' })
                  }
                >
                  Resolve Ticket
                </button>
              </div>
            </Field>
          </div>
        </Modal>
      )}
    </div>
  );
};
