import { Router } from 'express';
import { Project, PROJECT_STATUSES } from '../../models/Project';
import { Review } from '../../models/Review';
import { User } from '../../models/User';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, canonical, forbidden, isId, nextCode, notFound, num, pick, role as roleOf, uid } from '../../utils/http';
import { isAdmin } from '../../utils/roles';

const router = Router();

const POPULATE = [
  { path: 'customerId', select: 'name email phone' },
  { path: 'assignedDesignerId', select: 'name email' },
  { path: 'assignedTechnicianId', select: 'name email' },
];

function scope(req: any): Record<string, any> {
  const r = roleOf(req);
  const me = uid(req);
  if (isAdmin(r) || r === 'customer_support') return {};
  if (r === 'interior_designer') return { assignedDesignerId: me };
  if (r === 'technician') return { assignedTechnicianId: me };
  return { customerId: me };
}

/** Empty strings from HTML forms must not reach ObjectId casts. */
function cleanIds(body: Record<string, any>, keys: string[]) {
  for (const k of keys) {
    if (body[k] === '' || body[k] === null) body[k] = undefined;
    else if (body[k] !== undefined && !isId(body[k])) badRequest(`Invalid ${k}`);
  }
}

function normalizeDates(body: Record<string, any>, keys: string[]) {
  for (const k of keys) {
    if (body[k] === '' || body[k] === null) body[k] = undefined;
    else if (body[k] !== undefined && Number.isNaN(new Date(body[k]).getTime())) badRequest(`Invalid date for ${k}`);
  }
}

function applyStatusSideEffects(project: any, newStatus: string) {
  if (newStatus === 'In Progress' && !project.startDate) project.startDate = new Date();
  if (newStatus === 'Completed') {
    project.progressPercentage = 100;
    if (!project.endDate) project.endDate = new Date();
  }
}

// GET /projects
router.get(
  '/projects',
  ah(async (req, res) => {
    const filter: Record<string, any> = scope(req);
    if (typeof req.query.status === 'string' && canonical(req.query.status, PROJECT_STATUSES)) {
      filter.status = canonical(req.query.status, PROJECT_STATUSES);
    }
    const projects = await Project.find(filter).populate(POPULATE).sort({ createdAt: -1 }).limit(500);
    res.json({ success: true, data: projects });
  })
);

// POST /projects — staff create on behalf of a customer; customers open an enquiry for themselves
router.post(
  '/projects',
  ah(async (req, res) => {
    const r = roleOf(req);
    const staffCreate = ['super_admin', 'admin', 'interior_designer'].includes(r);
    if (!staffCreate && r !== 'customer') forbidden();

    const body = pick(req.body, [
      'title', 'description', 'address', 'notes', 'roomType', 'designStyle', 'budgetInr', 'budget',
      'customerId', 'assignedDesignerId', 'assignedTechnicianId', 'startDate', 'endDate', 'designId', 'conceptId', 'status',
    ]);
    if (!String(body.title || '').trim()) badRequest('title is required');
    if (body.budgetInr === undefined && body.budget !== undefined) body.budgetInr = body.budget;
    delete body.budget;
    if (body.budgetInr !== undefined) {
      body.budgetInr = num(body.budgetInr, NaN);
      if (!(body.budgetInr >= 0)) badRequest('budget must be a positive number');
    }
    cleanIds(body, ['customerId', 'assignedDesignerId', 'assignedTechnicianId', 'designId']);
    normalizeDates(body, ['startDate', 'endDate']);

    if (r === 'customer') {
      body.customerId = uid(req);
      body.status = 'New Enquiry';
      delete body.assignedDesignerId;
      delete body.assignedTechnicianId;
    } else {
      if (!body.customerId) badRequest('customerId is required (choose the customer this project is for)');
      const cust = await User.findOne({ _id: body.customerId, role: 'customer' }).select('_id');
      if (!cust) badRequest('customerId must refer to an existing customer');
      body.status = body.status ? canonical(body.status, PROJECT_STATUSES) || badRequest('Invalid status') : 'New Enquiry';
      if (r === 'interior_designer') body.assignedDesignerId = uid(req);
    }

    const project: any = await Project.create({ ...body, projectCode: nextCode('PRJ', 5) });
    applyStatusSideEffects(project, project.status);
    await project.save();
    res.status(201).json({ success: true, data: await project.populate(POPULATE) });
  })
);

// GET /projects/:id
router.get(
  '/projects/:id',
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid project id');
    const project = await Project.findOne({ _id: req.params.id, ...scope(req) }).populate(POPULATE);
    if (!project) notFound('Project');
    res.json({ success: true, data: project });
  })
);

// PATCH /projects/:id
router.patch(
  '/projects/:id',
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid project id');
    const r = roleOf(req);
    const project: any = await Project.findOne({ _id: req.params.id, ...scope(req) });
    if (!project) notFound('Project');

    let allowed: string[];
    if (isAdmin(r)) {
      allowed = ['title', 'description', 'address', 'notes', 'roomType', 'designStyle', 'budgetInr', 'budget', 'startDate', 'endDate',
        'status', 'progressPercentage', 'assignedDesignerId', 'assignedTechnicianId'];
    } else if (r === 'interior_designer') {
      allowed = ['description', 'notes', 'startDate', 'endDate', 'status', 'progressPercentage', 'budgetInr', 'budget'];
    } else if (r === 'technician') {
      allowed = ['status', 'progressPercentage'];
    } else if (r === 'customer') {
      allowed = ['status']; // customers may only withdraw an enquiry
    } else {
      forbidden();
    }
    const body = pick(req.body, allowed!);
    if (body.budgetInr === undefined && body.budget !== undefined) body.budgetInr = body.budget;
    delete body.budget;
    cleanIds(body, ['assignedDesignerId', 'assignedTechnicianId']);
    normalizeDates(body, ['startDate', 'endDate']);

    if (body.status !== undefined) {
      const status = canonical(body.status, PROJECT_STATUSES);
      if (!status) badRequest(`status must be one of: ${PROJECT_STATUSES.join(', ')}`);
      if (r === 'customer') {
        if (status !== 'Cancelled' || !['New Enquiry', 'Under Review'].includes(project.status)) {
          forbidden('Customers can only withdraw an enquiry that has not been quoted yet');
        }
      }
      if ((r === 'technician' || r === 'interior_designer') && ['Completed', 'Cancelled', 'On Hold'].includes(status)) {
        forbidden('Only an admin can complete, hold or cancel a project (after quality check)');
      }
      body.status = status;
    }
    if (body.progressPercentage !== undefined) {
      const p = num(body.progressPercentage, NaN);
      if (!(p >= 0 && p <= 100)) badRequest('progressPercentage must be between 0 and 100');
      body.progressPercentage = Math.round(p);
    }
    if (body.budgetInr !== undefined) {
      body.budgetInr = num(body.budgetInr, NaN);
      if (!(body.budgetInr >= 0)) badRequest('budget must be a positive number');
    }
    if (body.title !== undefined && !String(body.title).trim()) badRequest('title cannot be empty');

    // Unset ids sent as '' (cleanIds turned them into undefined) mean "unassign".
    for (const k of ['assignedDesignerId', 'assignedTechnicianId']) {
      if (k in (req.body || {}) && body[k] === undefined) project[k] = undefined;
    }
    Object.assign(project, body);
    if (body.status) applyStatusSideEffects(project, body.status);
    await project.save();
    res.json({ success: true, data: await project.populate(POPULATE) });
  })
);

// POST /projects/:id/progress — work notes + photos from designers / technicians / admins
router.post(
  '/projects/:id/progress',
  requireRole('super_admin', 'admin', 'interior_designer', 'technician'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid project id');
    const project: any = await Project.findOne({ _id: req.params.id, ...scope(req) });
    if (!project) notFound('Project');

    const note = String(req.body?.note || '').trim();
    const photos: string[] = Array.isArray(req.body?.photos) ? req.body.photos.filter((p: any) => typeof p === 'string').slice(0, 10) : [];
    if (!note && photos.length === 0) badRequest('Add a note or at least one photo');
    if (photos.some((p) => !/^(\/uploads\/|https?:\/\/)/.test(p))) badRequest('photos must be URLs returned by /uploads');

    const r = roleOf(req);
    const u = (req as any).user;
    let status: string | undefined;
    if (req.body?.status) {
      status = canonical(req.body.status, PROJECT_STATUSES);
      if (!status) badRequest('Invalid status');
      if (r !== 'super_admin' && r !== 'admin' && ['Completed', 'Cancelled', 'On Hold'].includes(status)) forbidden('Only an admin can complete, hold or cancel a project');
    }
    project.progressUpdates.push({ note, photos, status, byId: u.id, byName: u.name, byRole: r });
    if (status) {
      project.status = status;
      applyStatusSideEffects(project, status);
    }
    if (req.body?.progressPercentage !== undefined) {
      const p = num(req.body.progressPercentage, NaN);
      if (!(p >= 0 && p <= 100)) badRequest('progressPercentage must be between 0 and 100');
      project.progressPercentage = Math.round(p);
    }
    await project.save();
    res.status(201).json({ success: true, data: await project.populate(POPULATE) });
  })
);

// PATCH /projects/:id/portfolio — admins publish genuine completed work (real photos only)
router.patch(
  '/projects/:id/portfolio',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid project id');
    const project: any = await Project.findById(req.params.id);
    if (!project) notFound('Project');
    const body = pick(req.body, ['isPortfolioPublished', 'location', 'beforeImageUrls', 'afterImageUrls', 'materialsUsed', 'durationLabel', 'customerFeedback']);
    const urlList = (v: any) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && /^(\/uploads\/|https?:\/\/)/.test(x)).slice(0, 12) : undefined);
    if (body.beforeImageUrls !== undefined) body.beforeImageUrls = urlList(body.beforeImageUrls);
    if (body.afterImageUrls !== undefined) body.afterImageUrls = urlList(body.afterImageUrls);
    if (body.materialsUsed !== undefined) body.materialsUsed = Array.isArray(body.materialsUsed) ? body.materialsUsed.map(String).slice(0, 30) : [];
    if (body.isPortfolioPublished === true) {
      if (project.status !== 'Completed') badRequest('Only completed projects can be published to the portfolio');
      const after = body.afterImageUrls ?? project.afterImageUrls;
      if (!after || after.length === 0) badRequest('Upload at least one completed-work photo before publishing');
    }
    Object.assign(project, body);
    await project.save();
    res.json({ success: true, data: project });
  })
);

// GET /portfolio — public-facing gallery for logged-in apps: genuine, completed, published projects only
router.get(
  '/portfolio',
  ah(async (req, res) => {
    const filter: Record<string, any> = { status: 'Completed', isPortfolioPublished: true };
    if (typeof req.query.roomType === 'string' && req.query.roomType) filter.roomType = req.query.roomType;
    if (typeof req.query.style === 'string' && req.query.style) filter.designStyle = req.query.style;
    const projects: any[] = await Project.find(filter).sort({ updatedAt: -1 }).limit(60).lean();
    const reviews: any[] = await Review.find({ projectId: { $in: projects.map((p) => p._id) }, isPublished: true }).select('projectId rating comment').lean();
    const byProject = new Map<string, any[]>();
    for (const rv of reviews) {
      const k = String(rv.projectId);
      byProject.set(k, [...(byProject.get(k) || []), { rating: rv.rating, comment: rv.comment }]);
    }
    const data = projects.map((p) => ({
      _id: p._id,
      title: p.title,
      description: p.description,
      roomType: p.roomType,
      designStyle: p.designStyle,
      location: p.location,
      budget: p.budgetInr,
      duration: p.durationLabel,
      materialsUsed: p.materialsUsed || [],
      beforeImageUrls: p.beforeImageUrls || [],
      afterImageUrls: p.afterImageUrls || [],
      customerFeedback: p.customerFeedback,
      reviews: byProject.get(String(p._id)) || [],
      completedAt: p.endDate || p.updatedAt,
    }));
    res.json({ success: true, data });
  })
);

export default router;
