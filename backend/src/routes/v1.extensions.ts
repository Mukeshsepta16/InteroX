import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import authRoutes from './auth.routes';
import aiRoutes, { aiWebhookRouter } from '../modules/ai/ai.routes';
import financeRoutes from '../modules/finance/finance.routes';
import reportsRoutes from '../modules/reports/reports.routes';
import catalogRoutes from '../modules/catalog/catalog.routes';
import usersRoutes from '../modules/users/users.routes';
import uploadsRoutes from '../modules/uploads/uploads.routes';
import servicesRoutes from '../modules/services/services.routes';
import projectsRoutes from '../modules/projects/projects.routes';
import bookingsRoutes from '../modules/bookings/bookings.routes';
import quotationsRoutes from '../modules/quotations/quotations.routes';
import supportRoutes from '../modules/support/support.routes';
import meRoutes from '../modules/me/me.routes';
import rateCardsRoutes from '../modules/rateCards/rateCards.routes';
import boqRoutes from '../modules/boq/boq.routes';
import vendorsRoutes from '../modules/vendors/vendors.routes';

/**
 * Everything under /api/v1.
 *
 * Public:     /auth/login, /auth/register, /ai-designs/webhook (shared-secret)
 * Everything below `router.use(authenticate)` requires a valid bearer token, and each module
 * additionally enforces role rules (see requireRole / scope() in the modules).
 */
const router = Router();

router.use(authRoutes); // login/register are public; /auth/me etc. attach `authenticate` themselves
router.use(aiWebhookRouter);

router.use(authenticate);
router.use('/reports', reportsRoutes);
router.use(usersRoutes);
router.use(uploadsRoutes);
router.use(servicesRoutes);
router.use(projectsRoutes);
router.use(bookingsRoutes);
router.use(quotationsRoutes);
router.use(supportRoutes);
router.use(meRoutes);
router.use(aiRoutes);
router.use(financeRoutes);
router.use(catalogRoutes);
router.use(rateCardsRoutes);
router.use(boqRoutes);
router.use(vendorsRoutes);

export default router;
