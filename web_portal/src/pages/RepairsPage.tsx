
import React, { useCallback, useEffect, useState } from 'react';
import {
  Wrench, Plus, CalendarDays, MapPin, Clock, Camera,
  AlertTriangle, CheckCircle2, Star, RefreshCw, X
} from 'lucide-react';
import { api, errMsg, mediaUrl, uploadImage } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import {
  btnPrimary, Card, Empty, ErrorBox, Field,
  fmtDate, inputCls, Loading
} from '../components/ui';

interface Repair {
  _id: string;
  bookingNumber: string;
  requestType: string;
  serviceCategory: string;
  issueType?: string;
  description?: string;
  address?: string;
  scheduledDate: string;
  timeSlot?: string;
  status: string;
  urgency?: string;
  photos?: string[];
  completionPhotos?: string[];
  assignedTo?: { _id: string; name: string; phone?: string };
  customerRating?: number;
  customerFeedback?: string;
  completedAt?: string;
}

const ISSUE_TYPES = [
  'Plumbing',
  'Electrical',
  'Carpentry',
  'Painting',
  'Furniture Repair',
  'Lighting',
  'Wall & Ceiling',
  'Flooring',
  'Other'
];

const URGENCIES = ['normal', 'high', 'emergency'];

const STATUS_STEPS = [
  'pending',
  'confirmed',
  'in_progress',
  'completed'
];

const today = () => {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const urgencyStyle = (urgency?: string) => {
  if (urgency === 'emergency') return 'bg-red-50 text-red-700 border-red-200';
  if (urgency === 'high') return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-emerald-50 text-emerald-700 border-emerald-200';
};

const statusLabel = (status: string) =>
  status.replace(/_/g, ' ');

export const RepairsPage: React.FC = () => {
  const [repairs, setRepairs] = useState<Repair[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [rating, setRating] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [reviewing, setReviewing] = useState('');

  const [form, setForm] = useState({
    issueType: 'Plumbing',
    urgency: 'normal',
    description: '',
    address: '',
    scheduledDate: '',
    timeSlot: ''
  });

  const loadRepairs = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get('/bookings', {
        params: { requestType: 'repair' }
      });

      setRepairs(response.data?.data || []);
    } catch (err) {
      setError(errMsg(err, 'Could not load repair requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRepairs();
  }, [loadRepairs]);

  const updateForm = (key: string, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const submitRepair = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.description.trim()) {
      alert('Please describe the repair issue.');
      return;
    }

    if (!form.address.trim()) {
      alert('Please enter your service address.');
      return;
    }

    if (!form.scheduledDate) {
      alert('Please select a preferred service date.');
      return;
    }

    setSaving(true);
    setUploading(true);

    try {
      const photoUrls: string[] = [];

      for (const file of selectedFiles.slice(0, 8)) {
        photoUrls.push(await uploadImage(file));
      }

      setUploading(false);

      await api.post('/bookings', {
        requestType: 'repair',
        serviceCategory: form.issueType,
        issueType: form.issueType,
        urgency: form.urgency,
        description: form.description.trim(),
        address: form.address.trim(),
        scheduledDate: new Date(`${form.scheduledDate}T12:00:00`).toISOString(),
        timeSlot: form.timeSlot,
        photos: photoUrls
      });

      setForm({
        issueType: 'Plumbing',
        urgency: 'normal',
        description: '',
        address: '',
        scheduledDate: '',
        timeSlot: ''
      });

      setSelectedFiles([]);
      setShowForm(false);
      await loadRepairs();

      alert('Your repair request has been submitted successfully.');
    } catch (err) {
      setError(errMsg(err, 'Could not submit repair request.'));
    } finally {
      setSaving(false);
      setUploading(false);
    }
  };

  const submitReview = async (repairId: string) => {
    if (!rating[repairId]) {
      alert('Please select a rating.');
      return;
    }

    setReviewing(repairId);

    try {
      await api.post(`/bookings/${repairId}/review`, {
        rating: rating[repairId],
        feedback: feedback[repairId] || ''
      });

      await loadRepairs();
    } catch (err) {
      alert(errMsg(err, 'Could not submit your review.'));
    } finally {
      setReviewing('');
    }
  };

  const activeCount = repairs.filter(
    (r) => !['completed', 'cancelled'].includes(r.status)
  ).length;

  const completedCount = repairs.filter(
    (r) => r.status === 'completed'
  ).length;

  const emergencyCount = repairs.filter(
    (r) => r.urgency === 'emergency' &&
      !['completed', 'cancelled'].includes(r.status)
  ).length;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#B89B72] text-xs font-semibold uppercase tracking-widest">
            <Wrench size={15} />
            Home care services
          </div>
          <h1 className="text-3xl font-serif mt-2">
            Repairs & Maintenance
          </h1>
          <p className="text-sm text-[#777777] mt-2">
            Request repairs, schedule technicians and track your service history.
          </p>
        </div>

        <button
          className={btnPrimary}
          onClick={() => setShowForm(true)}
        >
          <Plus size={17} />
          Request a Repair
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-5">
          <p className="text-xs text-[#777777] uppercase tracking-wider">
            Total requests
          </p>
          <p className="text-3xl font-serif mt-2">{repairs.length}</p>
          <p className="text-xs text-[#999999] mt-1">All repair requests</p>
        </Card>

        <Card className="p-5">
          <p className="text-xs text-[#777777] uppercase tracking-wider">
            Active repairs
          </p>
          <p className="text-3xl font-serif mt-2">{activeCount}</p>
          <p className="text-xs text-[#999999] mt-1">Awaiting or in progress</p>
        </Card>

        <Card className="p-5">
          <p className="text-xs text-[#777777] uppercase tracking-wider">
            Completed repairs
          </p>
          <p className="text-3xl font-serif mt-2">{completedCount}</p>
          <p className="text-xs text-[#999999] mt-1">
            {emergencyCount > 0
              ? `${emergencyCount} active emergency request(s)`
              : 'Your completed services'}
          </p>
        </Card>
      </div>

      {emergencyCount > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle size={20} />
          You have {emergencyCount} active emergency repair request(s).
          Please contact InterioX support if immediate assistance is needed.
        </div>
      )}

      {loading ? (
        <Loading what="repair requests" />
      ) : error ? (
        <ErrorBox message={error} onRetry={loadRepairs} />
      ) : repairs.length === 0 ? (
        <Card className="p-8">
          <Empty
            icon="🔧"
            title="No repair requests yet"
            hint="When you need home maintenance, create your first repair request here."
          />
          <div className="text-center mt-4">
            <button
              className={btnPrimary}
              onClick={() => setShowForm(true)}
            >
              <Plus size={16} />
              Create repair request
            </button>
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-serif text-xl">Your repair history</h2>
            <button
              onClick={loadRepairs}
              className="text-xs text-[#777777] hover:text-[#B89B72] flex items-center gap-1"
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>

          {repairs.map((repair) => (
            <Card key={repair._id} className="p-5 sm:p-6 space-y-5">

              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <p className="text-[11px] text-[#999999] font-mono">
                    {repair.bookingNumber}
                  </p>
                  <h3 className="font-serif text-xl mt-1">
                    {repair.issueType || repair.serviceCategory}
                  </h3>
                  <p className="text-xs text-[#777777] mt-1">
                    Requested {fmtDate(repair.scheduledDate)}
                  </p>
                </div>

                <div className="flex flex-wrap items-start gap-2">
                  <StatusBadge status={repair.status} />
                  <span className={`text-[10px] uppercase tracking-wider border rounded-full px-3 py-1.5 ${urgencyStyle(repair.urgency)}`}>
                    {repair.urgency || 'normal'} priority
                  </span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-sm text-[#666666]">
                <p className="flex items-center gap-2">
                  <CalendarDays size={15} />
                  {fmtDate(repair.scheduledDate)}
                </p>
                <p className="flex items-center gap-2">
                  <Clock size={15} />
                  {repair.timeSlot || 'Time to be confirmed'}
                </p>
                <p className="flex items-center gap-2 sm:col-span-2">
                  <MapPin size={15} />
                  {repair.address || 'No address provided'}
                </p>
              </div>

              {repair.description && (
                <p className="text-sm text-[#555555] leading-relaxed">
                  {repair.description}
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {STATUS_STEPS.map((step, index) => {
                  const current = STATUS_STEPS.indexOf(repair.status);
                  const done = current >= index && current !== -1;
                  const cancelled = repair.status === 'cancelled';

                  return (
                    <div key={step} className="space-y-2">
                      <div className={`h-1.5 rounded-full ${done && !cancelled ? 'bg-[#B89B72]' : 'bg-[#EAE6DF]'}`} />
                      <p className={`text-[10px] capitalize ${done && !cancelled ? 'text-[#8B704D] font-semibold' : 'text-[#999999]'}`}>
                        {statusLabel(step)}
                      </p>
                    </div>
                  );
                })}
              </div>

              {repair.assignedTo && (
                <div className="rounded-lg bg-[#F7F4EF] p-3">
                  <p className="text-[10px] uppercase tracking-wider text-[#999999]">
                    Assigned technician
                  </p>
                  <p className="text-sm font-medium mt-1">
                    {repair.assignedTo.name}
                  </p>
                  {repair.assignedTo.phone && (
                    <p className="text-xs text-[#777777] mt-1">
                      {repair.assignedTo.phone}
                    </p>
                  )}
                </div>
              )}

              {repair.photos && repair.photos.length > 0 && (
                <div>
                  <p className="text-xs font-semibold mb-2">Issue photos</p>
                  <div className="flex flex-wrap gap-2">
                    {repair.photos.map((photo, i) => (
                      <a key={i} href={mediaUrl(photo)} target="_blank" rel="noreferrer">
                        <img
                          src={mediaUrl(photo)}
                          alt="Repair issue"
                          className="w-20 h-20 rounded-lg object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {repair.completionPhotos && repair.completionPhotos.length > 0 && (
                <div>
                  <p className="text-xs font-semibold mb-2">Completed work photos</p>
                  <div className="flex flex-wrap gap-2">
                    {repair.completionPhotos.map((photo, i) => (
                      <a key={i} href={mediaUrl(photo)} target="_blank" rel="noreferrer">
                        <img
                          src={mediaUrl(photo)}
                          alt="Completed repair"
                          className="w-20 h-20 rounded-lg object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {repair.status === 'completed' && (
                <div className="border-t border-black/5 pt-4">
                  {repair.customerRating ? (
                    <div className="flex items-center gap-2 text-sm text-emerald-700">
                      <CheckCircle2 size={17} />
                      You rated this service {repair.customerRating}/5
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <p className="text-sm font-semibold">Rate this repair</p>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            type="button"
                            key={value}
                            onClick={() => setRating((old) => ({
                              ...old,
                              [repair._id]: value
                            }))}
                            aria-label={`Rate ${value} out of 5`}
                          >
                            <Star
                              size={24}
                              className={value <= (rating[repair._id] || 0)
                                ? 'fill-[#B89B72] text-[#B89B72]'
                                : 'text-[#CCCCCC]'}
                            />
                          </button>
                        ))}
                      </div>

                      <textarea
                        rows={2}
                        className={inputCls}
                        placeholder="Share your feedback (optional)"
                        value={feedback[repair._id] || ''}
                        onChange={(e) => setFeedback((old) => ({
                          ...old,
                          [repair._id]: e.target.value
                        }))}
                      />

                      <button
                        className={btnPrimary}
                        disabled={!rating[repair._id] || reviewing === repair._id}
                        onClick={() => submitReview(repair._id)}
                      >
                        {reviewing === repair._id ? 'Submitting...' : 'Submit rating'}
                      </button>
                    </div>
                  )}
                </div>
              )}

            </Card>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl">

            <div className="sticky top-0 bg-white z-10 flex items-center justify-between p-5 border-b border-black/5">
              <div>
                <h2 className="font-serif text-xl">Request a Repair</h2>
                <p className="text-xs text-[#777777] mt-1">
                  Tell us what needs fixing.
                </p>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="p-2 rounded-full hover:bg-[#F7F4EF]"
                aria-label="Close"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={submitRepair} className="p-5 space-y-4">

              <Field label="Repair category *">
                <select
                  required
                  className={inputCls}
                  value={form.issueType}
                  onChange={(e) => updateForm('issueType', e.target.value)}
                >
                  {ISSUE_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </Field>

              <Field label="Priority">
                <select
                  className={inputCls}
                  value={form.urgency}
                  onChange={(e) => updateForm('urgency', e.target.value)}
                >
                  <option value="normal">Normal — Standard request</option>
                  <option value="high">High — Needs attention soon</option>
                  <option value="emergency">Emergency — Urgent issue</option>
                </select>
              </Field>

              <Field label="Describe the problem *">
                <textarea
                  required
                  minLength={5}
                  maxLength={5000}
                  rows={4}
                  className={inputCls}
                  placeholder="Explain what happened, where the issue is and what needs repair..."
                  value={form.description}
                  onChange={(e) => updateForm('description', e.target.value)}
                />
              </Field>

              <Field label="Service address *">
                <textarea
                  required
                  rows={2}
                  className={inputCls}
                  placeholder="Enter your complete address"
                  value={form.address}
                  onChange={(e) => updateForm('address', e.target.value)}
                />
              </Field>

              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Preferred date *">
                  <input
                    required
                    type="date"
                    min={today()}
                    className={inputCls}
                    value={form.scheduledDate}
                    onChange={(e) => updateForm('scheduledDate', e.target.value)}
                  />
                </Field>

                <Field label="Preferred time">
                  <select
                    className={inputCls}
                    value={form.timeSlot}
                    onChange={(e) => updateForm('timeSlot', e.target.value)}
                  >
                    <option value="">Flexible</option>
                    <option value="09:00 AM - 12:00 PM">Morning</option>
                    <option value="12:00 PM - 03:00 PM">Afternoon</option>
                    <option value="03:00 PM - 06:00 PM">Evening</option>
                  </select>
                </Field>
              </div>

              <Field label="Issue photos (maximum 8)">
                <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#D9D3C9] rounded-xl p-5 cursor-pointer hover:border-[#B89B72] transition">
                  <Camera size={19} className="text-[#B89B72]" />
                  <span className="text-sm text-[#777777]">
                    Choose photos from your device
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length > 8) {
                        alert('You can upload a maximum of 8 photos.');
                      }
                      setSelectedFiles(files.slice(0, 8));
                    }}
                  />
                </label>

                {selectedFiles.length > 0 && (
                  <p className="text-xs text-[#777777] mt-2">
                    {selectedFiles.length} photo(s) selected
                  </p>
                )}
              </Field>

              {form.urgency === 'emergency' && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-800">
                  Emergency requests will be marked as urgent for the InterioX team.
                  Submission does not guarantee immediate dispatch.
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className={`${btnPrimary} w-full justify-center`}
              >
                {uploading
                  ? 'Uploading photos...'
                  : saving
                    ? 'Submitting request...'
                    : 'Submit repair request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RepairsPage;
