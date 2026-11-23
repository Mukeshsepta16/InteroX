import crypto from 'crypto';
import { Router } from 'express';
import { config, razorpayLive } from '../../config';
import { Invoice } from '../../models/Invoice';
import { Payment } from '../../models/Payment';
import { Quotation } from '../../models/Quotation';
import { User } from '../../models/User';
import { Expense } from '../../models/CatalogOps';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, forbidden, HttpError, isId, nextCode, notFound, num, pick, role as roleOf, uid } from '../../utils/http';
import { computeTotals } from '../../utils/money';
import { isAdmin } from '../../utils/roles';

const router = Router();
const PAYABLE = ['issued', 'partially_paid', 'overdue'];

async function refreshOverdue() {
  await Invoice.updateMany(
    { status: { $in: ['issued', 'partially_paid'] }, dueDate: { $lt: new Date() }, balanceDue: { $gt: 0 } },
    { $set: { status: 'overdue' } }
  );
}

/** Apply a verified payment to its invoice. */
async function applyToInvoice(invoiceId: any, amount: number) {
  const inv: any = await Invoice.findByIdAndUpdate(invoiceId, { $inc: { amountPaid: amount } }, { new: true });
  if (!inv) return null;
  inv.balanceDue = Math.max(0, Math.round((inv.totalAmount - inv.amountPaid) * 100) / 100);
  inv.status = inv.balanceDue <= 0.009 ? 'paid' : 'partially_paid';
  await inv.save();
  return inv;
}

// ─── Invoices ────────────────────────────────────────────────────────────────
router.get(
  '/invoices',
  requireRole('super_admin', 'admin', 'customer'),
  ah(async (req, res) => {
    await refreshOverdue();
    const filter = isAdmin(roleOf(req)) ? {} : { customerId: uid(req), status: { $ne: 'draft' } };
    const invoices = await Invoice.find(filter).populate('customerId', 'name email phone').sort({ createdAt: -1 }).limit(500);
    res.json({ success: true, data: invoices });
  })
);

router.post(
  '/invoices',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    const body = pick(req.body, ['customerId', 'projectId', 'quotationId', 'items', 'taxPercent', 'discount', 'dueDate', 'notes']);
    let { customerId, projectId } = body;
    let items = body.items;
    let taxPercent = body.taxPercent;
    let discount = body.discount;

    if (body.quotationId) {
      if (!isId(body.quotationId)) badRequest('Invalid quotationId');
      const q: any = await Quotation.findById(body.quotationId);
      if (!q) notFound('Quotation');
      if (q.status !== 'approved') badRequest('Only an approved quotation can be invoiced');
      customerId = customerId || String(q.customerId);
      projectId = projectId || (q.projectId ? String(q.projectId) : undefined);
      if (!items) {
        items = q.items;
        taxPercent = taxPercent ?? q.taxPercent;
        discount = discount ?? q.discount;
      }
    }
    if (!isId(customerId)) badRequest('customerId is required');
    if (!(await User.exists({ _id: customerId, role: 'customer' }))) badRequest('customerId must refer to an existing customer');
    const totals = computeTotals(items, taxPercent ?? 18, discount ?? 0);
    if (totals.items.length === 0 || totals.totalAmount <= 0) badRequest('Add at least one line item with a positive total');
    const due = body.dueDate ? new Date(body.dueDate) : new Date(Date.now() + 7 * 86400_000);
    if (Number.isNaN(due.getTime())) badRequest('Invalid dueDate');

    const invoice = await Invoice.create({
      invoiceNumber: nextCode('INV', 6),
      customerId,
      projectId: projectId || undefined,
      quotationId: body.quotationId || undefined,
      ...totals,
      amountPaid: 0,
      balanceDue: totals.totalAmount,
      status: 'issued',
      dueDate: due,
      notes: body.notes,
    });
    res.status(201).json({ success: true, data: invoice });
  })
);

// ─── Payments ────────────────────────────────────────────────────────────────
async function createRazorpayOrder(amountPaise: number, receipt: string): Promise<string> {
  const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt }),
  });
  if (!r.ok) throw new HttpError(502, `Razorpay rejected the order (${r.status})`);
  const data: any = await r.json();
  return String(data.id);
}

// POST /payments/create-order — customer pays (part of) their own invoice; admins can start one too
router.post(
  '/payments/create-order',
  requireRole('super_admin', 'admin', 'customer'),
  ah(async (req, res) => {
    const { invoiceId } = req.body || {};
    if (!isId(invoiceId)) badRequest('invoiceId is required');
    const invoice: any = await Invoice.findById(invoiceId);
    if (!invoice) notFound('Invoice');
    if (roleOf(req) === 'customer' && String(invoice.customerId) !== uid(req)) forbidden('This invoice does not belong to you');
    if (!PAYABLE.includes(invoice.status)) badRequest(`This invoice is ${invoice.status} and cannot be paid`);

    const amount = req.body?.amount !== undefined ? num(req.body.amount, NaN) : invoice.balanceDue;
    if (!(amount > 0)) badRequest('amount must be greater than 0');
    if (amount > invoice.balanceDue + 0.009) badRequest(`amount cannot exceed the balance due (₹${invoice.balanceDue})`);

    const paymentNumber = nextCode('PAY', 6);
    const live = razorpayLive();
    const orderId = live
      ? await createRazorpayOrder(Math.round(amount * 100), paymentNumber)
      : `order_mock_${crypto.randomBytes(8).toString('hex')}`;

    const payment: any = await Payment.create({
      paymentNumber,
      customerId: invoice.customerId,
      invoiceId: invoice._id,
      projectId: invoice.projectId,
      amount,
      currency: 'INR',
      gateway: 'razorpay',
      razorpayOrderId: orderId,
      status: 'created',
    });
    res.status(201).json({
      success: true,
      data: {
        paymentId: payment._id,
        razorpayOrderId: orderId,
        amountPaise: Math.round(amount * 100),
        currency: 'INR',
        keyId: live ? config.razorpayKeyId : 'rzp_test_placeholder',
        mode: live ? 'razorpay' : 'mock',
      },
    });
  })
);

// POST /payments/verify — HMAC-SHA256 signature verified on the server
router.post(
  '/payments/verify',
  requireRole('super_admin', 'admin', 'customer'),
  ah(async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) badRequest('razorpay_order_id, razorpay_payment_id and razorpay_signature are required');
    const payment: any = await Payment.findOne({ razorpayOrderId: String(razorpay_order_id) });
    if (!payment) notFound('Payment order');
    if (roleOf(req) === 'customer' && String(payment.customerId) !== uid(req)) forbidden();
    if (payment.status === 'verified') return res.json({ success: true, data: payment }); // idempotent

    const live = razorpayLive();
    const expected = crypto
      .createHmac('sha256', config.razorpayKeySecret || 'unset')
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');
    const sig = String(razorpay_signature);
    const matches = live && sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    // Test-only escape hatch: needs explicit opt-in, never in production, never with live keys.
    const devBypass = !live && !config.isProd && config.allowDevPaymentBypass && sig === 'dev_verified_signature';

    if (!matches && !devBypass) {
      await Payment.updateOne({ _id: payment._id, status: 'created' }, { status: 'failed' });
      return res.status(400).json({ success: false, message: 'Payment signature could not be verified.' });
    }

    const updated: any = await Payment.findOneAndUpdate(
      { _id: payment._id, status: 'created' },
      { status: 'verified', razorpayPaymentId: String(razorpay_payment_id), razorpaySignature: sig, paidAt: new Date() },
      { new: true }
    );
    if (!updated) return res.json({ success: true, data: await Payment.findById(payment._id) }); // raced with another verify
    await applyToInvoice(updated.invoiceId, updated.amount);
    res.json({ success: true, data: updated });
  })
);

// POST /payments/manual — admins record cash / UPI / bank-transfer receipts (advance payments etc.)
router.post(
  '/payments/manual',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    const { invoiceId, gateway = 'bank_transfer', reference } = req.body || {};
    if (!isId(invoiceId)) badRequest('invoiceId is required');
    if (!['bank_transfer', 'upi', 'cash'].includes(gateway)) badRequest('gateway must be bank_transfer, upi or cash');
    const invoice: any = await Invoice.findById(invoiceId);
    if (!invoice) notFound('Invoice');
    if (!PAYABLE.includes(invoice.status)) badRequest(`This invoice is ${invoice.status} and cannot receive payments`);
    const amount = num(req.body?.amount, NaN);
    if (!(amount > 0) || amount > invoice.balanceDue + 0.009) badRequest('amount must be > 0 and not exceed the balance due');

    const payment = await Payment.create({
      paymentNumber: nextCode('PAY', 6),
      customerId: invoice.customerId,
      invoiceId: invoice._id,
      projectId: invoice.projectId,
      amount,
      gateway,
      reference: reference ? String(reference).slice(0, 120) : undefined,
      recordedBy: uid(req),
      status: 'verified',
      paidAt: new Date(),
    });
    await applyToInvoice(invoice._id, amount);
    res.status(201).json({ success: true, data: payment });
  })
);

router.get(
  '/payments',
  requireRole('super_admin', 'admin', 'customer'),
  ah(async (req, res) => {
    const filter = isAdmin(roleOf(req)) ? {} : { customerId: uid(req) };
    const payments = await Payment.find(filter)
      .populate('customerId', 'name email')
      .populate('invoiceId', 'invoiceNumber totalAmount')
      .sort({ createdAt: -1 })
      .limit(500);
    res.json({ success: true, data: payments });
  })
);

// ─── Expenses (admin only) ───────────────────────────────────────────────────
router.get(
  '/expenses',
  requireRole('super_admin', 'admin'),
  ah(async (_req, res) => {
    res.json({ success: true, data: await Expense.find().populate('projectId', 'title projectCode').sort({ expenseDate: -1 }).limit(500) });
  })
);

router.post(
  '/expenses',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    const body = pick(req.body, ['title', 'category', 'amountInr', 'amount', 'projectId', 'vendor', 'expenseDate', 'date', 'notes']);
    const amount = num(body.amountInr ?? body.amount, NaN);
    if (!String(body.title || '').trim()) badRequest('title is required');
    if (!String(body.category || '').trim()) badRequest('category is required');
    if (!(amount > 0)) badRequest('amount must be greater than 0');
    if (body.projectId === '') body.projectId = undefined;
    if (body.projectId && !isId(body.projectId)) badRequest('Invalid projectId');
    const when = body.expenseDate ?? body.date;
    if (when && Number.isNaN(new Date(when).getTime())) badRequest('Invalid date');
    const expense = await Expense.create({
      title: String(body.title).trim(),
      category: String(body.category).trim(),
      amountInr: amount,
      projectId: body.projectId,
      vendor: body.vendor,
      expenseDate: when || new Date(),
      notes: body.notes,
      recordedBy: uid(req),
    });
    res.status(201).json({ success: true, data: expense });
  })
);

export default router;
