
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  ChevronDown,
  ChevronUp,
  Filter,
  Camera,
  Sparkles,
  FolderKanban,
  MessageSquare,
  ArrowRight,
  MapPin,
  CalendarDays,
  CheckCircle2,
  Clock,
  ClipboardList
} from 'lucide-react';

import { api, errMsg, mediaUrl, uploadImage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import {
  btnGhost,
  btnPrimary,
  Card,
  Empty,
  ErrorBox,
  Field,
  fmtDate,
  fmtINR,
  inputCls,
  Loading,
  PageHeader,
  Td,
  Th
} from '../components/ui';

interface Person {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
}

interface Update {
  note?: string;
  status?: string;
  photos?: string[];
  byName?: string;
  byRole?: string;
  at: string;
}

interface Project {
  _id: string;
  projectCode: string;
  title: string;
  description?: string;
  status: string;
  progressPercentage: number;
  budgetInr?: number;
  customerId?: Person;
  assignedDesignerId?: Person;
  assignedTechnicianId?: Person;
  startDate?: string;
  endDate?: string;
  address?: string;
  notes?: string;
  roomType?: string;
  designStyle?: string;
  progressUpdates?: Update[];
  isPortfolioPublished?: boolean;
  location?: string;
  beforeImageUrls?: string[];
  afterImageUrls?: string[];
  materialsUsed?: string[];
  durationLabel?: string;
  customerFeedback?: string;
}

// Project lifecycle
const FLOW = [
  'New Enquiry',
  'Under Review',
  'Inspection',
  'Quotation',
  'Approval',
  'Scheduled',
  'In Progress',
  'Quality Check',
  'Completed'
];

const ALL_STATUSES = [...FLOW, 'On Hold', 'Cancelled'];
const FIELD_STATUSES = ['Scheduled', 'In Progress', 'Quality Check'];

export const ProjectsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const isAdmin =
    user?.role === 'admin' || user?.role === 'super_admin';

  const isCustomer = user?.role === 'customer';

  const canUpdate =
    isAdmin ||
    user?.role === 'interior_designer' ||
    user?.role === 'technician';

  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Person[]>([]);
  const [staff, setStaff] = useState<(Person & { role: string })[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    title: '',
    customerId: '',
    description: '',
    budgetInr: '',
    roomType: '',
    designStyle: '',
    address: ''
  });

  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError('');

    api
      .get('/projects', {
        params: filterStatus ? { status: filterStatus } : {}
      })
      .then((r) => setProjects(r.data.data || []))
      .catch((e) =>
        setError(errMsg(e, 'Failed to load projects'))
      )
      .finally(() => setLoading(false));
  }, [filterStatus]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isAdmin) return;

    api
      .get('/users', { params: { role: 'customer' } })
      .then((r) => setCustomers(r.data.data || []))
      .catch(() => {});

    api
      .get('/staff')
      .then((r) => setStaff(r.data.data || []))
      .catch(() => {});
  }, [isAdmin]);

  const patch = async (
    id: string,
    body: Record<string, unknown>
  ) => {
    try {
      await api.patch(`/projects/${id}`, body);
      load();
    } catch (e) {
      alert(errMsg(e, 'Update failed'));
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);

    try {
      await api.post('/projects', {
        ...form,
        budgetInr: form.budgetInr
          ? Number(form.budgetInr)
          : undefined
      });

      setShowAdd(false);

      setForm({
        title: '',
        customerId: '',
        description: '',
        budgetInr: '',
        roomType: '',
        designStyle: '',
        address: ''
      });

      load();
    } catch (err) {
      alert(errMsg(err, 'Failed to create project'));
    } finally {
      setBusy(false);
    }
  };

  const statusOptions = isAdmin
    ? ALL_STATUSES
    : user?.role === 'technician'
      ? FIELD_STATUSES
      : ALL_STATUSES.filter(
          (s) =>
            !['Completed', 'Cancelled', 'On Hold'].includes(s)
        );

  const stats = useMemo(
    () => ({
      total: projects.length,
      active: projects.filter(
        (p) =>
          !['Completed', 'Cancelled', 'On Hold'].includes(p.status)
      ).length,
      completed: projects.filter(
        (p) => p.status === 'Completed'
      ).length,
      pending: projects.filter(
        (p) =>
          ['New Enquiry', 'Under Review', 'Inspection'].includes(
            p.status
          )
      ).length
    }),
    [projects]
  );

  return (
    <div className="space-y-6">

      <PageHeader
        title={isCustomer ? 'My Projects' : 'Projects Lifecycle'}
        subtitle={
          isAdmin
            ? 'Every enquiry and project, from New Enquiry through Completed.'
            : isCustomer
              ? 'Your interior design projects, progress and updates.'
              : 'Projects assigned to you.'
        }
        action={
          isAdmin && (
            <button
              className={btnPrimary}
              onClick={() => setShowAdd(true)}
            >
              <Plus className="w-4 h-4" />
              Add Project
            </button>
          )
        }
      />

      {/* CUSTOMER PROJECT BANNER */}
      {isCustomer && (
        <section className="relative overflow-hidden rounded-2xl bg-[#1C1C1C] p-6 sm:p-8 text-white">
          <div className="relative z-10 max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89B72] mb-3">
              YOUR DESIGN JOURNEY
            </p>

            <h2 className="font-serif text-2xl sm:text-3xl mb-3">
              Let's create a space you love.
            </h2>

            <p className="text-sm text-white/60 leading-relaxed mb-6">
              From the first idea to the final details,
              follow your interior design journey with InterioX.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/bookings')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#B89B72] px-5 py-3 text-sm font-semibold text-white hover:bg-[#a78961] transition"
              >
                <Plus className="w-4 h-4" />
                Start a Project
              </button>

              <button
                onClick={() => navigate('/ai-studio')}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-sm text-white hover:bg-white/10 transition"
              >
                <Sparkles className="w-4 h-4" />
                Explore Designs
              </button>
            </div>
          </div>

          <div className="absolute right-8 bottom-[-25px] opacity-10">
            <FolderKanban className="w-48 h-48" />
          </div>
        </section>
      )}

      {/* CUSTOMER QUICK ACTIONS */}
      {isCustomer && (
        <section>
          <div className="mb-4">
            <h2 className="font-serif text-xl text-[#252525]">
              Explore InterioX
            </h2>
            <p className="text-xs text-[#888] mt-1">
              Everything you need to bring your ideas to life.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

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
                Experiment with room styles and discover
                creative interior design ideas.
              </p>

              <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#B89B72]">
                Explore designs
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
              </span>
            </button>

            <button
              onClick={() => navigate('/support')}
              className="group text-left rounded-xl border border-black/5 bg-white p-5 hover:border-[#B89B72]/60 hover:shadow-md transition"
            >
              <div className="w-11 h-11 rounded-xl bg-[#F7F1E8] text-[#B89B72] flex items-center justify-center mb-4">
                <MessageSquare className="w-5 h-5" />
              </div>

              <h3 className="font-semibold text-sm mb-1">
                Contact a Designer
              </h3>

              <p className="text-xs text-[#888] leading-relaxed">
                Have questions or need guidance?
                Contact our team for assistance.
              </p>

              <span className="mt-4 inline-flex items-center gap-2 text-xs font-semibold text-[#B89B72]">
                Contact support
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
              </span>
            </button>

          </div>
        </section>
      )}

      {/* PROJECT SUMMARY */}
      {!loading && !error && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: 'Total Projects',
              value: stats.total,
              icon: ClipboardList
            },
            {
              label: 'Active Projects',
              value: stats.active,
              icon: Clock
            },
            {
              label: 'Completed',
              value: stats.completed,
              icon: CheckCircle2
            },
            {
              label: 'New Enquiries',
              value: stats.pending,
              icon: FolderKanban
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

      {/* FILTERS */}
      <div className="flex flex-wrap items-center gap-3">
        <Filter className="w-4 h-4 text-[#777777]" />

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={`${inputCls} !w-auto`}
        >
          <option value="">All statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>

        <span className="text-xs text-[#777777]">
          {projects.length} project
          {projects.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* PROJECTS */}
      {loading ? (
        <Loading what="projects" />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : (
        <Card className="overflow-x-auto">

          {projects.length === 0 ? (
            <div className="py-12 px-5 text-center">
              <div className="mx-auto mb-4 w-16 h-16 rounded-2xl bg-[#F7F1E8] flex items-center justify-center">
                <FolderKanban className="w-8 h-8 text-[#B89B72]" />
              </div>

              <h3 className="font-serif text-xl text-[#252525] mb-2">
                {isCustomer
                  ? 'Your design journey starts here'
                  : 'No projects yet'}
              </h3>

              <p className="text-sm text-[#888] max-w-md mx-auto mb-6">
                {isCustomer
                  ? 'You do not have any active projects yet. Book a consultation and our team can help you plan your dream space.'
                  : 'Customer enquiries from the mobile app appear here as New Enquiry.'}
              </p>

              {isCustomer && (
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    onClick={() => navigate('/bookings')}
                    className={btnPrimary}
                  >
                    <Plus className="w-4 h-4" />
                    Start a Project
                  </button>

                  <button
                    onClick={() => navigate('/ai-studio')}
                    className="rounded-lg border border-[#B89B72] px-4 py-2.5 text-sm text-[#A78961] hover:bg-[#F7F1E8] transition"
                  >
                    <Sparkles className="inline w-4 h-4 mr-2" />
                    Explore Designs
                  </button>

                  <button
                    onClick={() => navigate('/support')}
                    className="rounded-lg border border-black/10 px-4 py-2.5 text-sm text-[#555] hover:bg-[#F7F4EF] transition"
                  >
                    <MessageSquare className="inline w-4 h-4 mr-2" />
                    Contact Designer
                  </button>
                </div>
              )}

              {isAdmin && (
                <button
                  onClick={() => setShowAdd(true)}
                  className={btnPrimary}
                >
                  <Plus className="w-4 h-4" />
                  Add Project
                </button>
              )}
            </div>
          ) : isCustomer ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4">
              {projects.map((p) => (
                <div
                  key={p._id}
                  className="rounded-xl border border-black/5 bg-white p-5 hover:shadow-sm transition"
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#999] mb-1">
                        {p.projectCode}
                      </p>

                      <h3 className="font-semibold text-[#252525]">
                        {p.title}
                      </h3>
                    </div>

                    <StatusBadge status={p.status} />
                  </div>

                  <div className="mb-4">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="text-[#888]">Project progress</span>
                      <span className="font-semibold text-[#B89B72]">
                        {p.progressPercentage}%
                      </span>
                    </div>

                    <div className="h-2 rounded-full bg-[#F0EDE8] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#B89B72] transition-all"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(0, p.progressPercentage || 0)
                          )}%`
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-[#777]">
                    {p.address && (
                      <p className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#B89B72]" />
                        <span className="truncate">{p.address}</span>
                      </p>
                    )}

                    {p.startDate && (
                      <p className="flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-[#B89B72]" />
                        Started: {fmtDate(p.startDate)}
                      </p>
                    )}

                    {(p.roomType || p.designStyle) && (
                      <p>
                        {[
                          p.roomType,
                          p.designStyle
                        ].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-4 border-t border-black/5">
                    <button
                      onClick={() =>
                        setExpandedId(
                          expandedId === p._id ? null : p._id
                        )
                      }
                      className="flex items-center justify-between w-full text-xs font-semibold text-[#B89B72]"
                    >
                      View project details
                      {expandedId === p._id ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>

                    {expandedId === p._id && (
                      <div className="mt-4">
                        <ProjectDetail
                          project={p}
                          isAdmin={isAdmin}
                          canUpdate={canUpdate}
                          staff={staff}
                          statusOptions={statusOptions}
                          onPatch={(b) => patch(p._id, b)}
                          onChanged={load}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-black/5 bg-[#F7F4EF]">
                  <Th>Code</Th>
                  <Th>Title</Th>
                  <Th>Status</Th>
                  <Th>Progress</Th>
                  <Th>Customer</Th>
                  <Th>Budget</Th>
                  <Th />
                </tr>
              </thead>

              <tbody>
                {projects.map((p) => (
                  <React.Fragment key={p._id}>
                    <tr className="border-b border-black/5 hover:bg-[#F7F4EF]/50">
                      <Td className="font-mono text-xs">
                        {p.projectCode}
                      </Td>

                      <Td className="font-medium">
                        {p.title}
                      </Td>

                      <Td>
                        <StatusBadge status={p.status} />
                      </Td>

                      <Td>
                        <div className="w-28 h-2 bg-[#F0EDE8] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#B89B72]"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(0, p.progressPercentage || 0)
                              )}%`
                            }}
                          />
                        </div>

                        <span className="text-[11px] text-[#777777]">
                          {p.progressPercentage}%
                        </span>
                      </Td>

                      <Td>{p.customerId?.name || '—'}</Td>

                      <Td>
                        {p.budgetInr
                          ? fmtINR(p.budgetInr)
                          : '—'}
                      </Td>

                      <Td>
                        <button
                          onClick={() =>
                            setExpandedId(
                              expandedId === p._id ? null : p._id
                            )
                          }
                          className="p-1 text-[#777777]"
                        >
                          {expandedId === p._id ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </Td>
                    </tr>

                    {expandedId === p._id && (
                      <tr className="bg-[#F7F4EF]/60">
                        <td colSpan={7} className="px-6 py-5">
                          <ProjectDetail
                            project={p}
                            isAdmin={isAdmin}
                            canUpdate={canUpdate}
                            staff={staff}
                            statusOptions={statusOptions}
                            onPatch={(b) => patch(p._id, b)}
                            onChanged={load}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {/* ADD PROJECT MODAL */}
      {showAdd && (
        <Modal
          title="Add project"
          onClose={() => setShowAdd(false)}
        >
          <form onSubmit={create} className="space-y-3">
            <Field label="Customer *">
              <select
                required
                className={inputCls}
                value={form.customerId}
                onChange={(e) =>
                  setForm({
                    ...form,
                    customerId: e.target.value
                  })
                }
              >
                <option value="">Select a customer…</option>

                {customers.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} — {c.email}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Title *">
              <input
                required
                className={inputCls}
                value={form.title}
                onChange={(e) =>
                  setForm({ ...form, title: e.target.value })
                }
              />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Room type">
                <input
                  className={inputCls}
                  value={form.roomType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      roomType: e.target.value
                    })
                  }
                />
              </Field>

              <Field label="Style">
                <input
                  className={inputCls}
                  value={form.designStyle}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      designStyle: e.target.value
                    })
                  }
                />
              </Field>
            </div>

            <Field label="Budget (₹)">
              <input
                type="number"
                min="0"
                className={inputCls}
                value={form.budgetInr}
                onChange={(e) =>
                  setForm({
                    ...form,
                    budgetInr: e.target.value
                  })
                }
              />
            </Field>

            <Field label="Site address">
              <input
                className={inputCls}
                value={form.address}
                onChange={(e) =>
                  setForm({
                    ...form,
                    address: e.target.value
                  })
                }
              />
            </Field>

            <Field label="Description">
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
              />
            </Field>

            <button
              disabled={busy}
              className={`${btnPrimary} w-full`}
            >
              {busy ? 'Creating…' : 'Create project'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
};

// PROJECT DETAILS
const ProjectDetail: React.FC<{
  project: Project;
  isAdmin: boolean;
  canUpdate: boolean;
  staff: (Person & { role: string })[];
  statusOptions: string[];
  onPatch: (b: Record<string, unknown>) => void;
  onChanged: () => void;
}> = ({
  project: p,
  isAdmin,
  canUpdate,
  staff,
  statusOptions,
  onPatch,
  onChanged
}) => {
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(
    String(p.progressPercentage)
  );
  const [busy, setBusy] = useState(false);

  const addPhotos = async (
    files: FileList | null,
    into: (urls: string[]) => void
  ) => {
    if (!files?.length) return;

    setUploading(true);

    try {
      into(
        await Promise.all(
          Array.from(files).slice(0, 6).map(uploadImage)
        )
      );
    } catch (e) {
      alert(errMsg(e, 'Upload failed'));
    } finally {
      setUploading(false);
    }
  };

  const postUpdate = async () => {
    setBusy(true);

    try {
      await api.post(`/projects/${p._id}/progress`, {
        note,
        photos,
        progressPercentage: Number(progress)
      });

      setNote('');
      setPhotos([]);
      onChanged();
    } catch (e) {
      alert(errMsg(e, 'Could not post update'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6 text-sm">
      <div className="space-y-3">
        <p className="text-[#555]">
          {p.description || 'No description.'}
        </p>

        <div className="grid grid-cols-2 gap-2 text-xs text-[#777777]">
          <span>
            Customer:{' '}
            <b className="text-[#242424]">
              {p.customerId?.name}
            </b>{' '}
            {p.customerId?.phone && `· ${p.customerId.phone}`}
          </span>

          <span>
            Address:{' '}
            <b className="text-[#242424]">
              {p.address || '—'}
            </b>
          </span>

          <span>
            Room / style:{' '}
            <b className="text-[#242424]">
              {[p.roomType, p.designStyle]
                .filter(Boolean)
                .join(' · ') || '—'}
            </b>
          </span>

          <span>
            Dates:{' '}
            <b className="text-[#242424]">
              {fmtDate(p.startDate)} → {fmtDate(p.endDate)}
            </b>
          </span>
        </div>

        {canUpdate && (
          <div className="flex flex-wrap gap-3 items-end">
            <Field label="Status">
              <select
                className={`${inputCls} !w-auto`}
                value={p.status}
                onChange={(e) =>
                  onPatch({ status: e.target.value })
                }
              >
                {!statusOptions.includes(p.status) && (
                  <option>{p.status}</option>
                )}

                {statusOptions.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>

            {isAdmin && (
              <>
                <Field label="Designer">
                  <select
                    className={`${inputCls} !w-auto`}
                    value={p.assignedDesignerId?._id || ''}
                    onChange={(e) =>
                      onPatch({
                        assignedDesignerId: e.target.value
                      })
                    }
                  >
                    <option value="">Unassigned</option>

                    {staff
                      .filter(
                        (s) => s.role === 'interior_designer'
                      )
                      .map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </Field>

                <Field label="Technician">
                  <select
                    className={`${inputCls} !w-auto`}
                    value={p.assignedTechnicianId?._id || ''}
                    onChange={(e) =>
                      onPatch({
                        assignedTechnicianId: e.target.value
                      })
                    }
                  >
                    <option value="">Unassigned</option>

                    {staff
                      .filter((s) => s.role === 'technician')
                      .map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </Field>
              </>
            )}
          </div>
        )}

        {canUpdate && (
          <div className="p-3 bg-white rounded-xl border border-black/5 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
              Post a progress update
            </p>

            <textarea
              rows={2}
              className={inputCls}
              placeholder="What was done today?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            <div className="flex items-center gap-3 flex-wrap">
              <label className={`${btnGhost} cursor-pointer`}>
                <Camera className="w-4 h-4" />
                {uploading ? 'Uploading…' : 'Add photos'}

                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) =>
                    addPhotos(e.target.files, (u) =>
                      setPhotos((x) => [...x, ...u])
                    )
                  }
                />
              </label>

              <label className="text-xs text-[#777777]">
                Progress %
                <input
                  type="number"
                  min={0}
                  max={100}
                  className={`${inputCls} !w-20 ml-1`}
                  value={progress}
                  onChange={(e) =>
                    setProgress(e.target.value)
                  }
                />
              </label>

              <button
                disabled={
                  busy ||
                  uploading ||
                  (!note.trim() && photos.length === 0)
                }
                onClick={postUpdate}
                className={btnPrimary}
              >
                Post
              </button>
            </div>

            {photos.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                {photos.map((u) => (
                  <img
                    key={u}
                    src={mediaUrl(u)}
                    alt="Progress attachment"
                    className="w-14 h-14 object-cover rounded-lg"
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#777777] mb-2">
            Timeline
          </p>

          {(p.progressUpdates || []).length === 0 ? (
            <p className="text-xs text-[#999]">
              No updates posted yet.
            </p>
          ) : (
            <ol className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {[...(p.progressUpdates || [])]
                .reverse()
                .map((u, i) => (
                  <li
                    key={i}
                    className="bg-white rounded-xl border border-black/5 p-3"
                  >
                    <div className="text-[11px] text-[#777777] mb-1">
                      {u.byName} (
                      {u.byRole?.replace(/_/g, ' ')}) ·{' '}
                      {fmtDate(u.at)}
                      {u.status && (
                        <>
                          {' · '}
                          <StatusBadge status={u.status} />
                        </>
                      )}
                    </div>

                    {u.note && (
                      <p className="text-sm">{u.note}</p>
                    )}

                    {u.photos && u.photos.length > 0 && (
                      <div className="flex gap-2 mt-2 flex-wrap">
                        {u.photos.map((ph) => (
                          <a
                            key={ph}
                            href={mediaUrl(ph)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={mediaUrl(ph)}
                              alt="Project progress"
                              className="w-16 h-16 object-cover rounded-lg"
                            />
                          </a>
                        ))}
                      </div>
                    )}
                  </li>
                ))}
            </ol>
          )}
        </div>

        {isAdmin && p.status === 'Completed' && (
          <PortfolioPublisher
            project={p}
            onChanged={onChanged}
          />
        )}
      </div>
    </div>
  );
};

// PORTFOLIO PUBLISHER
const PortfolioPublisher: React.FC<{
  project: Project;
  onChanged: () => void;
}> = ({ project: p, onChanged }) => {
  const [f, setF] = useState({
    location: p.location || '',
    durationLabel: p.durationLabel || '',
    materials: (p.materialsUsed || []).join(', '),
    feedback: p.customerFeedback || '',
    before: p.beforeImageUrls || [],
    after: p.afterImageUrls || []
  });

  const [busy, setBusy] = useState(false);

  const up = async (
    files: FileList | null,
    key: 'before' | 'after'
  ) => {
    if (!files?.length) return;

    try {
      const urls = await Promise.all(
        Array.from(files).slice(0, 6).map(uploadImage)
      );

      setF((x) => ({
        ...x,
        [key]: [...x[key], ...urls]
      }));
    } catch (e) {
      alert(errMsg(e, 'Upload failed'));
    }
  };

  const save = async (publish: boolean) => {
    setBusy(true);

    try {
      await api.patch(`/projects/${p._id}/portfolio`, {
        isPortfolioPublished: publish,
        location: f.location,
        durationLabel: f.durationLabel,
        customerFeedback: f.feedback,
        materialsUsed: f.materials
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean),
        beforeImageUrls: f.before,
        afterImageUrls: f.after
      });

      onChanged();
    } catch (e) {
      alert(errMsg(e, 'Could not save'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3 bg-white rounded-xl border border-black/5 space-y-2">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
        Portfolio{' '}
        {p.isPortfolioPublished && (
          <span className="text-green-600">· published</span>
        )}
      </p>

      <p className="text-[11px] text-[#999]">
        Only genuine completed work with real photos should be published.
      </p>

      <div className="grid grid-cols-2 gap-2">
        <input
          className={inputCls}
          placeholder="Location (e.g. Indiranagar, Bengaluru)"
          value={f.location}
          onChange={(e) =>
            setF({ ...f, location: e.target.value })
          }
        />

        <input
          className={inputCls}
          placeholder="Duration (e.g. 6 weeks)"
          value={f.durationLabel}
          onChange={(e) =>
            setF({ ...f, durationLabel: e.target.value })
          }
        />
      </div>

      <input
        className={inputCls}
        placeholder="Materials used (comma separated)"
        value={f.materials}
        onChange={(e) =>
          setF({ ...f, materials: e.target.value })
        }
      />

      <textarea
        rows={2}
        className={inputCls}
        placeholder="Customer feedback (with their permission)"
        value={f.feedback}
        onChange={(e) =>
          setF({ ...f, feedback: e.target.value })
        }
      />

      <div className="flex gap-3 flex-wrap text-xs">
        <label className={`${btnGhost} cursor-pointer`}>
          Before photos ({f.before.length})
          <input
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => up(e.target.files, 'before')}
          />
        </label>

        <label className={`${btnGhost} cursor-pointer`}>
          After photos ({f.after.length})
          <input
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => up(e.target.files, 'after')}
          />
        </label>
      </div>

      <div className="flex gap-2">
        <button
          disabled={busy}
          onClick={() => save(true)}
          className={btnPrimary}
        >
          {p.isPortfolioPublished
            ? 'Update & keep published'
            : 'Publish to portfolio'}
        </button>

        {p.isPortfolioPublished && (
          <button
            disabled={busy}
            onClick={() => save(false)}
            className={btnGhost}
          >
            Unpublish
          </button>
        )}
      </div>
    </div>
  );
};
