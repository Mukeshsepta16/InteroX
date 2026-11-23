
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Package, Layers, Tag, Shield, Search, Download,
  Plus, Pencil, Trash2, RefreshCw
} from 'lucide-react';
import { api, errMsg } from '../api/client';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { btnPrimary, inputCls } from '../components/ui';

type Tab = 'products' | 'materials' | 'coupons' | 'warranties';

type Field = {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: { label: string; value: string }[];
};

const FORMS: Record<Tab, Field[]> = {
  products: [
    { key: 'name', label: 'Product name', required: true },
    { key: 'sku', label: 'SKU', required: true },
    { key: 'category', label: 'Category', required: true },
    { key: 'priceInr', label: 'Price (INR)', type: 'number', required: true },
    { key: 'description', label: 'Description' },
    { key: 'dimensions', label: 'Dimensions' },
    { key: 'imageUrl', label: 'Image URL' },
    {
      key: 'inStock', label: 'Stock status', type: 'select',
      options: [{ label: 'In Stock', value: 'true' }, { label: 'Out of Stock', value: 'false' }]
    }
  ],
  materials: [
    { key: 'name', label: 'Material name', required: true },
    { key: 'category', label: 'Category', required: true },
    { key: 'unit', label: 'Unit', required: true },
    { key: 'unitRateInr', label: 'Rate per unit (INR)', type: 'number', required: true },
    { key: 'brand', label: 'Brand' },
    { key: 'finish', label: 'Finish' },
    { key: 'swatchHex', label: 'Colour hex code' },
    {
      key: 'isActive', label: 'Status', type: 'select',
      options: [{ label: 'Active', value: 'true' }, { label: 'Inactive', value: 'false' }]
    }
  ],
  coupons: [
    { key: 'code', label: 'Coupon code', required: true },
    { key: 'description', label: 'Description', required: true },
    {
      key: 'discountType', label: 'Discount type', type: 'select',
      options: [{ label: 'Percentage', value: 'percentage' }, { label: 'Fixed amount', value: 'fixed' }]
    },
    { key: 'discountValue', label: 'Discount value', type: 'number', required: true },
    { key: 'minOrderInr', label: 'Minimum order (INR)', type: 'number' },
    { key: 'maxDiscountInr', label: 'Maximum discount (INR)', type: 'number' },
    { key: 'validUntil', label: 'Valid until', type: 'date', required: true },
    { key: 'usageLimit', label: 'Usage limit', type: 'number' },
    {
      key: 'isActive', label: 'Status', type: 'select',
      options: [{ label: 'Active', value: 'true' }, { label: 'Inactive', value: 'false' }]
    }
  ],
  warranties: [
    { key: 'customerId', label: 'Customer ID', required: true },
    { key: 'projectId', label: 'Project ID', required: true },
    { key: 'coverageScope', label: 'Coverage details', required: true },
    { key: 'validFrom', label: 'Valid from', type: 'date', required: true },
    { key: 'validUntil', label: 'Valid until', type: 'date', required: true },
    {
      key: 'status', label: 'Status', type: 'select',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Claim Open', value: 'claim_open' },
        { label: 'Expired', value: 'expired' }
      ]
    },
    { key: 'claimNotes', label: 'Claim notes' }
  ]
};

const money = (value: number) =>
  `₹${Number(value || 0).toLocaleString('en-IN')}`;

const dateText = (value?: string) =>
  value ? new Date(value).toLocaleDateString('en-IN') : '—';

const isBooleanField = (key: string) =>
  ['inStock', 'isActive'].includes(key);

const isNumberField = (key: string) =>
  [
    'priceInr', 'unitRateInr', 'discountValue',
    'minOrderInr', 'maxDiscountInr', 'usageLimit'
  ].includes(key);

const formatValue = (key: string, value: any) => {
  if (value === undefined || value === null || value === '') return '—';
  if (['priceInr', 'unitRateInr'].includes(key)) return money(value);
  if (key === 'discountValue') return Number(value).toLocaleString('en-IN');
  if (['validFrom', 'validUntil'].includes(key)) return dateText(value);
  if (['inStock', 'isActive'].includes(key)) return value ? 'Active' : 'Inactive';
  if (key === 'discountType') return value === 'percentage' ? 'Percentage' : 'Fixed';
  return String(value);
};

const exportCSV = (rows: any[], tab: Tab) => {
  if (!rows.length) {
    alert('No records available to export.');
    return;
  }

  const keys = Object.keys(rows[0]).filter(key =>
    !['_id', '__v', 'createdAt', 'updatedAt'].includes(key)
  );

  const escape = (value: any) => {
    const raw = value && typeof value === 'object'
      ? JSON.stringify(value)
      : String(value ?? '');
    return `"${raw.replace(/"/g, '""')}"`;
  };

  const csv = [
    keys.map(escape).join(','),
    ...rows.map(row => keys.map(key => escape(row[key])).join(','))
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `interiox-${tab}-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

const statusClass = (active: boolean) =>
  active
    ? 'bg-emerald-50 text-emerald-700'
    : 'bg-red-50 text-red-600';

const SummaryCard = ({
  label, value, icon: Icon
}: {
  label: string;
  value: number;
  icon: React.ElementType;
}) => (
  <div className="bg-white border border-black/5 rounded-2xl p-5 shadow-sm">
    <div className="flex justify-between items-center">
      <div>
        <p className="text-xs uppercase tracking-wider text-[#777777]">{label}</p>
        <p className="text-2xl font-semibold text-[#242424] mt-2">{value}</p>
      </div>
      <div className="w-11 h-11 rounded-xl bg-[#F7F4EF] flex items-center justify-center">
        <Icon className="w-5 h-5 text-[#B89B72]" />
      </div>
    </div>
  </div>
);

export const CatalogPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';

  const [tab, setTab] = useState<Tab>('products');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>({});

  const endpoints: Record<Tab, string> = {
    products: '/products',
    materials: '/materials',
    coupons: '/coupons',
    warranties: '/warranties'
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const response = await api.get(endpoints[tab]);
      setData(response.data.data || []);
    } catch (err) {
      setData([]);
      setError(errMsg(err, `Could not load ${tab}.`));
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    load();
  }, [load]);

  const categories = useMemo(
    () => [...new Set(data.map(row => row.category).filter(Boolean))].sort(),
    [data]
  );

  const filtered = useMemo(() => {
    return data.filter(row => {
      const searchText = search.toLowerCase();

      const matchesSearch = !searchText ||
        Object.values(row).some(value =>
          String(value ?? '').toLowerCase().includes(searchText)
        );

      const status = tab === 'products'
        ? row.inStock
        : tab === 'materials' || tab === 'coupons'
          ? row.isActive
          : row.status === 'active';

      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'active' && status) ||
        (statusFilter === 'inactive' && !status);

      const matchesCategory = categoryFilter === 'all' ||
        row.category === categoryFilter;

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [data, search, statusFilter, categoryFilter, tab]);

  const summary = useMemo(() => {
    const active = data.filter(row => {
      if (tab === 'products') return row.inStock;
      if (tab === 'materials' || tab === 'coupons') return row.isActive;
      return row.status === 'active';
    }).length;

    return {
      total: data.length,
      active,
      inactive: data.length - active
    };
  }, [data, tab]);

  const openAdd = () => {
    setEditing(null);
    const initial: Record<string, string> = {};

    FORMS[tab].forEach(field => {
      if (field.key === 'inStock' || field.key === 'isActive') initial[field.key] = 'true';
      if (field.key === 'discountType') initial[field.key] = 'percentage';
      if (field.key === 'status') initial[field.key] = 'active';
      if (field.key === 'unit') initial[field.key] = 'sq.ft';
      if (field.key === 'swatchHex') initial[field.key] = '#B89B72';
    });

    setVals(initial);
    setModalOpen(true);
  };

  const openEdit = (row: any) => {
    setEditing(row);
    const next: Record<string, string> = {};

    FORMS[tab].forEach(field => {
      const value = row[field.key];
      if (value !== undefined && value !== null) {
        next[field.key] = isBooleanField(field.key)
          ? String(value)
          : field.type === 'date' && value
            ? new Date(value).toISOString().slice(0, 10)
            : String(value);
      }
    });

    setVals(next);
    setModalOpen(true);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);

    const body: Record<string, unknown> = {};

    FORMS[tab].forEach(field => {
      const value = vals[field.key];
      if (value === undefined || value === '') return;

      if (isBooleanField(field.key)) body[field.key] = value === 'true';
      else if (isNumberField(field.key)) body[field.key] = Number(value);
      else body[field.key] = value;
    });

    try {
      if (editing) {
        await api.patch(`${endpoints[tab]}/${editing._id}`, body);
      } else {
        await api.post(endpoints[tab], body);
      }

      setModalOpen(false);
      setEditing(null);
      setVals({});
      await load();
    } catch (err) {
      alert(errMsg(err, 'Could not save the record.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: any) => {
    const label = row.name || row.code || row.warrantyNumber || 'this record';

    if (!window.confirm(`Delete ${label}? This action cannot be undone.`)) return;

    try {
      await api.delete(`${endpoints[tab]}/${row._id}`);
      await load();
    } catch (err) {
      alert(errMsg(err, 'Could not delete this record.'));
    }
  };

  const tabs = [
    { key: 'products' as Tab, label: 'Products', icon: Package },
    { key: 'materials' as Tab, label: 'Materials', icon: Layers },
    { key: 'coupons' as Tab, label: 'Coupons', icon: Tag },
    { key: 'warranties' as Tab, label: 'Warranties', icon: Shield }
  ];

  const columns: Record<Tab, { key: string; label: string }[]> = {
    products: [
      { key: 'name', label: 'Product' },
      { key: 'sku', label: 'SKU' },
      { key: 'category', label: 'Category' },
      { key: 'priceInr', label: 'Price' },
      { key: 'inStock', label: 'Stock' }
    ],
    materials: [
      { key: 'name', label: 'Material' },
      { key: 'category', label: 'Category' },
      { key: 'unit', label: 'Unit' },
      { key: 'unitRateInr', label: 'Rate / Unit' },
      { key: 'brand', label: 'Brand' },
      { key: 'swatchHex', label: 'Colour' },
      { key: 'isActive', label: 'Status' }
    ],
    coupons: [
      { key: 'code', label: 'Coupon' },
      { key: 'description', label: 'Description' },
      { key: 'discountType', label: 'Type' },
      { key: 'discountValue', label: 'Value' },
      { key: 'validUntil', label: 'Expires' },
      { key: 'isActive', label: 'Status' }
    ],
    warranties: [
      { key: 'warrantyNumber', label: 'Warranty #' },
      { key: 'customerId', label: 'Customer' },
      { key: 'projectId', label: 'Project' },
      { key: 'coverageScope', label: 'Coverage' },
      { key: 'validFrom', label: 'From' },
      { key: 'validUntil', label: 'Until' },
      { key: 'status', label: 'Status' }
    ]
  };

  const renderCell = (row: any, key: string) => {
    if (key === 'swatchHex') {
      return row.swatchHex ? (
        <span className="flex items-center gap-2">
          <span
            className="w-5 h-5 rounded-full border border-black/10"
            style={{ backgroundColor: row.swatchHex }}
          />
          <span className="text-xs">{row.swatchHex}</span>
        </span>
      ) : '—';
    }

    if (key === 'inStock' || key === 'isActive') {
      const active = Boolean(row[key]);
      return (
        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusClass(active)}`}>
          {active ? (key === 'inStock' ? 'In Stock' : 'Active') : (key === 'inStock' ? 'Out of Stock' : 'Inactive')}
        </span>
      );
    }

    if (key === 'status') {
      const active = row.status === 'active';
      return (
        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusClass(active)}`}>
          {String(row.status || '—').replace('_', ' ')}
        </span>
      );
    }

    if (key === 'code' || key === 'warrantyNumber') {
      return <span className="font-mono font-semibold text-[#B89B72]">{row[key] || '—'}</span>;
    }

    if (key === 'customerId' || key === 'projectId') {
      const value = row[key];
      return value && typeof value === 'object'
        ? value.name || value.title || value._id || '—'
        : value || '—';
    }

    return formatValue(key, row[key]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif text-[#242424]">Catalog & Operations</h1>
          <p className="text-sm text-[#777777] mt-1">
            Manage products, materials, discount coupons and warranties.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => exportCSV(filtered, tab)}
            className="px-4 py-2.5 rounded-xl border border-black/10 bg-white text-sm font-medium flex items-center gap-2 hover:bg-[#F7F4EF]"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>

          <button
            onClick={load}
            className="px-4 py-2.5 rounded-xl border border-black/10 bg-white text-sm font-medium flex items-center gap-2 hover:bg-[#F7F4EF]"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>

          {isAdmin && (
            <button className={btnPrimary} onClick={openAdd}>
              <Plus className="w-4 h-4 inline mr-1" /> Add {tab.slice(0, -1)}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SummaryCard label="Total Records" value={summary.total} icon={Package} />
        <SummaryCard label="Active Records" value={summary.active} icon={Layers} />
        <SummaryCard label="Inactive Records" value={summary.inactive} icon={Shield} />
      </div>

      <div className="flex gap-2 flex-wrap">
        {tabs.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition ${
                tab === item.key
                  ? 'bg-[#242424] text-white'
                  : 'bg-white text-[#777777] hover:bg-[#F7F4EF] border border-black/10'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-black/5 shadow-sm p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#999999]" />
            <input
              className={`${inputCls} pl-10`}
              placeholder={`Search ${tab}...`}
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <select
            className={`${inputCls} md:w-48`}
            value={statusFilter}
            onChange={event => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          {categories.length > 0 && (
            <select
              className={`${inputCls} md:w-48`}
              value={categoryFilter}
              onChange={event => setCategoryFilter(event.target.value)}
            >
              <option value="all">All categories</option>
              {categories.map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          )}
        </div>

        <p className="text-xs text-[#999999] mt-3">
          Showing {filtered.length} of {data.length} records
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-black/5 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-sm text-[#777777]">
            Loading {tab}...
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-sm text-red-600">{error}</p>
            <button onClick={load} className="mt-3 text-sm font-semibold text-[#B89B72]">
              Try again
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Package className="w-9 h-9 mx-auto text-[#B89B72] mb-3" />
            <p className="font-medium text-[#242424]">No records found</p>
            <p className="text-sm text-[#999999] mt-1">
              Try changing your search or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F7F4EF] text-[#777777] text-xs uppercase">
                <tr>
                  {columns[tab].map(column => (
                    <th key={column.key} className="px-5 py-4 font-semibold whitespace-nowrap">
                      {column.label}
                    </th>
                  ))}
                  {isAdmin && tab !== 'warranties' && (
                    <th className="px-5 py-4 font-semibold text-right">Actions</th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-black/5">
                {filtered.map((row, index) => (
                  <tr key={row._id || index} className="hover:bg-[#F7F4EF]/50">
                    {columns[tab].map(column => (
                      <td key={column.key} className="px-5 py-4 whitespace-nowrap">
                        {renderCell(row, column.key)}
                      </td>
                    ))}

                    {isAdmin && tab !== 'warranties' && (
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => openEdit(row)}
                            title="Edit"
                            className="p-2 rounded-lg hover:bg-[#F7F4EF] text-[#777777]"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => remove(row)}
                            title="Delete"
                            className="p-2 rounded-lg hover:bg-red-50 text-red-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <Modal
          title={`${editing ? 'Edit' : 'Add'} ${tab.slice(0, -1)}`}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={save} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            {FORMS[tab].map(field => (
              <label
                key={field.key}
                className="block text-xs font-semibold uppercase tracking-wider text-[#777777]"
              >
                {field.label}{field.required && ' *'}

                {field.options ? (
                  <select
                    required={field.required}
                    className={`${inputCls} mt-1 normal-case font-normal`}
                    value={vals[field.key] ?? ''}
                    onChange={event => setVals(previous => ({
                      ...previous,
                      [field.key]: event.target.value
                    }))}
                  >
                    {field.options.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required={field.required}
                    type={field.type || 'text'}
                    min={field.type === 'number' ? 0 : undefined}
                    step={field.type === 'number' ? 'any' : undefined}
                    className={`${inputCls} mt-1 normal-case font-normal`}
                    value={vals[field.key] ?? ''}
                    onChange={event => setVals(previous => ({
                      ...previous,
                      [field.key]: event.target.value
                    }))}
                    placeholder={field.label}
                  />
                )}
              </label>
            ))}

            {tab === 'warranties' && (
              <p className="text-xs text-[#999999]">
                Enter the existing MongoDB Customer ID and Project ID. The warranty number is generated automatically.
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className={`${btnPrimary} w-full disabled:opacity-50`}
            >
              {saving ? 'Saving...' : editing ? 'Update Record' : 'Create Record'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default CatalogPage;
