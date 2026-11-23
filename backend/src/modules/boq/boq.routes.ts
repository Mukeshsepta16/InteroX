import { Router } from 'express';
import { Design } from '../../models/Design';
import { Quotation } from '../../models/Quotation';
import { RateCard } from '../../models/RateCard';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, isId, notFound, num, pick } from '../../utils/http';
import { featureEnabled } from '../../config';
import { aiBridgeService } from '../../services/aiBridge.service';
import { computeProjectGreenScore } from '../../services/greenScore';

const router = Router();
const FLAG = 'BUILDSENSE_BOQ';

// ── BOQ line-item server-side total computation ───────────────────────────────
function computeBoqTotals(lineItems: any[]) {
  const items = lineItems.map((li: any) => ({
    ...li,
    amount: Math.round(Number(li.qty || 0) * Number(li.rate || 0) * 100) / 100,
  }));
  const subtotal = Math.round(items.reduce((s: number, i: any) => s + i.amount, 0) * 100) / 100;
  return { lineItems: items, subtotal };
}

// ── POST /ai-designs/:id/generate-boq ────────────────────────────────────────
// Trigger BOQ generation from a completed AI design.
router.post(
  '/ai-designs/:id/generate-boq',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid design id');

    const design: any = await Design.findById(req.params.id);
    if (!design) notFound('Design');

    const body = pick(req.body, ['length_ft', 'width_ft', 'height_ft', 'style', 'room_type']);
    const length_ft = num(body.length_ft ?? design.dimensions?.length_ft, 0) || undefined;
    const width_ft = num(body.width_ft ?? design.dimensions?.width_ft, 0) || undefined;
    const height_ft = num(body.height_ft ?? design.dimensions?.height_ft, 10);
    const room_type = String(body.room_type || design.roomType || 'Living room');
    const style = String(body.style || design.designStyle || 'Modern');

    // Pick the first concept's description as context for Gemini
    const firstConcept = (design.concepts || [])[0];
    const design_description = firstConcept
      ? `${firstConcept.title || ''}. ${firstConcept.description || ''}`.trim()
      : undefined;

    // Call AI engine BOQ endpoint
    let aiResult: any;
    try {
      aiResult = await aiBridgeService.generateBoq({ room_type, style, length_ft, width_ft, height_ft, design_description });
    } catch (err: any) {
      const detail = err.message || 'AI engine error';
      return res.status(502).json({ success: false, message: `BOQ generation failed: ${detail}` });
    }

    // Price each AI item from the RateCard (standard tier by default)
    const rateCards = await RateCard.find({ isActive: true }).lean();
    const rateIndex: Record<string, any> = {};
    for (const rc of rateCards) {
      rateIndex[`${rc.category}::${rc.name.toLowerCase()}`] = rc;
    }

    const lineItems = (aiResult.items || []).map((item: any) => {
      // Best-match by category + name similarity
      const key = `${item.category}::${item.name.toLowerCase()}`;
      const exact = rateIndex[key];
      const byCategory = rateCards.filter((rc: any) => rc.category === item.category);
      const matched = exact || byCategory[0] || null;

      return {
        category: item.category,
        name: item.name,
        qty: item.quantity,
        unit: item.unit,
        rate: matched ? matched.standard : 0,
        tier: 'standard' as const,
        amount: 0, // recalculated below
        source: 'ai' as const,
        rateCardId: matched?._id,
        assumption: item.assumption || '',
        rateMatched: !!matched,
      };
    });

    const { lineItems: pricedItems, subtotal } = computeBoqTotals(lineItems);

    // Detect missing scope
    let missingScope: string[] = [];
    try {
      const scopeData = await aiBridgeService.detectScope({ room_type, boq_items: aiResult.items });
      missingScope = (scopeData.suggestions || []).map((s: any) => s.name);
    } catch {
      // non-fatal: scope detector failure does not block the BOQ
    }

    res.json({
      success: true,
      data: {
        lineItems: pricedItems,
        subtotal,
        boqWarnings: aiResult.warnings || [],
        missingScope,
        disclaimer: aiResult.disclaimer,
        roomType: room_type,
        style,
        dimensions: { length_ft, width_ft, height_ft },
      },
    });
  })
);

// ── PATCH /quotations/:id/boq-line/:lineId — edit a BOQ line ─────────────────
router.patch(
  '/quotations/:id/boq-line/:lineId',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findById(req.params.id);
    if (!q) notFound('Quotation');
    if (['approved', 'rejected'].includes(q.status))
      badRequest('Cannot edit a BOQ on an approved or rejected quotation');

    const lineItem = (q.lineItems || []).find((li: any) => String(li._id) === req.params.lineId);
    if (!lineItem) notFound('BOQ line item');

    const body = pick(req.body, ['qty', 'rate', 'tier', 'name', 'category', 'unit', 'assumption', 'vendorId']);
    if (body.qty !== undefined) {
      const v = num(body.qty, NaN);
      if (!(v >= 0)) badRequest('qty must be a non-negative number');
      lineItem.qty = v;
    }
    if (body.rate !== undefined) {
      const v = num(body.rate, NaN);
      if (!(v >= 0)) badRequest('rate must be a non-negative number');
      lineItem.rate = v;
      lineItem.source = 'manual';
    }
    if (body.tier !== undefined) {
      if (!['economy', 'standard', 'premium'].includes(body.tier)) badRequest('tier must be economy, standard or premium');
      lineItem.tier = body.tier;
      // Re-price from RateCard if rateCardId is set
      if (lineItem.rateCardId) {
        const rc: any = await RateCard.findById(lineItem.rateCardId);
        if (rc) lineItem.rate = rc[body.tier] ?? lineItem.rate;
      }
    }
    if (body.name !== undefined) lineItem.name = String(body.name).trim().slice(0, 200);
    if (body.assumption !== undefined) lineItem.assumption = String(body.assumption).slice(0, 500);
    if (body.vendorId !== undefined) {
      if (body.vendorId === '' || body.vendorId === null) lineItem.vendorId = undefined;
      else if (isId(body.vendorId)) lineItem.vendorId = body.vendorId;
      else badRequest('Invalid vendorId');
    }
    lineItem.amount = Math.round(lineItem.qty * lineItem.rate * 100) / 100;

    // Recompute subtotals for the whole quotation
    const subtotal = Math.round((q.lineItems || []).reduce((s: number, li: any) => s + (li.amount || 0), 0) * 100) / 100;
    q.boqSubtotal = subtotal;
    q.markModified('lineItems');
    await q.save();
    res.json({ success: true, data: q });
  })
);

// ── POST /quotations/:id/boq-line — add a manual line ────────────────────────
router.post(
  '/quotations/:id/boq-line',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findById(req.params.id);
    if (!q) notFound('Quotation');
    if (['approved', 'rejected'].includes(q.status))
      badRequest('Cannot add to an approved or rejected quotation');

    const body = pick(req.body, ['category', 'name', 'qty', 'unit', 'rate', 'tier', 'assumption', 'rateCardId']);
    if (!String(body.name || '').trim()) badRequest('name is required');
    if (!String(body.category || '').trim()) badRequest('category is required');
    const qty = num(body.qty, NaN);
    if (!(qty >= 0)) badRequest('qty must be a non-negative number');
    const rate = num(body.rate, NaN);
    if (!(rate >= 0)) badRequest('rate must be a non-negative number');

    const newLine: any = {
      category: String(body.category).trim(),
      name: String(body.name).trim().slice(0, 200),
      qty,
      unit: body.unit || 'nos',
      rate,
      tier: ['economy', 'standard', 'premium'].includes(body.tier) ? body.tier : 'standard',
      amount: Math.round(qty * rate * 100) / 100,
      source: 'manual',
      assumption: String(body.assumption || '').slice(0, 500),
      rateCardId: isId(body.rateCardId) ? body.rateCardId : undefined,
    };

    if (!q.lineItems) q.lineItems = [];
    q.lineItems.push(newLine);
    q.boqSubtotal = Math.round((q.lineItems).reduce((s: number, li: any) => s + (li.amount || 0), 0) * 100) / 100;
    q.markModified('lineItems');
    await q.save();
    res.status(201).json({ success: true, data: q });
  })
);

// ── DELETE /quotations/:id/boq-line/:lineId ───────────────────────────────────
router.delete(
  '/quotations/:id/boq-line/:lineId',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findById(req.params.id);
    if (!q) notFound('Quotation');
    if (['approved', 'rejected'].includes(q.status))
      badRequest('Cannot remove lines from an approved or rejected quotation');
    const before = (q.lineItems || []).length;
    q.lineItems = (q.lineItems || []).filter((li: any) => String(li._id) !== req.params.lineId);
    if (q.lineItems.length === before) notFound('BOQ line item');
    q.boqSubtotal = Math.round((q.lineItems).reduce((s: number, li: any) => s + (li.amount || 0), 0) * 100) / 100;
    q.markModified('lineItems');
    await q.save();
    res.json({ success: true, data: q });
  })
);

// ── PATCH /quotations/:id/apply-boq — finalise BOQ into the quotation ─────────
// Copies lineItems → items (for backward compatibility) and recomputes totals.
router.patch(
  '/quotations/:id/apply-boq',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findById(req.params.id);
    if (!q) notFound('Quotation');
    if (!q.lineItems || q.lineItems.length === 0) badRequest('No BOQ line items to apply');
    if (['approved', 'rejected'].includes(q.status))
      badRequest('Cannot apply BOQ to an approved or rejected quotation');

    // Map BOQ lineItems to legacy items format so old code still works
    q.items = q.lineItems.map((li: any) => ({
      description: `[${li.category}] ${li.name}`,
      quantity: li.qty,
      unitPrice: li.rate,
      amount: li.amount,
    }));
    const subtotal = Math.round(q.items.reduce((s: number, i: any) => s + i.amount, 0) * 100) / 100;
    const taxPct = q.taxPercent ?? 18;
    const discount = q.discount ?? 0;
    const taxAmount = Math.round(((subtotal - discount) * taxPct) / 100 * 100) / 100;
    q.subtotal = subtotal;
    q.taxAmount = taxAmount;
    q.totalAmount = Math.round((subtotal - discount + taxAmount) * 100) / 100;
    q.boqGeneratedAt = q.boqGeneratedAt || new Date();
    q.markModified('items');
    q.markModified('lineItems');
    await q.save();
    res.json({ success: true, data: q });
  })
);

// ── GET /quotations/:id/green-score ──────────────────────────────────────────
// Compute the indicative green/sustainability score for a quotation's BOQ.
router.get(
  '/quotations/:id/green-score',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled(FLAG)) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findById(req.params.id).lean();
    if (!q) notFound('Quotation');

    const lineItems: any[] = q.lineItems || [];
    // Build a materials map from rateCardId → eco data (future: populate from Material catalog)
    // For now, pass an empty map so the scorer uses defaults from the RateCard
    const materialsMap = new Map<string, any>();
    // Try to fetch eco ratings from RateCards if they have ecoRating (future field)
    const rateCardIds = lineItems.map((li: any) => li.rateCardId).filter(Boolean);
    if (rateCardIds.length) {
      const rcs: any[] = await RateCard.find({ _id: { $in: rateCardIds } }).lean();
      for (const rc of rcs) {
        materialsMap.set(String(rc._id), {
          name: rc.name,
          category: rc.category,
          ecoRating: (rc as any).ecoRating,
        });
      }
    }

    const greenScore = computeProjectGreenScore(lineItems, materialsMap);
    res.json({ success: true, data: greenScore });
  })
);

// ── POST /quotations/:id/optimize-materials ───────────────────────────────────
// Forward BOQ lineItems to AI engine material optimizer.
router.post(
  '/quotations/:id/optimize-materials',
  requireRole('super_admin', 'admin', 'interior_designer'),
  ah(async (req, res) => {
    if (!featureEnabled('BUILDSENSE_MATERIAL_OPTIMIZER')) return res.status(501).json({ success: false, message: 'Feature disabled' });
    if (!isId(req.params.id)) badRequest('Invalid quotation id');
    const q: any = await Quotation.findById(req.params.id).lean();
    if (!q) notFound('Quotation');
    const lineItems: any[] = q.lineItems || [];
    if (!lineItems.length) badRequest('No BOQ line items to optimise');

    let result: any;
    try {
      result = await aiBridgeService.post('/api/v1/ai/boq/optimize-materials', { items: lineItems });
    } catch (err: any) {
      return res.status(502).json({ success: false, message: `Material optimizer error: ${err.message}` });
    }
    res.json({ success: true, data: result });
  })
);

export default router;
