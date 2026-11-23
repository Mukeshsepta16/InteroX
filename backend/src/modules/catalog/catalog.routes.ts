import { Router } from 'express';
import { Product, Material, Coupon, Warranty } from '../../models/CatalogOps';
import { Project } from '../../models/Project';
import { User } from '../../models/User';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, isId, nextCode, notFound, pick, role as roleOf, uid } from '../../utils/http';
import { isAdmin } from '../../utils/roles';

const router = Router();
const READ_ROLES = ['super_admin', 'admin', 'interior_designer'];

const product = ['name', 'sku', 'category', 'description', 'priceInr', 'dimensions', 'imageUrl', 'inStock'];
const material = ['name', 'category', 'unit', 'unitRateInr', 'brand', 'finish', 'swatchHex', 'isActive'];
const coupon = ['code', 'description', 'discountType', 'discountValue', 'minOrderInr', 'maxDiscountInr', 'validUntil', 'usageLimit', 'isActive'];

function crud(path: string, Model: any, fields: string[], readRoles: string[], sort: Record<string, 1 | -1>) {
  router.get(`/${path}`, requireRole(...readRoles), ah(async (_req, res) => {
    res.json({ success: true, data: await Model.find().sort(sort).limit(500) });
  }));
  router.post(`/${path}`, requireRole('super_admin', 'admin'), ah(async (req, res) => {
    res.status(201).json({ success: true, data: await Model.create(pick(req.body, fields)) });
  }));
  router.patch(`/${path}/:id`, requireRole('super_admin', 'admin'), ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid id');
    const doc = await Model.findByIdAndUpdate(req.params.id, { $set: pick(req.body, fields) }, { new: true, runValidators: true });
    if (!doc) notFound(path);
    res.json({ success: true, data: doc });
  }));
  router.delete(`/${path}/:id`, requireRole('super_admin', 'admin'), ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid id');
    if (!(await Model.findByIdAndDelete(req.params.id))) notFound(path);
    res.json({ success: true });
  }));
}

crud('products', Product, product, READ_ROLES, { createdAt: -1 });
crud('materials', Material, material, READ_ROLES, { category: 1 });
crud('coupons', Coupon, coupon, ['super_admin', 'admin'], { createdAt: -1 });

// Warranties: admins manage, customers read their own
router.get(
  '/warranties',
  requireRole('super_admin', 'admin', 'customer'),
  ah(async (req, res) => {
    const filter = isAdmin(roleOf(req)) ? {} : { customerId: uid(req) };
    res.json({ success: true, data: await Warranty.find(filter).populate('customerId', 'name email').populate('projectId', 'title projectCode').sort({ createdAt: -1 }).limit(500) });
  })
);

router.post(
  '/warranties',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    const body = pick(req.body, ['customerId', 'projectId', 'coverageScope', 'validFrom', 'validUntil', 'status', 'claimNotes']);
    if (!isId(body.customerId) || !isId(body.projectId)) badRequest('customerId and projectId are required');
    if (!(await User.exists({ _id: body.customerId, role: 'customer' }))) badRequest('customerId must refer to an existing customer');
    if (!(await Project.exists({ _id: body.projectId }))) badRequest('Project not found');
    res.status(201).json({ success: true, data: await Warranty.create({ ...body, warrantyNumber: nextCode('WRN', 6) }) });
  })
);

export default router;
