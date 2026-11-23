import { Router } from 'express';
import { Project, ACTIVE_PROJECT_STATUSES } from '../../models/Project';
import { Booking } from '../../models/Booking';
import { Quotation } from '../../models/Quotation';
import { SupportTicket } from '../../models/SupportTicket';
import { Design } from '../../models/Design';
import { ah, uid } from '../../utils/http';

const router = Router();

// GET /me/summary — customer-scoped numbers for the mobile home screen (never business-wide data)
router.get(
  '/me/summary',
  ah(async (req, res) => {
    const me = uid(req);
    const [activeProjects, pendingBookings, pendingQuotations, openTickets, savedDesigns] = await Promise.all([
      Project.countDocuments({ customerId: me, status: { $in: ['New Enquiry', ...ACTIVE_PROJECT_STATUSES] } }),
      Booking.countDocuments({ customerId: me, status: { $in: ['pending', 'confirmed'] } }),
      Quotation.countDocuments({ customerId: me, status: 'sent' }),
      SupportTicket.countDocuments({ customerId: me, status: { $in: ['open', 'in_progress', 'escalated'] } }),
      Design.countDocuments({ userId: me, isFavourite: true }),
    ]);
    res.json({ success: true, data: { activeProjects, pendingBookings, pendingQuotations, openTickets, savedDesigns } });
  })
);

export default router;
