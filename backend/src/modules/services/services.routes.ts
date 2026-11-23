import { Router } from 'express';
import { Service } from '../../models/Service';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, isId, notFound, pick } from '../../utils/http';

const router = Router();
const FIELDS = ['name', 'category', 'description', 'startingPriceInr', 'imageUrl', 'isActive'];

// GET /services — customers see active services; admins can pass ?all=true
router.get(
  '/services',
  ah(async (req, res) => {
    const role = (req as any).user?.role;
    const all = req.query.all === 'true' && ['super_admin', 'admin'].includes(role);
    const services = await Service.find(all ? {} : { isActive: true }).sort({ category: 1, name: 1 });
    res.json({ success: true, data: services });
  })
);

router.post(
  '/services',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    const body = pick(req.body, FIELDS);
    if (!body.name || !body.category) badRequest('name and category are required');
    // accept the legacy `startingPrice` name too
    if (body.startingPriceInr === undefined && req.body?.startingPrice !== undefined) body.startingPriceInr = req.body.startingPrice;
    res.status(201).json({ success: true, data: await Service.create(body) });
  })
);

router.patch(
  '/services/:id',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid id');
    const svc = await Service.findByIdAndUpdate(req.params.id, { $set: pick(req.body, FIELDS) }, { new: true, runValidators: true });
    if (!svc) notFound('Service');
    res.json({ success: true, data: svc });
  })
);

router.delete(
  '/services/:id',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid id');
    const svc = await Service.findByIdAndDelete(req.params.id);
    if (!svc) notFound('Service');
    res.json({ success: true });
  })
);

export default router;
