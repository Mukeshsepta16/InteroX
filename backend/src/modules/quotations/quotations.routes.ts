import { Router } from 'express';
import { Quotation, QUOTATION_STATUSES } from '../../models/Quotation';
import { Project } from '../../models/Project';
import { User } from '../../models/User';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, canonical, forbidden, isId, nextCode, notFound, pick, role as roleOf, uid } from '../../utils/http';
import { computeTotals } from '../../utils/money';
import { isAdmin } from '../../utils/roles';

const router = Router();
const POPULATE = [
  { path: 'customerId', select: 'name email phone' },
  { path: 'projectId', select: 'projectCode title status' },
];
const EARLY_STAGES = ['New Enquiry', 'Under Review', 'Inspection', 'Quotation'];

async function scope(req: any): Promise<Record<string, any>> {
  const r = roleOf(req);
  const me = uid(req);
  if (isAdmin(r)) return {};
  if (r === 'interior_designer') {
    const mine = await Project.find({ assignedDesignerId: me }).distinct('_id');
    return { $or: [{ createdBy: me }, { projectId: { $in: mine } }] };
  }
  if (r === 'customer') return { customerId: me, status: { $ne: 'draft' } };
  return { _id: null }; // technicians / support: no access
}

// GET /quotations
router.get(
  '/quotations',
  ah(async (req, res) => {
    const filter = await scope(req);
    if (typeof req.query.status === 'string' && canonical(req.query.status, QUOTATION_STATUSES)) {
      Object.assign(filter, { status: canonical(req.query.status, QUOTATION_STATUSES) });
    }
    const list = await Quotation.find(filter).populate(POPULATE).sort({ createdAt: -1 }).limit(500);
    res.json({ success: true, data: list });
  })
);

// POST /quotations — admins & designers. Totals are always calculated on the server.
router.post(
  '/quotations',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    const body = pick(req.body, ['title', 'customerId', 'projectId', 'designId', 'items', 'lineItems', 'taxPercent', 'taxRate', 'discount', 'validUntil', 'notes', 'status']);
    if (!String(body.title || '').trim()) badRequest('title is required');

    let customerId = body.customerId || undefined;
    if (body.projectId === '') body.projectId = undefined;
    if (body.designId === '') body.designId = undefined;
    if (body.projectId) {
      if (!isId(body.projectId)) badRequest('Invalid projectId');
      const project: any = await Project.findById(body.projectId);
      if (!project) badRequest('Project not found');
      if (roleOf(req) === 'interior_designer' && String(project.assignedDesignerId) !== uid(req)) forbidden('That project is not assigned to you');
      customerId = customerId || String(project.customerId);
    }
    if (!isId(customerId)) badRequest('customerId is required (select the customer)');
    if (!(await User.exists({ _id: customerId, role: 'customer' }))) badRequest('customerId must refer to an existing customer');

    const totals = computeTotals(body.items ?? body.lineItems, body.taxPercent ?? body.taxRate ?? 18, body.discount ?? 0);
    if (totals.items.length === 0) badRequest('Add at least one line item with a description, quantity and price');

    let status = body.status ? canonical(body.status, ['draft', 'sent']) : 'draft';
    if (!status) badRequest('A new quotation can only be saved as draft or sent');
    if (body.validUntil && Number.isNaN(new Date(body.validUntil).getTime())) badRequest('Invalid validUntil');

    const q: any = await Quotation.create({
      quotationNumber: nextCode('QUO', 6),
      title: String(body.title).trim(),
      customerId,
      projectId: body.projectId || undefined,
      designId: body.designId || undefined,
      createdBy: uid(req),
      ...totals,
      status,
      validUntil: body.validUntil || new Date(Date.now() + 15 * 86400_000),
      notes: body.notes,
    });
    if (status === 'sent' && q.projectId) await Project.updateOne({ _id: q.projectId, status: { $in: EARLY_STAGES } }, { status: 'Quotation' });
    res.status(201).json({ success: true, data: await q.populate(POPULATE) });
  })
);

// PATCH /quotations/:id — staff edit / change status
router.patch(
  '/quotations/:id',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findOne({ _id: req.params.id, ...(await scope(req)) });
    if (!q) notFound('Quotation');

    const body = pick(req.body, ['title', 'items', 'lineItems', 'taxPercent', 'taxRate', 'discount', 'validUntil', 'notes', 'status']);
    const editingMoney = ['items', 'lineItems', 'taxPercent', 'taxRate', 'discount'].some((k) => body[k] !== undefined);
    if (editingMoney) {
      if (['approved', 'rejected'].includes(q.status)) badRequest('An approved or rejected quotation cannot be edited. Create a revision instead.');
      const totals = computeTotals(body.items ?? body.lineItems ?? q.items, body.taxPercent ?? body.taxRate ?? q.taxPercent, body.discount ?? q.discount);
      if (totals.items.length === 0) badRequest('Add at least one valid line item');
      Object.assign(q, totals);
    }
    if (body.status !== undefined) {
      const status = canonical(body.status, QUOTATION_STATUSES);
      if (!status) badRequest(`status must be one of: ${QUOTATION_STATUSES.join(', ')}`);
      // Only admins may record a customer decision on their behalf (e.g. approval received by phone).
      if (['approved', 'rejected'].includes(status) && !isAdmin(roleOf(req))) forbidden('Only the customer or an admin can approve/reject a quotation');
      q.status = status;
      if (['approved', 'rejected'].includes(status)) q.respondedAt = new Date();
    }
    if (body.title !== undefined) q.title = String(body.title).trim();
    if (body.notes !== undefined) q.notes = body.notes;
    if (body.validUntil !== undefined) {
      if (Number.isNaN(new Date(body.validUntil).getTime())) badRequest('Invalid validUntil');
      q.validUntil = body.validUntil;
    }
    await q.save();
    if (q.projectId) {
      if (q.status === 'sent') await Project.updateOne({ _id: q.projectId, status: { $in: EARLY_STAGES } }, { status: 'Quotation' });
      if (q.status === 'approved') await Project.updateOne({ _id: q.projectId, status: { $in: EARLY_STAGES } }, { status: 'Approval' });
    }
    res.json({ success: true, data: await q.populate(POPULATE) });
  })
);

// POST /quotations/:id/respond — the customer approves or rejects a quotation sent to them
router.post(
  '/quotations/:id/respond',
  requireRole('customer'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findOne({ _id: req.params.id, customerId: uid(req) });
    if (!q) notFound('Quotation');
    const decision = String(req.body?.decision || '').toLowerCase();
    if (!['approve', 'reject'].includes(decision)) badRequest('decision must be "approve" or "reject"');
    if (q.status !== 'sent') badRequest(`This quotation is ${q.status} and can no longer be answered`);
    if (q.validUntil && q.validUntil.getTime() < Date.now()) {
      q.status = 'expired';
      await q.save();
      badRequest('This quotation has expired. Please ask InterioX for a revised quotation.');
    }
    q.status = decision === 'approve' ? 'approved' : 'rejected';
    q.customerNote = req.body?.note ? String(req.body.note).slice(0, 1000) : undefined;
    q.respondedAt = new Date();
    await q.save();
    if (q.status === 'approved' && q.projectId) {
      await Project.updateOne({ _id: q.projectId, status: { $in: EARLY_STAGES } }, { status: 'Approval' });
    }
    res.json({ success: true, data: q });
  })
);

export default router;
