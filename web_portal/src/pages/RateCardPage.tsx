import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, X, Check, Ban, ChevronDown } from 'lucide-react';
import { api, errMsg } from '../api/client';
import { PageHeader, Loading, ErrorBox, btnPrimary, btnGhost, inputCls, fmtINR } from '../components/ui';

interface RateCard {
  _id: string;
  category: string;
  name: string;
  unit: string;
  economy: number;
  standard: number;
  premium: number;
  brand?: string;
  notes?: string;
  isActive: boolean;
}

const UNITS = ['sqft', 'rft', 'nos', 'lumpsum', 'running_meter', 'cubic_ft'];
const CATEGORIES = [
  'painting', 'flooring', 'false_ceiling', 'furniture', 'lighting',
  'curtains', 'carpentry', 'electrical', 'labour', 'wallpaper',
  'tiles', 'glass', 'miscellaneous',
];

const EMPTY: Partial<RateCard> = {
  category: 'flooring', name: '', unit: 'sqft',
  economy: 0, standard: 0, premium: 0, brand: '', notes: '',
};

const Td: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <td className={`px-3 py-2.5 text-sm text-[#333] ${className}`}>{children}</td>
);
const Th: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <th className={`px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wider text-[#777] ${className}`}>{children}</th>
);

const TierBadge: React.FC<{ tier: 'economy' | 'standard' | 'premium'; value: number }> = ({ tier, value }) => {
  const cls = {
    economy: 'bg-blue-50 text-blue-700 border-blue-200',
    standard: 'bg-amber-50 text-amber-700 border-amber-200',
    premium: 'bg-purple-50 text-purple-700 border-purple-200',
  }[tier];
  return (
    <span className={`inline-block border rounded-md px-2 py-0.5 text-xs font-medium ${cls}`}>
      {fmtINR(value)} / {tier}
    </span>
  );
};

export const RateCardPage: React.FC = () => {
  const [cards, setCards] = useState<RateCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [filterCategory, setFilterCategory] = useState('');
  const [editing, setEditing] = useState<string | null>(null); // _id or 'new'
  const [form, setForm] = useState<Partial<RateCard>>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: any = {};
      if (!showInactive) params.activeOnly = 'true';
      if (filterCategory) params.category = filterCategory;
      const { data } = await api.get('/rate-cards', { params });
      setCards(data.data || []);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  }, [showInactive, filterCategory]);

  useEffect(() => { load(); }, [load]);

  const startEdit = (card: RateCard) => {
    setForm({ ...card });
    setEditing(card._id);
    setSaveError('');
  };

  const startNew = () => {
    setForm({ ...EMPTY });
    setEditing('new');
    setSaveError('');
  };

  const cancelEdit = () => { setEditing(null); setSaveError(''); };

  const handleChange = (field: string, value: any) => {
    setForm(f => ({ ...f, [field]: value }));
  };

  const save = async () => {
    setSaving(true);
    setSaveError('');
    try {
      if (editing === 'new') {
        await api.post('/rate-cards', form);
      } else {
        await api.patch(`/rate-cards/${editing}`, form);
      }
      setEditing(null);
      load();
    } catch (e) {
      setSaveError(errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (id: string) => {
    if (!confirm('Deactivate this rate card?')) return;
    try {
      await api.delete(`/rate-cards/${id}`);
      load();
    } catch (e) {
      alert(errMsg(e));
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader
        title="Rate Cards"
        subtitle="Admin-editable material and labour rates (Economy / Standard / Premium). These feed the AI-generated BOQ."
        action={
          <button className={btnPrimary} onClick={startNew}>
            <Plus className="w-4 h-4" /> Add rate card
          </button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select
          className={`${inputCls} w-48`}
          value={filterCategory}
          onChange={e => setFilterCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-[#555] cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={e => setShowInactive(e.target.checked)}
            className="rounded"
          />
          Show inactive
        </label>
      </div>

      {/* Add / Edit form */}
      {editing !== null && (
        <div className="bg-white rounded-2xl border border-black/10 p-5 mb-6">
          <h2 className="text-base font-semibold text-[#242424] mb-4">
            {editing === 'new' ? 'New rate card' : 'Edit rate card'}
          </h2>
          {saveError && <ErrorBox message={saveError} />}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#555] mb-1">Category</label>
              <select className={inputCls} value={form.category} onChange={e => handleChange('category', e.target.value)}>
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#555] mb-1">Item name</label>
              <input className={inputCls} value={form.name} onChange={e => handleChange('name', e.target.value)} placeholder="e.g. Vitrified tiles 800×800" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#555] mb-1">Unit</label>
              <select className={inputCls} value={form.unit} onChange={e => handleChange('unit', e.target.value)}>
                {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4 mb-4">
            {(['economy', 'standard', 'premium'] as const).map(tier => (
              <div key={tier}>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#555] mb-1 capitalize">{tier} rate (₹)</label>
                <input
                  type="number" min={0} step={1}
                  className={inputCls}
                  value={form[tier] ?? 0}
                  onChange={e => handleChange(tier, Number(e.target.value))}
                />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#555] mb-1">Brand (optional)</label>
              <input className={inputCls} value={form.brand ?? ''} onChange={e => handleChange('brand', e.target.value)} placeholder="e.g. Kajaria" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#555] mb-1">Notes (optional)</label>
              <input className={inputCls} value={form.notes ?? ''} onChange={e => handleChange('notes', e.target.value)} placeholder="Any notes for the team" />
            </div>
          </div>
          <div className="flex gap-3">
            <button className={btnPrimary} onClick={save} disabled={saving}>
              <Check className="w-4 h-4" /> {saving ? 'Saving…' : 'Save'}
            </button>
            <button className={btnGhost} onClick={cancelEdit}><X className="w-4 h-4" /> Cancel</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-2xl border border-black/10 overflow-hidden">
        {loading ? (
          <div className="p-6"><Loading what="rate cards" /></div>
        ) : error ? (
          <div className="p-6"><ErrorBox message={error} onRetry={load} /></div>
        ) : cards.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#999]">No rate cards yet. Add one above.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#F7F4EF] border-b border-black/5">
                <tr>
                  <Th>Category</Th>
                  <Th>Item name</Th>
                  <Th>Unit</Th>
                  <Th>Economy</Th>
                  <Th>Standard</Th>
                  <Th>Premium</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {cards.map(card => (
                  <tr key={card._id} className={`border-b border-black/5 hover:bg-[#FAFAF8] transition ${!card.isActive ? 'opacity-50' : ''}`}>
                    <Td><span className="inline-block bg-[#F7F4EF] text-[#555] text-xs rounded-md px-2 py-0.5">{card.category}</span></Td>
                    <Td className="font-medium max-w-[200px] truncate">{card.name}</Td>
                    <Td>{card.unit}</Td>
                    <Td>{fmtINR(card.economy)}</Td>
                    <Td>{fmtINR(card.standard)}</Td>
                    <Td>{fmtINR(card.premium)}</Td>
                    <Td>
                      <span className={`text-xs font-medium ${card.isActive ? 'text-emerald-600' : 'text-[#999]'}`}>
                        {card.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => startEdit(card)}
                          className="text-[#777] hover:text-[#242424] transition"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {card.isActive && (
                          <button
                            onClick={() => deactivate(card._id)}
                            className="text-[#777] hover:text-red-500 transition"
                            title="Deactivate"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#999] mt-4">
        Rates are used to price AI-generated BOQ items. They are estimates and must be verified before sending to customers.
      </p>
    </div>
  );
};
