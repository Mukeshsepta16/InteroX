import { Router } from 'express';
import { RateCard, RATE_CARD_UNITS } from '../../models/RateCard';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, isId, notFound, num, pick, uid } from '../../utils/http';
import { isAdmin } from '../../utils/roles';
import { featureEnabled } from '../../config';

const router = Router();

const FLAG = 'BUILDSENSE_BOQ';

// GET /rate-cards
router.get(
  '/rate-cards',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    const filter: any = {};
    if (req.query.category) filter.category = req.query.category;
    if (req.query.activeOnly !== 'false') filter.isActive = true;
    const cards = await RateCard.find(filter).sort({ category: 1, name: 1 }).limit(500);
    res.json({ success: true, data: cards });
  })
);

// POST /rate-cards — admins only
router.post(
  '/rate-cards',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    const body = pick(req.body, ['category', 'name', 'unit', 'economy', 'standard', 'premium', 'brand', 'notes']);
    if (!String(body.category || '').trim()) badRequest('category is required');
    if (!String(body.name || '').trim()) badRequest('name is required');
    if (!RATE_CARD_UNITS.includes(body.unit)) badRequest(`unit must be one of: ${RATE_CARD_UNITS.join(', ')}`);
    for (const tier of ['economy', 'standard', 'premium']) {
      const v = num(body[tier], NaN);
      if (!(v >= 0)) badRequest(`${tier} rate must be a non-negative number`);
      body[tier] = v;
    }
    if (body.standard < body.economy) badRequest('standard rate must be >= economy rate');
    if (body.premium < body.standard) badRequest('premium rate must be >= standard rate');
    const card = await RateCard.create({ ...body, updatedBy: uid(req) });
    res.status(201).json({ success: true, data: card });
  })
);

// PATCH /rate-cards/:id — admins only
router.patch(
  '/rate-cards/:id',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid id');
    const card: any = await RateCard.findById(req.params.id);
    if (!card) notFound('RateCard');
    const body = pick(req.body, ['category', 'name', 'unit', 'economy', 'standard', 'premium', 'brand', 'notes', 'isActive']);
    if (body.unit !== undefined && !RATE_CARD_UNITS.includes(body.unit)) badRequest(`unit must be one of: ${RATE_CARD_UNITS.join(', ')}`);
    for (const tier of ['economy', 'standard', 'premium']) {
      if (body[tier] !== undefined) {
        const v = num(body[tier], NaN);
        if (!(v >= 0)) badRequest(`${tier} rate must be a non-negative number`);
        body[tier] = v;
      }
    }
    Object.assign(card, body, { updatedBy: uid(req) });
    await card.save();
    res.json({ success: true, data: card });
  })
);

// DELETE /rate-cards/:id — soft-delete
router.delete(
  '/rate-cards/:id',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid id');
    const card: any = await RateCard.findById(req.params.id);
    if (!card) notFound('RateCard');
    card.isActive = false;
    card.updatedBy = uid(req);
    await card.save();
    res.json({ success: true, message: 'Rate card deactivated' });
  })
);

export default router;
