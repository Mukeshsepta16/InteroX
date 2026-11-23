
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Download, Wallet, Receipt, CreditCard, TrendingUp } from 'lucide-react';
import { api, errMsg } from '../api/client';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import {
  btnGhost, btnPrimary, Card, Empty, ErrorBox, Field,
  fmtDate, fmtINR, inputCls, Loading, PageHeader, Td, Th
} from '../components/ui';

type Tab = 'invoices' | 'payments' | 'expenses';
type Row = Record<string, any>;

const CATEGORIES = [
  'Materials', 'Labour', 'Transport', 'Tools', 'Utilities',
  'Marketing', 'Software & AI', 'Office', 'Miscellaneous'
];

const matchesDate = (value: any, from: string, to: string) => {
  if (!from && !to) return true;
  if (!value) return false;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;

  const day = date.toISOString().slice(0, 10);
  return (!from || day >= from) && (!to || day <= to);
};

const exportCSV = (filename: string, rows: Row[]) => {
  if (!rows.length) {
    alert('No records available to export.');
    return;
  }

  const columns = Object.keys(rows[0]);
  const escape = (value: any) =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;

  const csv = [
    columns.map(escape).join(','),
    ...rows.map(row => columns.map(key => escape(row[key])).join(','))
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csv], {
    type: 'text/csv;charset=utf-8;'
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = filename;
  link.click();

  URL.revokeObjectURL(url);
};

const SummaryCard: React.FC<{
  title: string;
  amount: number;
  description: string;
  icon: React.ReactNode;
}> = ({ title, amount, description, icon }) => (
  <Card className="p-5">
    <div className="flex justify-between items-start gap-3">
      <div>
        <p className="text-xs uppercase tracking-wide text-[#777]">{title}</p>
        <h2 className="text-2xl font-semibold mt-2 text-[#242424]">
          {fmtINR(amount)}
        </h2>
        <p className="text-xs text-[#888] mt-1">{description}</p>
      </div>
      <div className="p-3 rounded-xl bg-[#F7F4EF] text-[#9A805B]">
        {icon}
      </div>
    </div>
  </Card>
);

export const InvoicePage: React.FC = () => {
  const [tab, setTab] = useState<Tab>('invoices');

  const [invoices, setInvoices] = useState<Row[]>([]);
  const [payments, setPayments] = useState<Row[]>([]);
  const [expenses, setExpenses] = useState<Row[]>([]);
  const [approved, setApproved] = useState<Row[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [modal, setModal] = useState<null | 'invoice' | 'expense' | { pay: Row }>(null);

  const [inv, setInv] = useState({ quotationId: '', dueDate: '' });
  const [exp, setExp] = useState({
    title: '', category: 'Materials', amount: '', notes: ''
  });
  const [pay, setPay] = useState({
    amount: '', gateway: 'upi', reference: ''
  });

  const load = useCallback(() => {
    setLoading(true);
    setError('');

    Promise.all([
      api.get('/invoices'),
      api.get('/payments'),
      api.get('/expenses'),
      api.get('/quotations', { params: { status: 'approved' } })
    ])
      .then(([i, p, e, q]) => {
        setInvoices(i.data.data || []);
        setPayments(p.data.data || []);
        setExpenses(e.data.data || []);
        setApproved(q.data.data || []);
      })
      .catch(e => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totals = useMemo(() => {
    const validInvoices = invoices.filter(
      i => !['draft', 'cancelled'].includes(i.status)
    );

    const collected = payments
      .filter(p => p.status === 'verified')
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const outstanding = validInvoices.reduce(
      (sum, i) => sum + Number(i.balanceDue || 0), 0
    );

    const invoiced = validInvoices.reduce(
      (sum, i) => sum + Number(i.totalAmount || 0), 0
    );

    const expenseTotal = expenses.reduce(
      (sum, e) => sum + Number(e.amount ?? e.amountInr ?? 0), 0
    );

    return {
      invoiced,
      collected,
      outstanding,
      expenseTotal
    };
  }, [invoices, payments, expenses]);

  const filteredInvoices = useMemo(() => invoices.filter(i => {
    const q = search.toLowerCase();

    return (
      (!q || [
        i.invoiceNumber,
        i.customerId?.name,
        i.customerId?.email,
        i.status
      ].some(v => String(v || '').toLowerCase().includes(q))) &&
      (!filter || i.status === filter) &&
      matchesDate(i.createdAt || i.issuedDate, from, to)
    );
  }), [invoices, search, filter, from, to]);

  const filteredPayments = useMemo(() => payments.filter(p => {
    const q = search.toLowerCase();

    return (
      (!q || [
        p.paymentNumber,
        p.customerId?.name,
        p.invoiceId?.invoiceNumber,
        p.gateway,
        p.reference,
        p.status
      ].some(v => String(v || '').toLowerCase().includes(q))) &&
      (!filter || p.status === filter) &&
      matchesDate(p.paidAt || p.createdAt, from, to)
    );
  }), [payments, search, filter, from, to]);

  const filteredExpenses = useMemo(() => expenses.filter(e => {
    const q = search.toLowerCase();

    return (
      (!q || [
        e.title,
        e.category,
        e.vendor,
        e.projectId?.title,
        e.notes
      ].some(v => String(v || '').toLowerCase().includes(q))) &&
      (!filter || e.category === filter) &&
      matchesDate(e.date || e.expenseDate || e.createdAt, from, to)
    );
  }), [expenses, search, filter, from, to]);

  const run = async (
    fn: () => Promise<unknown>,
    fallback: string
  ) => {
    try {
      await fn();
      setModal(null);
      load();
    } catch (e) {
      alert(errMsg(e, fallback));
    }
  };

  const exportCurrent = () => {
    if (tab === 'invoices') {
      exportCSV('interiox-invoices.csv', filteredInvoices.map(i => ({
        invoice: i.invoiceNumber,
        customer: i.customerId?.name,
        total: i.totalAmount,
        paid: i.amountPaid,
        balance: i.balanceDue,
        dueDate: i.dueDate,
        status: i.status
      })));
    } else if (tab === 'payments') {
      exportCSV('interiox-payments.csv', filteredPayments.map(p => ({
        payment: p.paymentNumber,
        customer: p.customerId?.name,
        invoice: p.invoiceId?.invoiceNumber,
        amount: p.amount,
        method: p.gateway,
        reference: p.reference,
        status: p.status,
        date: p.paidAt || p.createdAt
      })));
    } else {
      exportCSV('interiox-expenses.csv', filteredExpenses.map(e => ({
        title: e.title,
        category: e.category,
        amount: e.amount ?? e.amountInr,
        vendor: e.vendor,
        project: e.projectId?.title,
        date: e.date || e.expenseDate,
        notes: e.notes
      })));
    }
  };

  const count = tab === 'invoices'
    ? filteredInvoices.length
    : tab === 'payments'
      ? filteredPayments.length
      : filteredExpenses.length;

  const clearFilters = () => {
    setSearch('');
    setFilter('');
    setFrom('');
    setTo('');
  };

  return (
    <div className="space-y-6">

      <PageHeader
        title="Finance Management"
        subtitle="Manage invoices, payments, collections and expenses."
        action={
          <div className="flex flex-wrap gap-2">
            <button className={btnGhost} onClick={exportCurrent}>
              <Download className="w-4 h-4" /> Export CSV
            </button>

            {tab === 'expenses' && (
              <button className={btnPrimary} onClick={() => setModal('expense')}>
                <Plus className="w-4 h-4" /> Add expense
              </button>
            )}

            {tab === 'invoices' && (
              <button className={btnPrimary} onClick={() => setModal('invoice')}>
                <Plus className="w-4 h-4" /> Create invoice
              </button>
            )}
          </div>
        }
      />

      {loading ? (
        <Loading what="finance summary" />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <SummaryCard
            title="Total invoiced"
            amount={totals.invoiced}
            description={`${invoices.length} invoices`}
            icon={<Receipt className="w-5 h-5" />}
          />
          <SummaryCard
            title="Collected"
            amount={totals.collected}
            description="Verified payments"
            icon={<Wallet className="w-5 h-5" />}
          />
          <SummaryCard
            title="Outstanding"
            amount={totals.outstanding}
            description="Remaining invoice balance"
            icon={<CreditCard className="w-5 h-5" />}
          />
          <SummaryCard
            title="Business expenses"
            amount={totals.expenseTotal}
            description={`Collected less expenses: ${fmtINR(totals.collected - totals.expenseTotal)}`}
            icon={<TrendingUp className="w-5 h-5" />}
          />
        </div>
      )}

      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {(['invoices', 'payments', 'expenses'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => {
                setTab(t);
                setFilter('');
              }}
              className={`px-4 py-2 rounded-xl text-sm capitalize ${
                tab === t
                  ? 'bg-[#242424] text-white'
                  : 'bg-white border border-black/10'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <span className="text-xs text-[#888]">
          {count} matching records
        </span>
      </div>

      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              className={`${inputCls} pl-9`}
              placeholder={`Search ${tab}...`}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <Field label={tab === 'expenses' ? 'Category' : 'Status'}>
            <select
              className={inputCls}
              value={filter}
              onChange={e => setFilter(e.target.value)}
            >
              <option value="">All {tab === 'expenses' ? 'categories' : 'statuses'}</option>

              {tab === 'invoices' &&
                ['issued', 'partially_paid', 'paid', 'overdue', 'draft', 'cancelled'].map(s => (
                  <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                ))}

              {tab === 'payments' &&
                ['created', 'verified', 'failed', 'refunded'].map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}

              {tab === 'expenses' &&
                CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>

          <div className="flex items-end">
            <button className={`${btnGhost} w-full`} onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="From date">
            <input
              type="date"
              className={inputCls}
              value={from}
              onChange={e => setFrom(e.target.value)}
            />
          </Field>

          <Field label="To date">
            <input
              type="date"
              className={inputCls}
              min={from || undefined}
              value={to}
              onChange={e => setTo(e.target.value)}
            />
          </Field>
        </div>
      </Card>

      {loading ? (
        <Loading what={`${tab} records`} />
      ) : error ? (
        <ErrorBox message={error} onRetry={load} />
      ) : (
        <Card className="overflow-x-auto">

          {tab === 'invoices' && (
            filteredInvoices.length === 0 ? (
              <Empty icon="🧾" title="No invoices found" hint="Create an invoice from an approved quotation." />
            ) : (
              <table className="w-full min-w-[760px]">
                <thead>
                  <tr className="border-b bg-[#F7F4EF]">
                    <Th>Invoice</Th><Th>Customer</Th><Th>Total</Th>
                    <Th>Paid</Th><Th>Balance</Th><Th>Due</Th><Th>Status</Th><Th />
                  </tr>
                </thead>
                <tbody>
                  {filteredInvoices.map(i => (
                    <tr key={i._id} className="border-b border-black/5">
                      <Td className="font-mono text-xs">{i.invoiceNumber}</Td>
                      <Td>{i.customerId?.name || '—'}</Td>
                      <Td>{fmtINR(i.totalAmount)}</Td>
                      <Td>{fmtINR(i.amountPaid)}</Td>
                      <Td>{fmtINR(i.balanceDue)}</Td>
                      <Td>{fmtDate(i.dueDate)}</Td>
                      <Td><StatusBadge status={i.status} /></Td>
                      <Td>
                        {['issued', 'partially_paid', 'overdue'].includes(i.status) && (
                          <button
                            className="text-xs underline text-[#B89B72]"
                            onClick={() => {
                              setPay({
                                amount: String(i.balanceDue),
                                gateway: 'upi',
                                reference: ''
                              });
                              setModal({ pay: i });
                            }}
                          >
                            Record payment
                          </button>
                        )}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {tab === 'payments' && (
            filteredPayments.length === 0 ? (
              <Empty icon="💰" title="No payments found" />
            ) : (
              <table className="w-full min-w-[700px]">
                <thead>
                  <tr className="border-b bg-[#F7F4EF]">
                    <Th>Payment</Th><Th>Customer</Th><Th>Invoice</Th>
                    <Th>Amount</Th><Th>Method</Th><Th>Status</Th><Th>Date</Th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map(p => (
                    <tr key={p._id} className="border-b border-black/5">
                      <Td className="font-mono text-xs">{p.paymentNumber}</Td>
                      <Td>{p.customerId?.name || '—'}</Td>
                      <Td>{p.invoiceId?.invoiceNumber || '—'}</Td>
                      <Td>{fmtINR(p.amount)}</Td>
                      <Td className="capitalize">{(p.gateway || '').replace('_', ' ')}</Td>
                      <Td><StatusBadge status={p.status} /></Td>
                      <Td>{fmtDate(p.paidAt || p.createdAt)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {tab === 'expenses' && (
            filteredExpenses.length === 0 ? (
              <Empty icon="🧮" title="No expenses found" />
            ) : (
              <table className="w-full min-w-[650px]">
                <thead>
                  <tr className="border-b bg-[#F7F4EF]">
                    <Th>Title</Th><Th>Category</Th><Th>Amount</Th>
                    <Th>Vendor</Th><Th>Date</Th><Th>Project</Th>
                  </tr>
                </thead>
                <tbody>
                  {filteredExpenses.map(e => (
                    <tr key={e._id} className="border-b border-black/5">
                      <Td>{e.title}</Td>
                      <Td>{e.category}</Td>
                      <Td>{fmtINR(e.amount ?? e.amountInr)}</Td>
                      <Td>{e.vendor || '—'}</Td>
                      <Td>{fmtDate(e.date || e.expenseDate || e.createdAt)}</Td>
                      <Td>{e.projectId?.title || '—'}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}
        </Card>
      )}

      {modal === 'invoice' && (
        <Modal title="Create invoice from approved quotation" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <Field label="Approved quotation *">
              <select
                className={inputCls}
                value={inv.quotationId}
                onChange={e => setInv({ ...inv, quotationId: e.target.value })}
              >
                <option value="">Select quotation...</option>
                {approved.map(q => (
                  <option key={q._id} value={q._id}>
                    {q.quotationNumber} · {q.customerId?.name} · {fmtINR(q.totalAmount)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Due date">
              <input
                type="date"
                className={inputCls}
                value={inv.dueDate}
                onChange={e => setInv({ ...inv, dueDate: e.target.value })}
              />
            </Field>

            <button
              disabled={!inv.quotationId}
              className={`${btnPrimary} w-full`}
              onClick={() => run(
                () => api.post('/invoices', {
                  quotationId: inv.quotationId,
                  dueDate: inv.dueDate || undefined
                }),
                'Could not create invoice'
              )}
            >
              Create invoice
            </button>

            {approved.length === 0 && (
              <p className="text-xs text-[#999]">No approved quotations are waiting to be invoiced.</p>
            )}
          </div>
        </Modal>
      )}

      {modal === 'expense' && (
        <Modal title="Add business expense" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <Field label="Title *">
              <input
                className={inputCls}
                value={exp.title}
                onChange={e => setExp({ ...exp, title: e.target.value })}
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Category">
                <select
                  className={inputCls}
                  value={exp.category}
                  onChange={e => setExp({ ...exp, category: e.target.value })}
                >
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </Field>

              <Field label="Amount (₹) *">
                <input
                  type="number"
                  min="1"
                  className={inputCls}
                  value={exp.amount}
                  onChange={e => setExp({ ...exp, amount: e.target.value })}
                />
              </Field>
            </div>

            <Field label="Notes">
              <textarea
                rows={2}
                className={inputCls}
                value={exp.notes}
                onChange={e => setExp({ ...exp, notes: e.target.value })}
              />
            </Field>

            <button
              disabled={!exp.title.trim() || !(Number(exp.amount) > 0)}
              className={`${btnPrimary} w-full`}
              onClick={() => run(async () => {
                await api.post('/expenses', {
                  ...exp,
                  amount: Number(exp.amount)
                });
                setExp({ title: '', category: 'Materials', amount: '', notes: '' });
              }, 'Could not save expense')}
            >
              Save expense
            </button>
          </div>
        </Modal>
      )}

      {modal && typeof modal === 'object' && 'pay' in modal && (
        <Modal title={`Record payment · ${modal.pay.invoiceNumber}`} onClose={() => setModal(null)}>
          <div className="space-y-3">
            <p className="text-sm text-[#555]">
              Balance due: {fmtINR(modal.pay.balanceDue)}.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Amount (₹)">
                <input
                  type="number"
                  min="1"
                  max={modal.pay.balanceDue}
                  className={inputCls}
                  value={pay.amount}
                  onChange={e => setPay({ ...pay, amount: e.target.value })}
                />
              </Field>

              <Field label="Method">
                <select
                  className={inputCls}
                  value={pay.gateway}
                  onChange={e => setPay({ ...pay, gateway: e.target.value })}
                >
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="cash">Cash</option>
                </select>
              </Field>
            </div>

            <Field label="Reference / UTR">
              <input
                className={inputCls}
                value={pay.reference}
                onChange={e => setPay({ ...pay, reference: e.target.value })}
              />
            </Field>

            <div className="flex gap-2">
              <button
                disabled={
                  !(Number(pay.amount) > 0) ||
                  Number(pay.amount) > Number(modal.pay.balanceDue)
                }
                className={`${btnPrimary} flex-1`}
                onClick={() => run(
                  () => api.post('/payments/manual', {
                    invoiceId: modal.pay._id,
                    amount: Number(pay.amount),
                    gateway: pay.gateway,
                    reference: pay.reference
                  }),
                  'Could not record payment'
                )}
              >
                Record payment
              </button>

              <button className={btnGhost} onClick={() => setModal(null)}>
                Cancel
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default InvoicePage;
