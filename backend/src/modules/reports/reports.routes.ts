import { Router } from 'express';
import { requireRole } from '../../middleware/authenticate';
import { ah } from '../../utils/http';
import { User } from '../../models/User';
import { Project, ACTIVE_PROJECT_STATUSES } from '../../models/Project';
import { Booking } from '../../models/Booking';
import { Quotation } from '../../models/Quotation';
import { SupportTicket } from '../../models/SupportTicket';
import { Review } from '../../models/Review';
import { Payment } from '../../models/Payment';
import { Invoice } from '../../models/Invoice';
import { Expense } from '../../models/CatalogOps';

const router = Router();
router.use(requireRole('super_admin', 'admin')); // business-wide numbers are admin-only

// GET /api/v1/reports/dashboard (Real MongoDB-driven KPIs — zero hardcoded stats)
router.get('/dashboard', ah(async (_req, res) => {
  {
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    const [
      totalCustomers,
      activeCustomers,
      totalStaff,
      totalProjects,
      activeProjects,
      completedProjects,
      pendingBookings,
      pendingEnquiries,
      pendingQuotations,
      openComplaints,
      verifiedPayments,
      monthlyPayments,
      pendingInvoices,
      reviews,
      expenses,
    ] = await Promise.all([
      User.countDocuments({ role: 'customer' }),
      User.countDocuments({ role: 'customer', isActive: true }),
      User.countDocuments({ role: { $in: ['super_admin', 'admin', 'interior_designer', 'technician', 'customer_support'] } }),
      Project.countDocuments(),
      Project.countDocuments({ status: { $in: ACTIVE_PROJECT_STATUSES } }),
      Project.countDocuments({ status: 'Completed' }),
      Booking.countDocuments({ status: 'pending' }),
      Project.countDocuments({ status: 'New Enquiry' }),
      Quotation.countDocuments({ status: { $in: ['draft', 'sent'] } }),
      SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress', 'escalated'] } }),
      Payment.aggregate([
        { $match: { status: 'verified' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Payment.aggregate([
        { $match: { status: 'verified', paidAt: { $gte: startOfMonth } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Invoice.aggregate([
        { $match: { status: { $in: ['issued', 'partially_paid', 'overdue'] } } },
        { $group: { _id: null, total: { $sum: '$balanceDue' } } },
      ]),
      Review.aggregate([{ $group: { _id: null, avgRating: { $avg: '$rating' }, count: { $sum: 1 } } }]),
      Expense.aggregate([{ $group: { _id: null, total: { $sum: '$amountInr' } } }]),
    ]);

    const totalRevenue = verifiedPayments[0]?.total || 0;
    const monthlyRevenue = monthlyPayments[0]?.total || 0;
    const pendingPayments = pendingInvoices[0]?.total || 0;
    const totalExpenses = expenses[0]?.total || 0;
    const averageRating = Number((reviews[0]?.avgRating || 0).toFixed(2));

    res.json({
      success: true,
      data: {
        totalCustomers,
        activeCustomers,
        totalStaff,
        totalProjects,
        activeProjects,
        completedProjects,
        pendingBookings,
        pendingEnquiries,
        pendingQuotations,
        openComplaints,
        totalRevenue,
        monthlyRevenue,
        pendingPayments,
        totalExpenses,
        netProfit: totalRevenue - totalExpenses,
        customerRatings: averageRating,
        totalReviews: reviews[0]?.count || 0,
      },
    });
  }
}));

// GET /api/v1/reports/analytics
router.get('/analytics', ah(async (_req, res) => {
  {
    const [projectsByStatus, monthlyRevenueSeries, expensesByCategory] = await Promise.all([
      Project.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Payment.aggregate([
        { $match: { status: 'verified' } },
        {
          $group: {
            _id: { year: { $year: '$paidAt' }, month: { $month: '$paidAt' } },
            revenue: { $sum: '$amount' },
            transactions: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Expense.aggregate([{ $group: { _id: '$category', total: { $sum: '$amountInr' } } }]),
    ]);

    res.json({
      success: true,
      data: {
        projectsByStatus,
        monthlyRevenueSeries,
        expensesByCategory,
      },
    });
  }
}));

export default router;
