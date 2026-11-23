import { Router } from 'express';
import { SupportTicket, TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_STATUSES } from '../../models/SupportTicket';
import { Review } from '../../models/Review';
import { Project } from '../../models/Project';
import { User } from '../../models/User';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, canonical, forbidden, isId, nextCode, notFound, pick, role as roleOf, uid } from '../../utils/http';
import { isAdmin } from '../../utils/roles';

const router = Router();
const POPULATE = [
  { path: 'customerId', select: 'name email phone' },
  { path: 'assignedTo', select: 'name email' },
];
const isDesk = (r: string) => isAdmin(r) || r === 'customer_support';

// ─── Support tickets ─────────────────────────────────────────────────────────
router.get(
  '/support',
  requireRole('super_admin', 'admin', 'customer_support', 'customer'),
  ah(async (req, res) => {
    const filter: Record<string, any> = isDesk(roleOf(req)) ? {} : { customerId: uid(req) };
    const status = canonical(req.query.status, TICKET_STATUSES);
    if (status) filter.status = status;
    const tickets = await SupportTicket.find(filter).populate(POPULATE).sort({ createdAt: -1 }).limit(500);
    res.json({ success: true, data: tickets });
  })
);

router.post(
  '/support',
  requireRole('super_admin', 'admin', 'customer_support', 'customer'),
  ah(async (req, res) => {
    const r = roleOf(req);
    const body = pick(req.body, ['subject', 'description', 'message', 'priority', 'category', 'projectId', 'customerId']);
    const description = String(body.description || body.message || '').trim();
    const subject = String(body.subject || '').trim();
    if (!subject || !description) badRequest('subject and description are required');

    let customerId = uid(req);
    if (isDesk(r)) {
      if (!isId(body.customerId)) badRequest('customerId is required when creating a ticket for a customer');
      if (!(await User.exists({ _id: body.customerId, role: 'customer' }))) badRequest('customerId must refer to an existing customer');
      customerId = body.customerId;
    }
    if (body.projectId) {
      if (!isId(body.projectId)) badRequest('Invalid projectId');
      if (!(await Project.exists({ _id: body.projectId, customerId }))) badRequest('That project does not belong to this customer');
    }
    const ticket: any = await SupportTicket.create({
      ticketNumber: nextCode('TKT', 6),
      customerId,
      projectId: body.projectId || undefined,
      subject: subject.slice(0, 200),
      description: description.slice(0, 5000),
      priority: canonical(body.priority, TICKET_PRIORITIES) || 'medium',
      category: canonical(body.category, TICKET_CATEGORIES) || 'General Enquiry',
    });
    res.status(201).json({ success: true, data: await ticket.populate(POPULATE) });
  })
);

router.get(
  '/support/:id',
  requireRole('super_admin', 'admin', 'customer_support', 'customer'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid ticket id');
    const filter: Record<string, any> = { _id: req.params.id };
    if (!isDesk(roleOf(req))) filter.customerId = uid(req);
    const ticket = await SupportTicket.findOne(filter).populate(POPULATE);
    if (!ticket) notFound('Ticket');
    res.json({ success: true, data: ticket });
  })
);

router.post(
  '/support/:id/replies',
  requireRole('super_admin', 'admin', 'customer_support', 'customer'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid ticket id');
    const r = roleOf(req);
    const filter: Record<string, any> = { _id: req.params.id };
    if (!isDesk(r)) filter.customerId = uid(req);
    const ticket: any = await SupportTicket.findOne(filter);
    if (!ticket) notFound('Ticket');
    const message = String(req.body?.message || '').trim();
    if (!message) badRequest('message is required');
    const u = (req as any).user;
    ticket.replies.push({ authorId: u.id, authorName: u.name, authorRole: r, message: message.slice(0, 5000) });
    if (!isDesk(r) && ['resolved', 'closed'].includes(ticket.status)) ticket.status = 'open';
    else if (isDesk(r) && ticket.status === 'open') ticket.status = 'in_progress';
    await ticket.save();
    res.status(201).json({ success: true, data: await ticket.populate(POPULATE) });
  })
);

router.patch(
  '/support/:id',
  requireRole('super_admin', 'admin', 'customer_support'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid ticket id');
    const ticket: any = await SupportTicket.findById(req.params.id);
    if (!ticket) notFound('Ticket');
    const body = pick(req.body, ['status', 'priority', 'category', 'assignedTo', 'resolution']);
    if (body.status !== undefined) {
      const s = canonical(body.status, TICKET_STATUSES);
      if (!s) badRequest(`status must be one of: ${TICKET_STATUSES.join(', ')}`);
      ticket.status = s;
    }
    if (body.priority !== undefined) {
      const p = canonical(body.priority, TICKET_PRIORITIES);
      if (!p) badRequest('Invalid priority');
      ticket.priority = p;
    }
    if (body.category !== undefined) {
      const c = canonical(body.category, TICKET_CATEGORIES);
      if (!c) badRequest('Invalid category');
      ticket.category = c;
    }
    if (body.assignedTo !== undefined) {
      if (body.assignedTo === '' || body.assignedTo === null) ticket.assignedTo = undefined;
      else {
        if (!isId(body.assignedTo) || !(await User.exists({ _id: body.assignedTo, role: { $in: ['customer_support', 'admin', 'super_admin'] }, isActive: true }))) badRequest('assignedTo must be an active support/admin user');
        ticket.assignedTo = body.assignedTo;
      }
    }
    if (body.resolution !== undefined) ticket.resolution = String(body.resolution).slice(0, 5000);
    await ticket.save();
    res.json({ success: true, data: await ticket.populate(POPULATE) });
  })
);

// ─── Reviews & feedback ──────────────────────────────────────────────────────
router.get(
  '/reviews',
  ah(async (req, res) => {
    const r = roleOf(req);
    let filter: Record<string, any>;
    if (req.query.published === 'true') filter = { isPublished: true };
    else if (isDesk(r)) filter = {};
    else filter = { customerId: uid(req) };
    const reviews = await Review.find(filter).populate('customerId', 'name').populate('targetUserId', 'name role').sort({ createdAt: -1 }).limit(300);
    res.json({ success: true, data: reviews });
  })
);

router.post(
  '/reviews',
  requireRole('customer'),
  ah(async (req, res) => {
    const body = pick(req.body, ['rating', 'title', 'comment', 'projectId', 'targetUserId', 'photos']);
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) badRequest('rating must be a whole number from 1 to 5');
    if (body.projectId) {
      if (!isId(body.projectId)) badRequest('Invalid projectId');
      if (!(await Project.exists({ _id: body.projectId, customerId: uid(req) }))) forbidden('You can only review your own projects');
    }
    if (body.targetUserId && !isId(body.targetUserId)) badRequest('Invalid targetUserId');
    const photos = Array.isArray(body.photos) ? body.photos.filter((p: any) => typeof p === 'string' && /^(\/uploads\/|https?:\/\/)/.test(p)).slice(0, 5) : [];
    const review = await Review.create({
      customerId: uid(req),
      rating,
      title: body.title ? String(body.title).slice(0, 150) : undefined,
      comment: body.comment ? String(body.comment).slice(0, 3000) : undefined,
      projectId: body.projectId || undefined,
      targetUserId: body.targetUserId || undefined,
      photos,
      isPublished: false, // an admin approves reviews before they appear publicly
    });
    res.status(201).json({ success: true, data: review });
  })
);

router.patch(
  '/reviews/:id',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid review id');
    const review = await Review.findByIdAndUpdate(req.params.id, { $set: { isPublished: req.body?.isPublished === true } }, { new: true });
    if (!review) notFound('Review');
    res.json({ success: true, data: review });
  })
);

export default router;
