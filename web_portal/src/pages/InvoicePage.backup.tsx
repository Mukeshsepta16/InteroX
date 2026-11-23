import React, { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, errMsg } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { btnGhost, btnPrimary, Card, Empty, ErrorBox, Field, fmtDate, fmtINR, inputCls, Loading, PageHeader, Td, Th } from '../components/ui';

type Tab = 'invoices' | 'payments' | 'expenses';
const EXPENSE_CATEGORIES = ['Materials', 'Labour', 'Transport', 'Tools', 'Utilities', 'Marketing', 'Software & AI', 'Office', 'Miscellaneous'];

export const InvoicePage: React.FC = () => {
  const [tab, setTab] = useState<Tab>('invoices');
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [approved, setApproved] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<null | 'invoice' | 'expense' | { pay: any }>(null);
  const [inv, setInv] = useState({ quotationId: '', dueDate: '' });
  const [exp, setExp] = useState({ title: '', category: 'Materials', amount: '', notes: '' });
  const [pay, setPay] = useState({ amount: '', gateway: 'upi', reference: '' });

  const load = useCallback(() => {
    setLoading(true); setError('');
    Promise.all([api.get('/invoices'), api.get('/payments'), api.get('/expenses'), api.get('/quotations', { params: { status: 'approved' } })])
      .then(([i, p, e, q]) => { setInvoices(i.data.data); setPayments(p.data.data); setExpenses(e.data.data); setApproved(q.data.data); })
      .catch((e) => setError(errMsg(e))).finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<unknown>, fallback: string) => {
    try { await fn(); setModal(null); load(); } catch (e) { alert(errMsg(e, fallback)); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Finance" subtitle="Invoices, payments and business expenses."
        action={tab === 'expenses'
          ? <button className={btnPrimary} onClick={() => setModal('expense')}><Plus className="w-4 h-4" /> Add expense</button>
          : tab === 'invoices' ? <button className={btnPrimary} onClick={() => setModal('invoice')}><Plus className="w-4 h-4" /> Invoice from quotation</button> : null} />
      <div className="flex gap-2">{(['invoices', 'payments', 'expenses'] as Tab[]).map((t) => (
        <button key={t} onClick={() => setTab(t)} className={`px-4 py-1.5 rounded-xl text-sm capitalize ${tab === t ? 'bg-[#242424] text-white' : 'bg-white border border-black/10'}`}>{t}</button>))}</div>

      {loading ? <Loading what="finance data" /> : error ? <ErrorBox message={error} onRetry={load} /> : (
        <Card className="overflow-x-auto">
          {tab === 'invoices' && (invoices.length === 0 ? <Empty icon="💳" title="No invoices yet" hint="Create one from an approved quotation." /> : (
            <table className="w-full"><thead><tr className="border-b bg-[#F7F4EF]"><Th>Invoice</Th><Th>Customer</Th><Th>Total</Th><Th>Balance</Th><Th>Due</Th><Th>Status</Th><Th /></tr></thead>
              <tbody>{invoices.map((i) => (
                <tr key={i._id} className="border-b border-black/5">
                  <Td className="font-mono text-xs">{i.invoiceNumber}</Td><Td>{i.customerId?.name}</Td><Td>{fmtINR(i.totalAmount)}</Td><Td>{fmtINR(i.balanceDue)}</Td><Td>{fmtDate(i.dueDate)}</Td>
                  <Td><StatusBadge status={i.status} /></Td>
                  <Td>{['issued', 'partially_paid', 'overdue'].includes(i.status) && <button className="text-xs underline text-[#B89B72]" onClick={() => { setPay({ amount: String(i.balanceDue), gateway: 'upi', reference: '' }); setModal({ pay: i }); }}>Record payment</button>}</Td>
                </tr>))}</tbody></table>))}
          {tab === 'payments' && (payments.length === 0 ? <Empty icon="💰" title="No payments yet" /> : (
            <table className="w-full"><thead><tr className="border-b bg-[#F7F4EF]"><Th>Payment</Th><Th>Customer</Th><Th>Invoice</Th><Th>Amount</Th><Th>Method</Th><Th>Status</Th><Th>Date</Th></tr></thead>
              <tbody>{payments.map((p) => (
                <tr key={p._id} className="border-b border-black/5"><Td className="font-mono text-xs">{p.paymentNumber}</Td><Td>{p.customerId?.name}</Td><Td>{p.invoiceId?.invoiceNumber}</Td>
                  <Td>{fmtINR(p.amount)}</Td><Td className="capitalize">{(p.gateway || '').replace('_', ' ')}</Td><Td><StatusBadge status={p.status} /></Td><Td>{fmtDate(p.paidAt || p.createdAt)}</Td></tr>))}</tbody></table>))}
          {tab === 'expenses' && (expenses.length === 0 ? <Empty icon="🧮" title="No expenses recorded" /> : (
            <table className="w-full"><thead><tr className="border-b bg-[#F7F4EF]"><Th>Title</Th><Th>Category</Th><Th>Amount</Th><Th>Date</Th><Th>Project</Th></tr></thead>
              <tbody>{expenses.map((e) => (
                <tr key={e._id} className="border-b border-black/5"><Td>{e.title}</Td><Td>{e.category}</Td><Td>{fmtINR(e.amount)}</Td><Td>{fmtDate(e.date)}</Td><Td>{e.projectId?.title || '—'}</Td></tr>))}</tbody></table>))}
        </Card>
      )}

      {modal === 'invoice' && (
        <Modal title="Create invoice from approved quotation" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <Field label="Approved quotation *"><select className={inputCls} value={inv.quotationId} onChange={(e) => setInv({ ...inv, quotationId: e.target.value })}>
              <option value="">Select…</option>{approved.map((q) => <option key={q._id} value={q._id}>{q.quotationNumber} · {q.customerId?.name} · {fmtINR(q.totalAmount)}</option>)}</select></Field>
            <Field label="Due date"><input type="date" className={inputCls} value={inv.dueDate} onChange={(e) => setInv({ ...inv, dueDate: e.target.value })} /></Field>
            <button disabled={!inv.quotationId} className={`${btnPrimary} w-full`} onClick={() => run(() => api.post('/invoices', { quotationId: inv.quotationId, dueDate: inv.dueDate || undefined }), 'Could not create invoice')}>Create invoice</button>
            {approved.length === 0 && <p className="text-xs text-[#999]">No approved quotations are waiting to be invoiced.</p>}
          </div>
        </Modal>
      )}
      {modal === 'expense' && (
        <Modal title="Add expense" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <Field label="Title *"><input className={inputCls} value={exp.title} onChange={(e) => setExp({ ...exp, title: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category"><select className={inputCls} value={exp.category} onChange={(e) => setExp({ ...exp, category: e.target.value })}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Amount (₹) *"><input type="number" min="1" className={inputCls} value={exp.amount} onChange={(e) => setExp({ ...exp, amount: e.target.value })} /></Field>
            </div>
            <Field label="Notes"><textarea rows={2} className={inputCls} value={exp.notes} onChange={(e) => setExp({ ...exp, notes: e.target.value })} /></Field>
            <button className={`${btnPrimary} w-full`} onClick={() => run(async () => { await api.post('/expenses', { ...exp, amount: Number(exp.amount) }); setExp({ title: '', category: 'Materials', amount: '', notes: '' }); }, 'Could not save expense')}>Save expense</button>
          </div>
        </Modal>
      )}
      {modal && typeof modal === 'object' && 'pay' in modal && (
        <Modal title={`Record payment · ${modal.pay.invoiceNumber}`} onClose={() => setModal(null)}>
          <div className="space-y-3">
            <p className="text-sm text-[#555]">Balance due {fmtINR(modal.pay.balanceDue)}. Use this for cash, UPI or bank-transfer receipts (including advances).</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)"><input type="number" min="1" max={modal.pay.balanceDue} className={inputCls} value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
              <Field label="Method"><select className={inputCls} value={pay.gateway} onChange={(e) => setPay({ ...pay, gateway: e.target.value })}><option value="upi">UPI</option><option value="bank_transfer">Bank transfer</option><option value="cash">Cash</option></select></Field>
            </div>
            <Field label="Reference / UTR"><input className={inputCls} value={pay.reference} onChange={(e) => setPay({ ...pay, reference: e.target.value })} /></Field>
            <div className="flex gap-2"><button className={`${btnPrimary} flex-1`} onClick={() => run(() => api.post('/payments/manual', { invoiceId: modal.pay._id, amount: Number(pay.amount), gateway: pay.gateway, reference: pay.reference }), 'Could not record payment')}>Record payment</button>
              <button className={btnGhost} onClick={() => setModal(null)}>Cancel</button></div>
          </div>
        </Modal>
      )}
    </div>
  );
};
