import { Router } from 'express';
import { Vendor } from '../../models/Vendor';
import { VendorRate } from '../../models/VendorRate';
import { RateCard } from '../../models/RateCard';
import { Quotation } from '../../models/Quotation';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, isId, notFound, num, pick } from '../../utils/http';
import { featureEnabled } from '../../config';

const router = Router();
const FLAG = 'BUILDSENSE_VENDOR_HUB';

// ── GET /vendors ──────────────────────────────────────────────────────────────
router.get(
  '/vendors',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    const filter: any = {};
    if (req.query.activeOnly !== 'false') filter.isActive = true;
    if (req.query.category) filter.categories = req.query.category;
    const vendors = await Vendor.find(filter).sort({ name: 1 }).limit(200);
    res.json({ success: true, data: vendors });
  })
);

// ── GET /vendors/:id ──────────────────────────────────────────────────────────
router.get(
  '/vendors/:id',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid vendor id');
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) notFound('Vendor');
    // also fetch their rates
    const rates = await VendorRate.find({ vendorId: vendor!._id })
      .populate('rateCardId', 'name category unit standard')
      .sort({ updatedAt: -1 });
    res.json({ success: true, data: { vendor, rates } });
  })
);

// ── POST /vendors ─────────────────────────────────────────────────────────────
router.post(
  '/vendors',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    const body = pick(req.body, ['name', 'categories', 'rating', 'deliveryDays', 'contactEmail', 'contactPhone', 'address']);
    if (!String(body.name || '').trim()) badRequest('name is required');
    const vendor = await Vendor.create({
      name: String(body.name).trim(),
      categories: Array.isArray(body.categories) ? body.categories.map(String) : [],
      rating: num(body.rating, 3),
      deliveryDays: num(body.deliveryDays, 7),
      contactEmail: body.contactEmail ? String(body.contactEmail).toLowerCase().trim() : undefined,
      contactPhone: body.contactPhone ? String(body.contactPhone).trim() : undefined,
      address: body.address ? String(body.address).trim() : undefined,
    });
    res.status(201).json({ success: true, data: vendor });
  })
);

// ── PATCH /vendors/:id ────────────────────────────────────────────────────────
router.patch(
  '/vendors/:id',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid vendor id');
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) notFound('Vendor');
    const body = pick(req.body, ['name', 'categories', 'rating', 'deliveryDays', 'contactEmail', 'contactPhone', 'address', 'isActive']);
    if (body.name !== undefined) vendor!.name = String(body.name).trim();
    if (body.categories !== undefined) vendor!.categories = Array.isArray(body.categories) ? body.categories.map(String) : [];
    if (body.rating !== undefined) vendor!.rating = num(body.rating, vendor!.rating);
    if (body.deliveryDays !== undefined) vendor!.deliveryDays = num(body.deliveryDays, vendor!.deliveryDays);
    if (body.contactEmail !== undefined) (vendor as any).contactEmail = String(body.contactEmail).toLowerCase().trim();
    if (body.contactPhone !== undefined) (vendor as any).contactPhone = String(body.contactPhone).trim();
    if (body.address !== undefined) (vendor as any).address = String(body.address).trim();
    if (typeof body.isActive === 'boolean') vendor!.isActive = body.isActive;
    await vendor!.save();
    res.json({ success: true, data: vendor });
  })
);

// ── POST /vendors/:id/rates ───────────────────────────────────────────────────
// Body: array of { rateCardId, pricePerUnit, validUntil? }
// Upserts one record per rateCardId (unique index on vendorId+rateCardId)
router.post(
  '/vendors/:id/rates',
  requireRole('super_admin', 'admin'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid vendor id');
    const vendor = await Vendor.findById(req.params.id);
    if (!vendor) notFound('Vendor');

    const entries: any[] = Array.isArray(req.body) ? req.body : (req.body.rates || []);
    if (!entries.length) badRequest('Provide an array of rate entries');

    const userId = (req as any).user?._id;
    const results: any[] = [];
    for (const entry of entries) {
      if (!isId(entry.rateCardId)) continue;
      const price = num(entry.pricePerUnit, NaN);
      if (!(price >= 0)) continue;
      const rcExists = await RateCard.exists({ _id: entry.rateCardId });
      if (!rcExists) continue;
      const doc = await VendorRate.findOneAndUpdate(
        { vendorId: vendor!._id, rateCardId: entry.rateCardId },
        {
          pricePerUnit: price,
          validUntil: entry.validUntil ? new Date(entry.validUntil) : undefined,
          uploadedBy: userId,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      results.push(doc);
    }
    res.json({ success: true, data: results, saved: results.length });
  })
);

// ── GET /vendors/compare/:quotationId ─────────────────────────────────────────
// For each BOQ lineItem find the cheapest vendor + potential saving vs standard rate
router.get(
  '/vendors/compare/:quotationId',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.quotationId)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findById(req.params.quotationId).lean();
    if (!q) notFound('Quotation');

    const lineItems: any[] = q.lineItems || [];
    const rateCardIds = lineItems.map((li: any) => li.rateCardId).filter(Boolean);

    // Fetch all vendor rates for the rateCards in this BOQ
    const vendorRates = await VendorRate.find({
      rateCardId: { $in: rateCardIds },
      $or: [{ validUntil: null }, { validUntil: { $gte: new Date() } }],
    })
      .populate<{ vendorId: any }>('vendorId', 'name rating deliveryDays isActive')
      .populate('rateCardId', 'name category unit standard')
      .lean();

    // Build comparison per BOQ line
    const comparison = lineItems.map((li: any) => {
      const rcId = String(li.rateCardId || '');
      const matching = vendorRates
        .filter((vr: any) => String(vr.rateCardId?._id || vr.rateCardId) === rcId && vr.vendorId?.isActive)
        .map((vr: any) => ({
          vendorId: vr.vendorId?._id,
          vendorName: vr.vendorId?.name,
          rating: vr.vendorId?.rating,
          deliveryDays: vr.vendorId?.deliveryDays,
          pricePerUnit: vr.pricePerUnit,
          lineTotal: Math.round(li.qty * vr.pricePerUnit * 100) / 100,
          saving: Math.round((li.rate - vr.pricePerUnit) * li.qty * 100) / 100,
          validUntil: vr.validUntil,
        }))
        .sort((a: any, b: any) => a.pricePerUnit - b.pricePerUnit);

      return {
        lineItemName: li.name,
        category: li.category,
        rateCardId: li.rateCardId,
        currentRate: li.rate,
        qty: li.qty,
        unit: li.unit,
        vendors: matching,
        bestVendor: matching[0] || null,
        potentialSaving: matching[0] ? matching[0].saving : 0,
      };
    });

    const totalPotentialSaving = comparison.reduce((s: number, c: any) => s + (c.potentialSaving || 0), 0);
    res.json({ success: true, data: { comparison, totalPotentialSaving } });
  })
);

export default router;
