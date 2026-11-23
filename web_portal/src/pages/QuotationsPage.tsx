import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Sparkles } from 'lucide-react';
import { api, errMsg } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import { btnGhost, btnPrimary, Card, Empty, ErrorBox, Field, fmtDate, fmtINR, inputCls, Loading, PageHeader, Td, Th } from '../components/ui';
import { BoqEditor } from '../components/BoqEditor';

interface Item { description: string; quantity: number; unitPrice: number; amount?: number }
interface Quotation {
  _id: string; quotationNumber: string; title: string; status: string; subtotal: number; taxPercent: number; taxAmount: number; discount: number; totalAmount: number;
  validUntil?: string; notes?: string; customerNote?: string; items: Item[]; customerId?: { _id: string; name: string; email: string }; projectId?: { _id: string; projectCode: string; title: string };
  designId?: string; lineItems?: any[]; boqWarnings?: string[]; missingScope?: string[]; boqSubtotal?: number;
}
const blank = (): Item => ({ description: '', quantity: 1, unitPrice: 0 });

export const QuotationsPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin' || user?.role === 'super_admin';
  const isDesigner = user?.role === 'interior_designer';
  const canEditBoq = isAdmin || isDesigner;
  const [rows, setRows] = useState<Quotation[]>([]);
  const [customers, setCustomers] = useState<{ _id: string; name: string; email: string }[]>([]);
  const [projects, setProjects] = useState<{ _id: string; projectCode: string; title: string; customerId?: { _id: string; name: string } }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState<Quotation | null>(null);
  const [viewTab, setViewTab] = useState<'details' | 'boq'>('details');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: '', customerId: '', projectId: '', taxPercent: '18', discount: '0', validUntil: '', notes: '' });
  const [items, setItems] = useState<Item[]>([blank()]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true); setError('');
    api.get('/quotations').then((r) => setRows(r.data.data)).catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    load();
    api.get('/projects').then((r) => setProjects(r.data.data)).catch(() => {});
    if (isAdmin) api.get('/users', { params: { role: 'customer' } }).then((r) => setCustomers(r.data.data)).catch(() => {});
  }, [load, isAdmin]);

  // Live preview of the totals — the server recalculates everything authoritatively.
  const totals = useMemo(() => {
    const sub = items.reduce((s, i) => s + (Number(i.quantity) || 0) * (Number(i.unitPrice) || 0), 0);
    const disc = Math.min(Math.max(Number(form.discount) || 0, 0), sub);
    const tax = ((sub - disc) * (Number(form.taxPercent) || 0)) / 100;
    return { sub, disc, tax, total: sub - disc + tax };
  }, [items, form.discount, form.taxPercent]);

  const submit = async (status: 'draft' | 'sent') => {
    setBusy(true);
    try {
      await api.post('/quotations', {
        title: form.title, customerId: form.customerId || undefined, projectId: form.projectId || undefined, status,
        items: items.filter((i) => i.description.trim()), taxPercent: Number(form.taxPercent), discount: Number(form.discount) || 0,
        validUntil: form.validUntil || undefined, notes: form.notes,
      });
      setShowAdd(false); setItems([blank()]); setForm({ title: '', customerId: '', projectId: '', taxPercent: '18', discount: '0', validUntil: '', notes: '' }); load();
    } catch (e) { alert(errMsg(e, 'Could not save quotation')); } finally { setBusy(false); }
  };
  const setStatus = async (q: Quotation, status: string) => {
    try { await api.patch(`/quotations/${q._id}`, { status }); setView(null); load(); } catch (e) { alert(errMsg(e)); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Quotations" subtitle="Prepare quotations, send them to customers, and track approvals."
        action={<button className={btnPrimary} onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> New quotation</button>} />
      {loading ? <Loading what="quotations" /> : error ? <ErrorBox message={error} onRetry={load} /> : (
        <Card className="overflow-x-auto">
          {rows.length === 0 ? <Empty icon="🧾" title="No quotations yet" /> : (
            <table className="w-full">
              <thead><tr className="border-b border-black/5 bg-[#F7F4EF]"><Th>Number</Th><Th>Title</Th><Th>Customer</Th><Th>Total</Th><Th>Valid until</Th><Th>Status</Th><Th /></tr></thead>
              <tbody>
                {rows.map((q) => (
                  <tr key={q._id} className="border-b border-black/5 hover:bg-[#F7F4EF]/50">
                    <Td className="font-mono text-xs">{q.quotationNumber}</Td><Td className="font-medium">{q.title}</Td><Td>{q.customerId?.name}</Td>
                    <Td>{fmtINR(q.totalAmount)}</Td><Td>{fmtDate(q.validUntil)}</Td><Td><StatusBadge status={q.status} /></Td>
                    <Td><button className="text-xs underline text-[#B89B72]" onClick={() => setView(q)}>Open</button></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {view && (
        <Modal title={`${view.quotationNumber} · ${view.title}`} size="lg" onClose={() => { setView(null); setViewTab('details'); }}>
          {/* Tab bar */}
          <div className="flex gap-1 mb-4 border-b border-black/5 pb-1">
            <button
              onClick={() => setViewTab('details')}
              className={`px-3 py-1.5 text-sm rounded-t transition ${viewTab === 'details' ? 'font-semibold text-[#242424] border-b-2 border-[#B89B72]' : 'text-[#777] hover:text-[#333]'}`}
            >
              Details
            </button>
            {canEditBoq && (
              <button
                onClick={() => setViewTab('boq')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-t transition ${viewTab === 'boq' ? 'font-semibold text-[#242424] border-b-2 border-[#B89B72]' : 'text-[#777] hover:text-[#333]'}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                BOQ
                {(view.lineItems?.length ?? 0) > 0 && (
                  <span className="ml-1 text-[10px] bg-[#B89B72] text-white rounded-full px-1.5 py-0.5">{view.lineItems!.length}</span>
                )}
              </button>
            )}
          </div>

          {viewTab === 'details' && (
            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-3"><StatusBadge status={view.status} /><span className="text-[#777777]">{view.customerId?.name} · valid until {fmtDate(view.validUntil)}</span></div>
              <table className="w-full text-sm"><thead><tr className="border-b"><Th>Item</Th><Th>Qty</Th><Th>Rate</Th><Th>Amount</Th></tr></thead>
                <tbody>{view.items.map((i, k) => <tr key={k} className="border-b border-black/5"><Td>{i.description}</Td><Td>{i.quantity}</Td><Td>{fmtINR(i.unitPrice)}</Td><Td>{fmtINR(i.amount)}</Td></tr>)}</tbody></table>
              <div className="text-right space-y-0.5">
                <div>Subtotal {fmtINR(view.subtotal)}</div>{view.discount > 0 && <div>Discount −{fmtINR(view.discount)}</div>}
                <div>GST ({view.taxPercent}%) {fmtINR(view.taxAmount)}</div><div className="text-lg font-semibold">Total {fmtINR(view.totalAmount)}</div>
              </div>
              {view.notes && <p className="text-[#555]">Notes: {view.notes}</p>}
              {view.customerNote && <p className="p-3 bg-[#F7F4EF] rounded-xl">Customer note: {view.customerNote}</p>}
              <div className="flex flex-wrap gap-2 pt-2">
                {['draft', 'revised'].includes(view.status) && <button className={btnPrimary} onClick={() => setStatus(view, 'sent')}>Send to customer</button>}
                {view.status === 'sent' && <button className={btnGhost} onClick={() => setStatus(view, 'revised')}>Withdraw for revision</button>}
                {isAdmin && view.status === 'sent' && <>
                  <button className={btnGhost} onClick={() => setStatus(view, 'approved')}>Record approval</button>
                  <button className={btnGhost} onClick={() => setStatus(view, 'rejected')}>Record rejection</button></>}
                {['draft', 'sent', 'revised'].includes(view.status) && <button className={btnGhost} onClick={() => setStatus(view, 'expired')}>Mark expired</button>}
              </div>
            </div>
          )}

          {viewTab === 'boq' && canEditBoq && (
            <BoqEditor
              quotation={view}
              onUpdated={() => {
                // Re-fetch the updated quotation so the modal shows fresh data
                api.get(`/quotations/${view._id}`).then(r => setView(r.data.data)).catch(() => load());
              }}
            />
          )}
        </Modal>
      )}

      {showAdd && (
        <Modal title="New quotation" size="xl" onClose={() => setShowAdd(false)}>
          <div className="space-y-4">
            <Field label="Title *"><input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Master bedroom – modern makeover" /></Field>
            <div className="grid md:grid-cols-2 gap-3">
              <Field label="Project" hint="Picking a project fills in the customer automatically.">
                <select className={inputCls} value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>
                  <option value="">— none —</option>{projects.map((p) => <option key={p._id} value={p._id}>{p.projectCode} · {p.title} ({p.customerId?.name})</option>)}</select></Field>
              {isAdmin && <Field label={form.projectId ? 'Customer (optional)' : 'Customer *'}>
                <select className={inputCls} value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
                  <option value="">—</option>{customers.map((c) => <option key={c._id} value={c._id}>{c.name} — {c.email}</option>)}</select></Field>}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#777777] mb-1">Line items</p>
              <div className="space-y-2">
                {items.map((it, i) => (
                  <div key={i} className="grid grid-cols-[1fr_80px_120px_100px_32px] gap-2 items-center">
                    <input className={inputCls} placeholder="Description (e.g. Wardrobe 7×8 ft, laminate)" value={it.description} onChange={(e) => setItems(items.map((x, k) => k === i ? { ...x, description: e.target.value } : x))} />
                    <input className={inputCls} type="number" min="0.01" step="any" value={it.quantity} onChange={(e) => setItems(items.map((x, k) => k === i ? { ...x, quantity: Number(e.target.value) } : x))} />
                    <input className={inputCls} type="number" min="0" value={it.unitPrice} onChange={(e) => setItems(items.map((x, k) => k === i ? { ...x, unitPrice: Number(e.target.value) } : x))} />
                    <span className="text-sm text-right">{fmtINR((Number(it.quantity) || 0) * (Number(it.unitPrice) || 0))}</span>
                    <button disabled={items.length === 1} onClick={() => setItems(items.filter((_, k) => k !== i))} className="text-[#999] hover:text-red-500 disabled:opacity-30"><Trash2 className="w-4 h-4" /></button>
                  </div>
                ))}
              </div>
              <button className="text-xs underline mt-2 text-[#B89B72]" onClick={() => setItems([...items, blank()])}>+ Add line</button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="GST %"><input type="number" min="0" max="100" className={inputCls} value={form.taxPercent} onChange={(e) => setForm({ ...form, taxPercent: e.target.value })} /></Field>
              <Field label="Discount (₹)"><input type="number" min="0" className={inputCls} value={form.discount} onChange={(e) => setForm({ ...form, discount: e.target.value })} /></Field>
              <Field label="Valid until"><input type="date" className={inputCls} value={form.validUntil} onChange={(e) => setForm({ ...form, validUntil: e.target.value })} /></Field>
            </div>
            <Field label="Notes / terms"><textarea rows={2} className={inputCls} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
            <div className="flex items-center justify-between border-t pt-3">
              <div className="text-sm text-[#555]">Subtotal {fmtINR(totals.sub)} · GST {fmtINR(totals.tax)} · <b className="text-base text-[#242424]">Total {fmtINR(totals.total)}</b></div>
              <div className="flex gap-2">
                <button disabled={busy} className={btnGhost} onClick={() => submit('draft')}>Save draft</button>
                <button disabled={busy} className={btnPrimary} onClick={() => submit('sent')}>Send to customer</button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
