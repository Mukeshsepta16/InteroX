
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  CalendarCheck,
  Clock,
  CheckCircle2,
  ClipboardList,
  Wrench,
  Sparkles,
  FolderKanban,
  ArrowRight,
  MapPin,
  CalendarDays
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
  Th
} from '../components/ui';

interface Booking {
  _id: string;
  bookingNumber: string;
  serviceCategory: string;
  requestType?: string;
  description?: string;
  address?: string;
  timeSlot?: string;
  scheduledDate: string;
  status: string;
  photos?: string[];
  customerId?: {
    _id: string;
    name: string;
    phone?: string;
  };
  assignedTo?: {
    _id: string;
    name: string;
  };
}

const STATUSES = [
  'pending',
  'confirmed',
  'in_progress',
  'completed',
  'cancelled',
  'rescheduled'
];

const FIELD_STATUSES = ['in_progress', 'completed'];

const initialForm = {
  customerId: '',
  serviceCategory: '',
  requestType: 'service',
  scheduledDate: '',
  timeSlot: '',
  address: '',
  description: ''
};

export const BookingsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isAdmin =
    user?.role === 'admin' || user?.role === 'super_admin';

  const isField =
    user?.role === 'technician' ||
    user?.role === 'interior_designer';

  const isCustomer = user?.role === 'customer';

  const [rows, setRows] = useState<Booking[]>([]);
  const [customers, setCustomers] = useState<
    { _id: string; name: string; email: string }[]
  >([]);
  const [staff, setStaff] = useState<
    { _id: string; name: string; role: string }[]
  >([]);
  const [services, setServices] = useState<
    { _id: string; name: string }[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  const [open, setOpen] = useState<Booking | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState(initialForm);

  const load = useCallback(() => {
    setLoading(true);
    setError('');

    api
      .get('/bookings', {
        params: filter ? { status: filter } : {}
      })
      .then((r) => setRows(r.data.data || []))
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    api
      .get('/services')
      .then((r) => setServices(r.data.data || []))
      .catch(() => {});

    if (isAdmin) {
      api
        .get('/users', { params: { role: 'customer' } })
        .then((r) => setCustomers(r.data.data || []))
        .catch(() => {});

      api
        .get('/staff')
        .then((r) => setStaff(r.data.data || []))
        .catch(() => {});
    }
  }, [isAdmin]);

  const stats = useMemo(() => ({
    total: rows.length,
    pending: rows.filter((b) => b.status === 'pending').length,
    confirmed: rows.filter((b) => b.status === 'confirmed').length,
    completed: rows.filter((b) => b.status === 'completed').length
  }), [rows]);

  const patch = async (
    id: string,
    body: Record<string, unknown>
  ) => {
    try {
      await api.patch(`/bookings/${id}`, body);
      load();
      setOpen(null);
    } catch (e) {
      alert(errMsg(e, 'Update failed'));
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...form,
        scheduledDate: isCustomer
          ? new Date(`${form.scheduledDate}T12:00:00`).toISOString()
          : form.scheduledDate,
        ...(isCustomer ? { requestType: form.requestType } : {})
      };

      await api.post('/bookings', payload);

      setShowAdd(false);
      setForm(initialForm);
      load();
    } catch (err) {
      alert(errMsg(err, 'Could not create booking'));
    } finally {
      setSaving(false);
    }
  };

  const openCustomerRequest = (type: string) => {
    setForm({
      ...initialForm,
      requestType: type,
      serviceCategory:
        type === 'site_inspection'
          ? 'Site Inspection'
          : type === 'consultation'
            ? 'Design Consultation'
            : ''
    });

    setShowAdd(true);
  };

  const openAdminRequest = () => {
    setForm(initialForm);
    setShowAdd(true);
  };

  return (
    <div className="space-y-6">

      <PageHeader
        title={isCustomer ? 'My Bookings' : 'Bookings & Service Requests'}
        subtitle={
          isCustomer
            ? 'Manage your appointments, service requests and upcoming visits.'
            : 'Consultations, site inspections, repairs and custom work requested by customers.'
        }
        action={
          isAdmin && (
            <button
              className={btnPrimary}
              onClick={openAdminRequest}
            >
              <Plus className="w-4 h-4" />
              New booking
            </button>
          )
        }
      />

      {/* CUSTOMER WELCOME BANNER */}
      {isCustomer && (
        <div className="relative overflow-hidden rounded-2xl bg-[#1C1C1C] p-6 sm:p-8 text-white">
          <div className="relative z-10 max-w-xl">
            <p className="text-xs uppercase tracking-[0.2em] text-[#B89B72] font-semibold mb-3">
              INTERIOX SERVICES
            </p>

            <h2 className="font-serif text-2xl sm:text-3xl mb-3">
              Your space deserves the best.
            </h2>

            <p className="text-sm text-white/60 leading-relaxed mb-6">
              Book an expert consultation, schedule a site visit,
              or request professional interior services.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => openCustomerRequest('service')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#B89B72] px-5 py-3 text-sm font-semibold text-white hover:bg-[#a78961] transition"
              >
                <Plus className="w-4 h-4" />
                Book a Service
              </button>

              <button
                onClick={() => openCustomerRequest('site_inspection')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-sm text-white hover:bg-white/10 transition"
              >
                <MapPin className="w-4 h-4" />
                Request Site Inspection
              </button>
            </div>
          </div>

          <div className="absolute right-8 bottom-[-25px] opacity-10">
            <CalendarCheck className="w-48 h-48" />
          </div>
        </div>
      )}

      {/* QUICK ACTIONS */}
      {isCustomer && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-serif text-xl text-[#252525]">
                Quick Actions
              </h2>
              <p className="text-xs text-[#888] mt-1">
                Explore more ways to improve your space.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

            <button
              onClick={() => navigate('/repairs')}
              className="group text-left rounded-xl border border-black/5 bg-white p-5 hover:border-[#B89B72]/60 hover:shadow-md transition"
            >
              <div className="w-11 h-11 rounded-xl bg-[#F7F1E8] text-[#B89B72] flex items-center justify-center mb-4">
                <Wrench className="w-5 h-5" />
              </div>

              <h3 className="font-semibold text-sm mb-1">
                Repairs & Maintenance
              </h3>

              <p className="text-xs text-[#888] leading-relaxed">
                Get professional help for electrical, plumbing,
                furniture and other repairs.
              </p>

              <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#B89B72]">
                Request repair
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
              </span>
            </button>

            <button
              onClick={() => navigate('/ai-studio')}
              className="group text-left rounded-xl border border-black/5 bg-white p-5 hover:border-[#B89B72]/60 hover:shadow-md transition"
            >
              <div className="w-11 h-11 rounded-xl bg-[#F7F1E8] text-[#B89B72] flex items-center justify-center mb-4">
                <Sparkles className="w-5 h-5" />
              </div>

              <h3 className="font-semibold text-sm mb-1">
                AI Interior Studio
              </h3>

              <p className="text-xs text-[#888] leading-relaxed">
                Explore creative interior ideas and visualize
                your dream room.
              </p>

              <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#B89B72]">
                Explore designs
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
              </span>
            </button>

            <button
              onClick={() => navigate('/projects')}
              className="group text-left rounded-xl border border-black/5 bg-white p-5 hover:border-[#B89B72]/60 hover:shadow-md transition"
            >
              <div className="w-11 h-11 rounded-xl bg-[#F7F1E8] text-[#B89B72] flex items-center justify-center mb-4">
                <FolderKanban className="w-5 h-5" />
              </div>

              <h3 className="font-semibold text-sm mb-1">
                My Projects
              </h3>

              <p className="text-xs text-[#888] leading-relaxed">
                Track your interior design projects and
                their progress.
              </p>

              <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#B89B72]">
                View projects
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
              </span>
            </button>

          </div>
        </div>
      )}

      {/* BOOKING SUMMARY */}
      {!loading && !error && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: 'Total Bookings',
              value: stats.total,
              icon: ClipboardList
            },
            {
              label: 'Pending',
              value: stats.pending,
              icon: Clock
            },
            {
              label: 'Confirmed',
              value: stats.confirmed,
              icon: CalendarCheck
            },
            {
              label: 'Completed',
              value: stats.completed,
              icon: CheckCircle2
            }
          ].map((item) => {
            const Icon = item.icon;

            return (
              <Card key={item.label} className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-[#888]">
                    {item.label}
                  </span>

                  <Icon className="w-4 h-4 text-[#B89B72]" />
                </div>

                <p className="text-2xl font-semibold text-[#252525]">
                  {item.value}
                </p>
              </Card>
            );
          })}
        </div>
      )}

      {/* BOOKINGS LIST */}
      <div className="space-y-4">

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl text-[#252525]">
              {isCustomer ? 'Your Appointments' : 'All Bookings'}
            </h2>

            <p className="text-xs text-[#888] mt-1">
              {isCustomer
                ? 'View and track your service requests.'
                : 'Manage customer appointments and assignments.'}
            </p>
          </div>

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className={`${inputCls} !w-auto`}
          >
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <Loading what="bookings" />
        ) : error ? (
          <ErrorBox message={error} onRetry={load} />
        ) : (
          <Card className="overflow-x-auto">

            {rows.length === 0 ? (
              <div className="py-12 px-5 text-center">
                <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-[#F7F1E8] flex items-center justify-center">
                  <CalendarDays className="w-8 h-8 text-[#B89B72]" />
                </div>

                <h3 className="font-serif text-xl text-[#252525] mb-2">
                  No bookings yet
                </h3>

                <p className="text-sm text-[#888] max-w-md mx-auto mb-6">
                  Your service appointments will appear here.
                  Start by booking a consultation or requesting
                  a site inspection.
                </p>

                {isCustomer && (
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      onClick={() => openCustomerRequest('service')}
                      className={btnPrimary}
                    >
                      <Plus className="w-4 h-4" />
                      Book a Service
                    </button>

                    <button
                      onClick={() => openCustomerRequest('consultation')}
                      className="rounded-lg border border-[#B89B72] px-4 py-2.5 text-sm text-[#A78961] hover:bg-[#F7F1E8] transition"
                    >
                      Design Consultation
                    </button>
                  </div>
                )}

                {isAdmin && (
                  <button
                    onClick={openAdminRequest}
                    className={btnPrimary}
                  >
                    <Plus className="w-4 h-4" />
                    Create Booking
                  </button>
                )}
              </div>
            ) : isCustomer ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4">
                {rows.map((b) => (
                  <div
                    key={b._id}
                    className="rounded-xl border border-black/5 p-5 hover:shadow-sm transition"
                  >
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-[#999] mb-1">
                          {b.bookingNumber}
                        </p>

                        <h3 className="font-semibold text-[#252525]">
                          {b.serviceCategory}
                        </h3>
                      </div>

                      <StatusBadge status={b.status} />
                    </div>

                    <div className="space-y-2 text-xs text-[#777]">
                      <p className="flex items-center gap-2">
                        <CalendarCheck className="w-4 h-4 text-[#B89B72]" />
                        {fmtDate(b.scheduledDate)}
                      </p>

                      {b.timeSlot && (
                        <p className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#B89B72]" />
                          {b.timeSlot}
                        </p>
                      )}

                      {b.address && (
                        <p className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-[#B89B72]" />
                          <span className="truncate">{b.address}</span>
                        </p>
                      )}
                    </div>

                    {b.description && (
                      <p className="text-xs text-[#888] mt-4 leading-relaxed">
                        {b.description}
                      </p>
                    )}

                    <div className="mt-4 pt-4 border-t border-black/5 flex items-center justify-between">
                      <span className="text-xs text-[#999]">
                        {b.assignedTo?.name
                          ? `Assigned: ${b.assignedTo.name}`
                          : 'Awaiting assignment'}
                      </span>

                      <button
                        onClick={() => setOpen(b)}
                        className="text-xs font-semibold text-[#B89B72] hover:underline"
                      >
                        View details
                        <ArrowRight className="inline w-3 h-3 ml-1" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-black/5 bg-[#F7F4EF]">
                    <Th>Ref</Th>
                    <Th>Service</Th>
                    <Th>Customer</Th>
                    <Th>Date</Th>
                    <Th>Status</Th>
                    <Th>Assigned</Th>
                    <Th />
                  </tr>
                </thead>

                <tbody>
                  {rows.map((b) => (
                    <tr
                      key={b._id}
                      className="border-b border-black/5 hover:bg-[#F7F4EF]/50"
                    >
                      <Td className="font-mono text-xs">
                        {b.bookingNumber}
                      </Td>

                      <Td className="font-medium">
                        {b.serviceCategory}
                      </Td>

                      <Td>{b.customerId?.name || '—'}</Td>

                      <Td>
                        {fmtDate(b.scheduledDate)}
                        <div className="text-[11px] text-[#777777]">
                          {b.timeSlot}
                        </div>
                      </Td>

                      <Td>
                        <StatusBadge status={b.status} />
                      </Td>

                      <Td>
                        {b.assignedTo?.name || (
                          <span className="text-[#999]">
                            Unassigned
                          </span>
                        )}
                      </Td>

                      <Td>
                        <button
                          className="text-xs underline text-[#B89B72]"
                          onClick={() => setOpen(b)}
                        >
                          Manage
                        </button>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        )}
      </div>

      {/* BOOKING DETAILS MODAL */}
      {open && (
        <Modal
          title={`${open.bookingNumber} · ${open.serviceCategory}`}
          onClose={() => setOpen(null)}
        >
          <div className="space-y-3 text-sm">
            <p>{open.description || 'No description provided.'}</p>

            <p className="text-xs text-[#777777]">
              📍 {open.address || 'No address'} ·{' '}
              {open.customerId?.name}
              {open.customerId?.phone && ` · ${open.customerId.phone}`}
            </p>

            {open.photos && open.photos.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                {open.photos.map((p) => (
                  <a
                    key={p}
                    href={mediaUrl(p)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <img
                      src={mediaUrl(p)}
                      alt="Booking attachment"
                      className="w-24 h-24 object-cover rounded-lg"
                    />
                  </a>
                ))}
              </div>
            )}

            <Field label="Status">
              <select
                className={inputCls}
                value={open.status}
                onChange={(e) =>
                  patch(open._id, { status: e.target.value })
                }
                disabled={!isAdmin && !isField}
              >
                {(isAdmin
                  ? STATUSES
                  : isField
                    ? FIELD_STATUSES
                    : [open.status]
                ).map((s) => (
                  <option key={s} value={s}>
                    {s.replace('_', ' ')}
                  </option>
                ))}

                {!(isAdmin ? STATUSES : FIELD_STATUSES).includes(
                  open.status
                ) && (
                  <option value={open.status}>
                    {open.status}
                  </option>
                )}
              </select>
            </Field>

            {isAdmin && (
              <Field label="Assign to">
                <select
                  className={inputCls}
                  value={open.assignedTo?._id || ''}
                  onChange={(e) =>
                    patch(open._id, {
                      assignedTo: e.target.value
                    })
                  }
                >
                  <option value="">Unassigned</option>

                  {staff
                    .filter((s) =>
                      ['technician', 'interior_designer'].includes(s.role)
                    )
                    .map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.name} ({s.role.replace('_', ' ')})
                      </option>
                    ))}
                </select>
              </Field>
            )}
          </div>
        </Modal>
      )}

      {/* CREATE BOOKING / CUSTOMER REQUEST MODAL */}
      {showAdd && (
        <Modal
          title={isCustomer ? 'Request a Service' : 'New booking'}
          onClose={() => setShowAdd(false)}
        >
          <form onSubmit={create} className="space-y-3">

            {isAdmin && (
              <Field label="Customer *">
                <select
                  required
                  className={inputCls}
                  value={form.customerId}
                  onChange={(e) =>
                    setForm({ ...form, customerId: e.target.value })
                  }
                >
                  <option value="">Select customer…</option>

                  {customers.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} — {c.email}
                    </option>
                  ))}
                </select>
              </Field>
            )}

            {isCustomer && (
              <Field label="Request Type *">
                <select
                  required
                  className={inputCls}
                  value={form.requestType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      requestType: e.target.value
                    })
                  }
                >
                  <option value="service">General Service</option>
                  <option value="consultation">Design Consultation</option>
                  <option value="site_inspection">Site Inspection</option>
                </select>
              </Field>
            )}

            <Field label="Service *">
              <input
                required
                list="svc"
                className={inputCls}
                value={form.serviceCategory}
                onChange={(e) =>
                  setForm({
                    ...form,
                    serviceCategory: e.target.value
                  })
                }
                placeholder="e.g. Interior Design, Plumbing…"
              />

              <datalist id="svc">
                {[
                  'Site Inspection',
                  'Design Consultation',
                  ...services.map((s) => s.name)
                ].map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Preferred Date *">
                <input
                  required
                  type="date"
                  min={new Date().toISOString().split('T')[0]}
                  className={inputCls}
                  value={form.scheduledDate}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      scheduledDate: e.target.value
                    })
                  }
                />
              </Field>

              <Field label="Time slot">
                <input
                  className={inputCls}
                  placeholder="10:00 AM – 12:00 PM"
                  value={form.timeSlot}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      timeSlot: e.target.value
                    })
                  }
                />
              </Field>
            </div>

            <Field label="Service Address *">
              <input
                required
                className={inputCls}
                value={form.address}
                onChange={(e) =>
                  setForm({
                    ...form,
                    address: e.target.value
                  })
                }
                placeholder="Enter your complete address"
              />
            </Field>

            <Field label="Describe what you need">
              <textarea
                rows={3}
                className={inputCls}
                value={form.description}
                onChange={(e) =>
                  setForm({
                    ...form,
                    description: e.target.value
                  })
                }
                placeholder="Tell us about your requirements..."
              />
            </Field>

            <button
              type="submit"
              disabled={saving}
              className={`${btnPrimary} w-full justify-center disabled:opacity-50`}
            >
              {saving ? 'Submitting...' : 'Submit Request'}
              {!saving && <ArrowRight className="w-4 h-4" />}
            </button>

            {isCustomer && (
              <p className="text-[11px] text-center text-[#999]">
                Your request will be submitted for confirmation
                by the InterioX team.
              </p>
            )}
          </form>
        </Modal>
      )}
    </div>
  );
};
