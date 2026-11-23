import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Plus, Star, Truck, Edit2, Check, X, ChevronDown, ChevronUp } from 'lucide-react';
import { apiClient } from '../api/client';

interface Vendor {
  _id: string;
  name: string;
  categories: string[];
  rating: number;
  deliveryDays: number;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  isActive: boolean;
}

interface VendorRate {
  _id: string;
  vendorId: string;
  rateCardId: { _id: string; name: string; category: string; unit: string; standard: number };
  pricePerUnit: number;
  validUntil?: string;
}

const ACCENT = '#B89B72';

function StarRating({ value }: { value: number }) {
  return (
    <span className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map(i => (
        <Star key={i} size={12} fill={i <= value ? ACCENT : 'none'} stroke={i <= value ? ACCENT : '#ccc'} />
      ))}
    </span>
  );
}

function Badge({ children, colour }: { children: React.ReactNode; colour?: string }) {
  return (
    <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: colour ?? '#f3f4f6', color: '#374151' }}>
      {children}
    </span>
  );
}

export default function VendorPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [vendorRates, setVendorRates] = useState<Record<string, VendorRate[]>>({});
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '', categories: '', rating: '3', deliveryDays: '7',
    contactEmail: '', contactPhone: '', address: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res: any = await apiClient.get('/vendors');
      setVendors(res.data || []);
    } catch (e: any) {
      setError(e.message || 'Failed to load vendors');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleExpand = async (id: string) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    if (!vendorRates[id]) {
      try {
        const res: any = await apiClient.get(`/vendors/${id}`);
        setVendorRates(prev => ({ ...prev, [id]: res.data?.rates || [] }));
      } catch { /* non-fatal */ }
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.post('/vendors', {
        name: form.name.trim(),
        categories: form.categories.split(',').map(c => c.trim()).filter(Boolean),
        rating: Number(form.rating),
        deliveryDays: Number(form.deliveryDays),
        contactEmail: form.contactEmail.trim() || undefined,
        contactPhone: form.contactPhone.trim() || undefined,
        address: form.address.trim() || undefined,
      });
      setShowAdd(false);
      setForm({ name: '', categories: '', rating: '3', deliveryDays: '7', contactEmail: '', contactPhone: '', address: '' });
      load();
    } catch (e: any) {
      alert(e.message || 'Failed to create vendor');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (v: Vendor) => {
    try {
      await apiClient.patch(`/vendors/${v._id}`, { isActive: !v.isActive });
      load();
    } catch (e: any) {
      alert(e.message);
    }
  };

  if (loading) return <div className="p-8 text-gray-400 text-sm">Loading vendors…</div>;
  if (error) return <div className="p-8 text-red-500 text-sm">{error}</div>;

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
            <Building2 size={22} style={{ color: ACCENT }} /> Vendor Price Hub
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage suppliers and their material rates. For each BOQ line, compare vendors and pick the best deal.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(v => !v)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white"
          style={{ background: ACCENT }}
        >
          <Plus size={15} /> Add Vendor
        </button>
      </div>

      {/* Add Vendor Form */}
      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white rounded-xl border p-5 space-y-3 shadow-sm">
          <h2 className="font-semibold text-gray-800 text-sm">New Vendor</h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-xs text-gray-500">Name *</label>
              <input required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm mt-0.5" placeholder="e.g. Greenply Industries" />
            </div>
            <div className="col-span-2">
              <label className="text-xs text-gray-500">Categories (comma-separated)</label>
              <input value={form.categories} onChange={e => setForm(f => ({ ...f, categories: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm mt-0.5" placeholder="Plywood, Laminate" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Rating (1-5)</label>
              <input type="number" min={1} max={5} value={form.rating} onChange={e => setForm(f => ({ ...f, rating: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm mt-0.5" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Delivery Days</label>
              <input type="number" min={1} value={form.deliveryDays} onChange={e => setForm(f => ({ ...f, deliveryDays: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm mt-0.5" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Contact Email</label>
              <input type="email" value={form.contactEmail} onChange={e => setForm(f => ({ ...f, contactEmail: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm mt-0.5" />
            </div>
            <div>
              <label className="text-xs text-gray-500">Phone</label>
              <input value={form.contactPhone} onChange={e => setForm(f => ({ ...f, contactPhone: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm mt-0.5" />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-sm text-gray-500 hover:text-gray-700">Cancel</button>
            <button disabled={saving} type="submit" className="px-4 py-1.5 text-sm text-white rounded-lg" style={{ background: ACCENT }}>
              {saving ? 'Saving…' : 'Save Vendor'}
            </button>
          </div>
        </form>
      )}

      {/* Vendor Cards */}
      {vendors.length === 0 && (
        <div className="text-center py-12 text-gray-400 text-sm">
          No vendors yet. Add a vendor to start comparing prices.
        </div>
      )}
      <div className="space-y-3">
        {vendors.map(v => (
          <div key={v._id} className={`bg-white rounded-xl border shadow-sm transition-opacity ${v.isActive ? '' : 'opacity-60'}`}>
            {/* Row */}
            <div className="flex items-center gap-4 px-5 py-4 cursor-pointer select-none" onClick={() => toggleExpand(v._id)}>
              <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
                style={{ background: ACCENT }}>
                {v.name[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900 text-sm truncate">{v.name}</span>
                  {!v.isActive && <Badge>Inactive</Badge>}
                </div>
                <div className="flex items-center gap-3 mt-0.5">
                  <StarRating value={v.rating} />
                  <span className="flex items-center gap-1 text-xs text-gray-500"><Truck size={11} />{v.deliveryDays}d delivery</span>
                  {v.categories.map(c => <Badge key={c}>{c}</Badge>)}
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={e => { e.stopPropagation(); toggleActive(v); }}
                  className="p-1.5 rounded-lg border text-xs hover:bg-gray-50"
                  title={v.isActive ? 'Deactivate' : 'Activate'}
                >
                  {v.isActive ? <X size={13} className="text-red-400" /> : <Check size={13} className="text-green-500" />}
                </button>
                {expandedId === v._id ? <ChevronUp size={15} className="text-gray-400" /> : <ChevronDown size={15} className="text-gray-400" />}
              </div>
            </div>

            {/* Expanded rates */}
            {expandedId === v._id && (
              <div className="border-t px-5 py-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold text-gray-600 uppercase tracking-wide">Rate Sheet</h3>
                  {v.contactEmail && <a href={`mailto:${v.contactEmail}`} className="text-xs" style={{ color: ACCENT }}>{v.contactEmail}</a>}
                </div>
                {(vendorRates[v._id] || []).length === 0 ? (
                  <p className="text-xs text-gray-400 italic">No rates uploaded yet. Use the API or update via PATCH /vendors/{v._id}/rates.</p>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-gray-400 border-b">
                        <th className="text-left pb-1">Item</th>
                        <th className="text-left pb-1">Category</th>
                        <th className="text-left pb-1">Unit</th>
                        <th className="text-right pb-1">Standard Rate (₹)</th>
                        <th className="text-right pb-1">Vendor Rate (₹)</th>
                        <th className="text-right pb-1">Saving/unit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vendorRates[v._id].map(r => (
                        <tr key={r._id} className="border-b last:border-0">
                          <td className="py-1.5 text-gray-800">{r.rateCardId?.name}</td>
                          <td className="py-1.5 text-gray-500">{r.rateCardId?.category}</td>
                          <td className="py-1.5 text-gray-500">{r.rateCardId?.unit}</td>
                          <td className="py-1.5 text-right">₹{r.rateCardId?.standard?.toLocaleString()}</td>
                          <td className="py-1.5 text-right font-medium" style={{ color: ACCENT }}>₹{r.pricePerUnit?.toLocaleString()}</td>
                          <td className="py-1.5 text-right text-green-600">
                            {r.rateCardId?.standard != null
                              ? `₹${(r.rateCardId.standard - r.pricePerUnit).toLocaleString()}`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
