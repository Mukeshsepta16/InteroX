import React, { useEffect, useState } from 'react';
import { Package, Layers, Tag, Shield } from 'lucide-react';
import { api, errMsg } from '../api/client';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { btnPrimary, inputCls } from '../components/ui';

type Tab = 'products' | 'materials' | 'coupons' | 'warranties';

export const CatalogPage: React.FC = () => {
  const [tab, setTab] = useState<Tab>('products');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const endpoints: Record<Tab, string> = {
    products: '/products', materials: '/materials', coupons: '/coupons', warranties: '/warranties',
  };

  useEffect(() => {
    setLoading(true);
    api.get(endpoints[tab]).then(r => setData(r.data.data || [])).catch(() => setData([])).finally(() => setLoading(false));
  }, [tab]);

  const tabs = [
    { key: 'products' as Tab, label: 'Products', icon: <Package className="w-4 h-4" /> },
    { key: 'materials' as Tab, label: 'Materials', icon: <Layers className="w-4 h-4" /> },
    { key: 'coupons' as Tab, label: 'Coupons', icon: <Tag className="w-4 h-4" /> },
    { key: 'warranties' as Tab, label: 'Warranties', icon: <Shield className="w-4 h-4" /> },
  ];

  const columns: Record<Tab, { key: string; label: string; render?: (r: any) => React.ReactNode }[]> = {
    products: [
      { key: 'name', label: 'Name' },
      { key: 'sku', label: 'SKU' },
      { key: 'category', label: 'Category' },
      { key: 'priceInr', label: 'Price', render: r => `₹${(r.priceInr || 0).toLocaleString('en-IN')}` },
      { key: 'inStock', label: 'Stock', render: r => <span className={`text-xs font-semibold ${r.inStock ? 'text-emerald-600' : 'text-red-500'}`}>{r.inStock ? 'In Stock' : 'Out of Stock'}</span> },
    ],
    materials: [
      { key: 'name', label: 'Material' },
      { key: 'category', label: 'Category' },
      { key: 'unit', label: 'Unit' },
      { key: 'unitRateInr', label: 'Rate/Unit', render: r => `₹${(r.unitRateInr || 0).toLocaleString('en-IN')}` },
      { key: 'brand', label: 'Brand' },
      { key: 'swatchHex', label: 'Colour', render: r => r.swatchHex ? <span className="flex items-center gap-2"><span className="w-5 h-5 rounded-full border border-black/10" style={{ background: r.swatchHex }} />{r.swatchHex}</span> : '—' },
    ],
    coupons: [
      { key: 'code', label: 'Code', render: r => <span className="font-mono font-bold text-[#B89B72]">{r.code}</span> },
      { key: 'description', label: 'Description' },
      { key: 'discountType', label: 'Type' },
      { key: 'discountValue', label: 'Value', render: r => r.discountType === 'percentage' ? `${r.discountValue}%` : `₹${r.discountValue}` },
      { key: 'validUntil', label: 'Expires', render: r => r.validUntil ? new Date(r.validUntil).toLocaleDateString('en-IN') : '—' },
      { key: 'isActive', label: 'Active', render: r => <span className={`text-xs font-semibold ${r.isActive ? 'text-emerald-600' : 'text-red-500'}`}>{r.isActive ? 'Yes' : 'No'}</span> },
    ],
    warranties: [
      { key: 'warrantyNumber', label: 'Warranty #', render: r => <span className="font-mono text-xs text-[#B89B72]">{r.warrantyNumber}</span> },
      { key: 'coverageScope', label: 'Coverage' },
      { key: 'validFrom', label: 'From', render: r => r.validFrom ? new Date(r.validFrom).toLocaleDateString('en-IN') : '—' },
      { key: 'validUntil', label: 'Until', render: r => r.validUntil ? new Date(r.validUntil).toLocaleDateString('en-IN') : '—' },
      { key: 'status', label: 'Status' },
    ],
  };

  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const [adding, setAdding] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>({});
  const FORMS: Partial<Record<Tab, { key: string; label: string; type?: string; num?: boolean; req?: boolean }[]>> = {
    products: [{ key: 'name', label: 'Name', req: true }, { key: 'sku', label: 'SKU', req: true }, { key: 'category', label: 'Category', req: true }, { key: 'priceInr', label: 'Price (₹)', type: 'number', num: true, req: true }, { key: 'description', label: 'Description' }],
    materials: [{ key: 'name', label: 'Name', req: true }, { key: 'category', label: 'Category', req: true }, { key: 'unit', label: 'Unit (sq.ft, kg…)', req: true }, { key: 'unitRateInr', label: 'Rate per unit (₹)', type: 'number', num: true, req: true }, { key: 'brand', label: 'Brand' }, { key: 'swatchHex', label: 'Colour hex (#B89B72)' }],
    coupons: [{ key: 'code', label: 'Code', req: true }, { key: 'description', label: 'Description' }, { key: 'discountType', label: 'Type (percentage / fixed)', req: true }, { key: 'discountValue', label: 'Value', type: 'number', num: true, req: true }, { key: 'validUntil', label: 'Valid until', type: 'date', req: true }],
  };
  const saveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    const body: Record<string, unknown> = {};
    FORMS[tab]!.forEach((f) => { if (vals[f.key] !== undefined && vals[f.key] !== '') body[f.key] = f.num ? Number(vals[f.key]) : vals[f.key]; });
    try { await api.post(`/${tab}`, body); setAdding(false); setVals({}); api.get(endpoints[tab]).then(r => setData(r.data.data || [])); } catch (err) { alert(errMsg(err, 'Could not save')); }
  };

  return (
    <div className="space-y-6">
      {adding && FORMS[tab] && (
        <Modal title={`Add to ${tab}`} onClose={() => setAdding(false)}>
          <form onSubmit={saveNew} className="space-y-3">
            {FORMS[tab]!.map((f) => (
              <label key={f.key} className="block text-xs font-semibold uppercase tracking-wider text-[#777777]">{f.label}{f.req && ' *'}
                <input required={f.req} type={f.type || 'text'} className={`${inputCls} mt-1 normal-case font-normal`} value={vals[f.key] || ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} /></label>
            ))}
            <button className={`${btnPrimary} w-full`}>Save</button>
          </form>
        </Modal>
      )}
      <div className="flex items-start justify-between">
      <div>
        <h1 className="text-2xl font-serif text-[#242424]">Catalog & Operations</h1>
        <p className="text-sm text-[#777777]">Manage products, materials, discount coupons and warranty records.</p>
      </div>
      {isAdmin && FORMS[tab] && <button className={btnPrimary} onClick={() => { setVals({}); setAdding(true); }}>+ Add {tab.slice(0, -1)}</button>}
      </div>

      <div className="flex gap-2 flex-wrap">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition ${tab === t.key ? 'bg-[#242424] text-white' : 'bg-white text-[#777777] hover:bg-[#F7F4EF] border border-black/10'}`}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-black/5 shadow-sm overflow-hidden">
        {loading ? <div className="p-8 text-sm text-[#777777]">Loading {tab}…</div> :
          data.length === 0 ? <div className="p-8 text-sm text-[#777777]">No {tab} records yet.</div> : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F4EF] text-[#777777] text-xs uppercase">
                  <tr>{columns[tab].map(c => <th key={c.key} className="px-6 py-3.5 font-semibold">{c.label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {data.map((row, idx) => (
                    <tr key={row._id || idx} className="hover:bg-[#F7F4EF]/50">
                      {columns[tab].map(c => (
                        <td key={c.key} className="px-6 py-4">{c.render ? c.render(row) : String(row[c.key] ?? '—')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  );
};

