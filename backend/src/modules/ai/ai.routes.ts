import { Router } from 'express';
import { config } from '../../config';
import { RoomAnalysis } from '../../models/RoomAnalysis';
import { Design } from '../../models/Design';
import { DesignReference } from '../../models/DesignReference';
import { Project } from '../../models/Project';
import { aiBridgeService, AiJob } from '../../services/aiBridge.service';
import { requireRole } from '../../middleware/authenticate';
import { ah, badRequest, forbidden, HttpError, isId, nextCode, notFound, num, pick, role as roleOf, uid } from '../../utils/http';
import { isAdmin } from '../../utils/roles';

/** Public (key-authenticated) router: the AI engine calls this when a job finishes. */
export const aiWebhookRouter = Router();
/** Authenticated router for apps. */
const router = Router();

// ─── helpers ────────────────────────────────────────────────────────────────
/** The AI engine serves files under /generated; clients reach them through the backend's /media proxy. */
export function toMediaPath(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/generated/')) return `/media/${url.slice('/generated/'.length)}`;
  return url;
}

export function normalizeConcept(c: any) {
  const cost = c?.estimated_cost || {};
  const costBreakdown: Record<string, number> = {};
  for (const [k, v] of Object.entries<any>(cost.breakdown || {})) costBreakdown[k] = Number(v?.amount_inr) || 0;
  const imageUrl = toMediaPath(c?.generated_image_url);
  return {
    conceptId: c?.concept_id,
    title: c?.title,
    style: c?.style,
    imageUrl,
    generated_image_url: imageUrl, // legacy alias used by older client builds
    description: c?.design_description,
    whyItSuits: c?.why_it_suits,
    colorPalette: c?.color_palette || [],
    materials: c?.recommended_materials || [],
    furnitureSuggestions: c?.furniture_suggestions || [],
    costBreakdown,
    totalEstimatedCostInr: cost.total_estimated_cost_inr,
    withinBudget: cost.within_budget,
    economyAlternative: cost.economy_alternative,
    generationMethod: c?.generation_method,
    aiNotice: c?.ai_notice,
  };
}

function applyJob(design: any, job: Partial<AiJob>) {
  if (job.status) design.status = job.status;
  if (typeof job.progress === 'number') design.progress = job.progress;
  design.error = job.error || undefined;
  if (job.provider) design.provider = job.provider;
  if (job.original_image_url) design.originalImageUrl = toMediaPath(job.original_image_url);
  if (Array.isArray(job.concepts) && job.concepts.length > 0) design.concepts = job.concepts.map(normalizeConcept);
}

const imageInputs = (b: any) => {
  const imageBase64 = typeof b?.imageBase64 === 'string' && b.imageBase64.length > 100 ? b.imageBase64 : undefined;
  const imageUrl = typeof b?.imageUrl === 'string' && /^https?:\/\//i.test(b.imageUrl) ? b.imageUrl : undefined;
  if (!imageBase64 && !imageUrl) badRequest('A room photo is required: send imageBase64 (preferred) or an http(s) imageUrl');
  return { imageBase64, imageUrl };
};

function dims(d: any) {
  if (!d || typeof d !== 'object') return undefined;
  const out: Record<string, number> = {};
  for (const k of ['length_ft', 'width_ft', 'height_ft']) {
    const n = num(d[k], NaN);
    if (Number.isFinite(n) && n > 0 && n < 500) out[k] = n;
  }
  return Object.keys(out).length ? out : undefined;
}

// ─── Webhook from the AI engine (shared-secret auth, not a user JWT) ─────────
aiWebhookRouter.post(
  '/ai-designs/webhook',
  ah(async (req, res) => {
    if (req.header('x-api-key') !== config.aiKey) return res.status(403).json({ success: false, message: 'Invalid API key' });
    const { job_id, status, progress, concepts, error, provider, original_image_url } = req.body || {};
    const design = await Design.findOne({ aiJobId: String(job_id || '') });
    if (design) {
      applyJob(design, { status, progress, concepts, error, provider, original_image_url });
      await design.save();
    }
    res.json({ success: true });
  })
);

// ─── Room analysis ──────────────────────────────────────────────────────────
router.post(
  '/room-analysis',
  ah(async (req, res) => {
    const { imageBase64, imageUrl } = imageInputs(req.body);
    const roomType = String(req.body?.roomType || 'Living room').slice(0, 60);
    const dimensions = dims(req.body?.dimensions);

    const ai: any = await aiBridgeService.analyzeRoom({ image_url: imageUrl, image_base64: imageBase64, room_type: roomType, dimensions });
    const saved = await RoomAnalysis.create({
      userId: uid(req),
      roomType,
      originalImageUrl: toMediaPath(ai.original_image_url) || imageUrl || 'n/a',
      annotatedImageUrl: toMediaPath(ai.annotated_image_url),
      segmentationMaskUrl: toMediaPath(ai.segmentation_mask_url),
      outline2dUrl: toMediaPath(ai.outline_2d_url),
      dimensions,
      detectedObjects: ai.detected_objects || [],
      structure: ai.structure,
      layoutSummary: ai.layout_summary,
      dominantColors: ai.dominant_colors || [],
      imageQualityScore: ai.image_quality_score,
      imageQualityLabel: ai.image_quality_label,
      engine: ai.engine,
      warnings: ai.warnings || [],
      disclaimer: ai.disclaimer,
    });
    res.status(201).json({ success: true, data: saved });
  })
);

router.get(
  '/room-analysis',
  ah(async (req, res) => {
    const items = await RoomAnalysis.find({ userId: uid(req) }).sort({ createdAt: -1 }).limit(30);
    res.json({ success: true, data: items });
  })
);

router.get(
  '/room-analysis/:id',
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid id');
    const doc = await RoomAnalysis.findOne({ _id: req.params.id, ...(isAdmin(roleOf(req)) ? {} : { userId: uid(req) }) });
    if (!doc) notFound('Room analysis');
    res.json({ success: true, data: doc });
  })
);

// ─── AI design generation ───────────────────────────────────────────────────
router.post(
  '/ai-designs/generate',
  ah(async (req, res) => {
    const { imageBase64, imageUrl } = imageInputs(req.body);
    const b = req.body || {};
    const roomType = String(b.roomType || 'Living room').slice(0, 60);
    const designStyle = String(b.designStyle || 'Modern').slice(0, 60);
    const customPrompt = String(b.customPrompt || '').slice(0, 1500);
    const preferredColors: string[] = Array.isArray(b.preferredColors) ? b.preferredColors.map(String).slice(0, 8) : [];
    const requiredFurniture: string[] = Array.isArray(b.requiredFurniture) ? b.requiredFurniture.map(String).slice(0, 15) : [];
    const budgetInr = b.budgetInr !== undefined ? num(b.budgetInr, NaN) : undefined;
    if (budgetInr !== undefined && !(budgetInr > 0)) badRequest('budgetInr must be a positive number');
    const dimensions = dims(b.dimensions);
    const numConcepts = Math.min(Math.max(Math.round(num(b.numConcepts, 2)), 1), 3);
    const referenceImageUrl = typeof b.referenceImageUrl === 'string' && /^https?:\/\//i.test(b.referenceImageUrl) ? b.referenceImageUrl : undefined;

    const job = await aiBridgeService.queueDesignGeneration({
      user_id: uid(req),
      image_url: imageUrl,
      image_base64: imageBase64,
      reference_image_url: referenceImageUrl,
      room_type: roomType,
      design_style: designStyle,
      custom_prompt: customPrompt,
      preferred_colors: preferredColors,
      required_furniture: requiredFurniture,
      budget_inr: budgetInr,
      dimensions,
      num_concepts: numConcepts,
    });

    const design = await Design.create({
      userId: uid(req),
      aiJobId: job.job_id,
      status: job.status,
      progress: job.progress,
      roomType,
      designStyle,
      originalImageUrl: imageUrl, // replaced by the stored copy once the engine reports it
      referenceImageUrl,
      customPrompt,
      preferredColors,
      requiredFurniture,
      budgetInr,
      dimensions,
    });
    res.status(202).json({ success: true, data: design });
  })
);

async function loadOwnedDesign(req: any, filter: Record<string, any>) {
  const design: any = await Design.findOne(filter);
  if (!design) notFound('Design');
  if (!isAdmin(roleOf(req)) && String(design.userId) !== uid(req)) forbidden('This design belongs to another user');
  return design;
}

// Poll a job. Pulls live progress from the engine until the job is finished, then serves the stored copy.
router.get(
  '/ai-designs/jobs/:jobId',
  ah(async (req, res) => {
    const design = await loadOwnedDesign(req, { aiJobId: String(req.params.jobId) });
    if (design.status === 'queued' || design.status === 'processing') {
      try {
        applyJob(design, await aiBridgeService.getJobStatus(String(req.params.jobId)));
      } catch (err: any) {
        if (err instanceof HttpError && err.status === 404) {
          design.status = 'failed';
          design.error = 'The AI engine no longer has this job (it was probably restarted). Please generate again.';
        } else {
          throw err;
        }
      }
      await design.save();
    }
    res.json({ success: true, data: design });
  })
);

router.post('/ai-designs/estimate-cost', ah(async (req, res) => {
  const b = pick(req.body, ['room_type', 'design_style', 'budget_inr', 'dimensions']);
  const alias = { room_type: req.body?.roomType, design_style: req.body?.designStyle, budget_inr: req.body?.budgetInr };
  res.json({ success: true, data: await aiBridgeService.estimateCost({ ...alias, ...b, dimensions: dims(req.body?.dimensions) }) });
}));

router.post('/ai-designs/recommendations', ah(async (req, res) => {
  const b = req.body || {};
  const recs = await aiBridgeService.getRecommendations({
    room_type: b.roomType ?? b.room_type,
    style_preferences: b.stylePreferences ?? b.style_preferences ?? [],
    budget_inr: b.budgetInr ?? b.budget_inr,
    existing_furniture: b.existingFurniture ?? b.existing_furniture ?? [],
    dominant_colors: b.dominantColors ?? b.dominant_colors ?? [],
    brightness: b.brightness,
    area_sqft: b.areaSqft ?? b.area_sqft,
  });
  res.json({ success: true, data: recs });
}));

router.get('/ai-designs', ah(async (req, res) => {
  const filter: Record<string, any> = { userId: uid(req) };
  if (req.query.favourites === 'true') filter.isFavourite = true;
  res.json({ success: true, data: await Design.find(filter).sort({ createdAt: -1 }).limit(50) });
}));

router.get('/ai-designs/:id', ah(async (req, res) => {
  if (!isId(req.params.id)) badRequest('Invalid id');
  res.json({ success: true, data: await loadOwnedDesign(req, { _id: req.params.id }) });
}));

router.post('/ai-designs/:id/favourite', ah(async (req, res) => {
  if (!isId(req.params.id)) badRequest('Invalid id');
  const design = await loadOwnedDesign(req, { _id: req.params.id });
  design.isFavourite = req.body?.isFavourite !== undefined ? !!req.body.isFavourite : !design.isFavourite;
  await design.save();
  res.json({ success: true, data: design });
}));

// "Request InterioX to implement this design" → opens a real enquiry (project) for the studio to quote.
router.post(
  '/ai-designs/:id/request-implementation',
  requireRole('customer'),
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid id');
    const design = await loadOwnedDesign(req, { _id: req.params.id });
    if (design.status !== 'completed' || !design.concepts?.length) badRequest('Wait until the AI concepts have finished generating');
    if (design.implementationProjectId) {
      const existing = await Project.findById(design.implementationProjectId);
      if (existing) return res.json({ success: true, data: existing, alreadyRequested: true });
    }
    const concept = design.concepts.find((c: any) => c.conceptId === req.body?.conceptId) || design.concepts[0];
    const project = await Project.create({
      projectCode: nextCode('PRJ', 5),
      title: `${design.roomType} – ${design.designStyle} redesign`,
      description: [concept.description, design.customPrompt && `Customer brief: ${design.customPrompt}`].filter(Boolean).join('\n\n'),
      customerId: uid(req),
      status: 'New Enquiry',
      roomType: design.roomType,
      designStyle: design.designStyle,
      budgetInr: design.budgetInr,
      address: req.body?.address ? String(req.body.address).slice(0, 300) : undefined,
      notes: req.body?.notes ? String(req.body.notes).slice(0, 1000) : undefined,
      designId: design._id,
      conceptId: concept.conceptId,
    });
    design.implementationProjectId = project._id;
    design.selectedConceptId = concept.conceptId;
    await design.save();
    res.status(201).json({ success: true, data: project });
  })
);

// ─── Inspiration gallery ─────────────────────────────────────────────────────
router.get(
  '/design-references',
  ah(async (req, res) => {
    const filter: Record<string, any> = { isActive: true };
    if (typeof req.query.category === 'string' && req.query.category) filter.category = req.query.category;
    if (typeof req.query.style === 'string' && req.query.style) filter.designStyle = req.query.style;
    if (typeof req.query.roomType === 'string' && req.query.roomType) filter.roomType = req.query.roomType;
    if (req.query.saved === 'true') filter.savedByUsers = uid(req);
    const me = uid(req);
    const refs: any[] = await DesignReference.find(filter).sort({ createdAt: -1 }).limit(200);
    const data = refs.map((r) => ({ ...r.toJSON(), isSaved: r.savedByUsers.some((id: any) => String(id) === me) }));
    res.json({ success: true, data });
  })
);

router.post(
  '/design-references/:id/toggle-save',
  ah(async (req, res) => {
    if (!isId(req.params.id)) badRequest('Invalid id');
    const me = uid(req);
    const ref: any = await DesignReference.findById(req.params.id);
    if (!ref) notFound('Reference');
    const exists = ref.savedByUsers.some((id: any) => String(id) === me);
    ref.savedByUsers = exists ? ref.savedByUsers.filter((id: any) => String(id) !== me) : [...ref.savedByUsers, me];
    await ref.save();
    res.json({ success: true, saved: !exists, data: { ...ref.toJSON(), isSaved: !exists } });
  })
);

const REF_FIELDS = ['title', 'category', 'description', 'roomType', 'designStyle', 'imageUrl', 'colorPalette', 'tags', 'isActive'];
router.post('/design-references', requireRole('super_admin', 'admin'), ah(async (req, res) => {
  res.status(201).json({ success: true, data: await DesignReference.create(pick(req.body, REF_FIELDS)) });
}));
router.patch('/design-references/:id', requireRole('super_admin', 'admin'), ah(async (req, res) => {
  if (!isId(req.params.id)) badRequest('Invalid id');
  const doc = await DesignReference.findByIdAndUpdate(req.params.id, { $set: pick(req.body, REF_FIELDS) }, { new: true, runValidators: true });
  if (!doc) notFound('Reference');
  res.json({ success: true, data: doc });
}));

// ─── AI engine health (for the admin Settings page) ──────────────────────────
router.get(
  '/ai/health',
  requireRole('super_admin', 'admin'),
  ah(async (_req, res) => {
    try {
      const health = await aiBridgeService.health();
      const online = health.status === 'healthy' && health.api_key_configured !== false;
      res.json({ success: true, data: { ...health, online } });
    } catch (err: any) {
      res.json({ success: true, data: { online: false, provider: 'gemini', error: err.message } });
    }
  })
);

export default router;
